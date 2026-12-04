import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// --- FUNCIONES DE NORMALIZACION Y LIMPIEZA ---

function normalizarNombre(raw?: string | null): string {
  if (!raw) return "Sin Nombre";
  return String(raw)
    .replace(/\s+/g, " ")
    .trim();
}

function separarCiYTelefono(rawTel?: string | null, rawCi?: string | null): {
  ci: string | null;
  telefono: string | null;
} {
  let ci: string | null = rawCi
    ? String(rawCi).replace(/[^\d]/g, "").trim() || null
    : null;

  if (!rawTel) return { ci, telefono: null };

  const partes = String(rawTel)
    .split(/[\/,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const telefonosLimpios: string[] = [];

  for (const parte of partes) {
    const soloDigitos = parte.replace(/[\s\-()]/g, "");
    const esCiConPuntos = /^\d{1,2}\.\d{3}\.\d{3}$/.test(parte);
    const esCiSinPuntos = /^[1-9]\d{5,6}$/.test(soloDigitos);

    if (esCiConPuntos || esCiSinPuntos) {
      if (!ci) {
        ci = soloDigitos.replace(/\./g, "");
      }
    } else {
      telefonosLimpios.push(parte);
    }
  }

  return {
    ci,
    telefono: telefonosLimpios.length > 0 ? telefonosLimpios.join(" / ") : null,
  };
}

function procesarObservacionYCosto(obs?: string | null): {
  costo: number | null;
  observacionLimpia: string | null;
} {
  if (!obs) return { costo: null, observacionLimpia: null };
  const texto = String(obs).trim();

  // Captura formato "880.000Gs.", "3.627.000 Gs." o "costo: 880.000"
  const regexCostoGs = /(?:costo\s*[:\-]?\s*)?(\d{1,3}(?:\.\d{3})+|\d{5,})\s*(?:gs\.?)?/i;
  const match = texto.match(regexCostoGs);

  let costo: number | null = null;
  let sinCosto = texto;

  if (match) {
    const num = parseInt(match[1].replace(/\./g, ""), 10);
    if (!Number.isNaN(num) && num > 0) {
      costo = num;
      sinCosto = texto.replace(match[0], "");
    }
  }

  const observacionLimpia = sinCosto
    .replace(/^[\s\-/,.;:]+|[\s\-/,.;:]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    costo,
    observacionLimpia: observacionLimpia.length > 0 ? observacionLimpia : null,
  };
}

function parseFecha(fecha?: string | null): Date {
  if (!fecha) return new Date();
  // Soporta formato "2025/11/26" o "2025-11-26 22:17:21"
  const normalizada = String(fecha).trim().replace(/\//g, "-");
  const parsed = new Date(normalizada);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function toValidInt(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

function parseCoord(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) && num !== 0 ? num : null;
}

// --- ARGUMENTOS CLI ---

function parseArgs() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const confirmado = args.includes("--confirmar");
  const fileArg = args.find((a) => a.startsWith("--archivo="));
  const archivoRelativo = fileArg
    ? fileArg.replace("--archivo=", "")
    : path.join("prisma", "backup", "backup.json");

  return {
    dryRun,
    confirmado,
    archivoPath: path.resolve(process.cwd(), archivoRelativo),
  };
}

// --- EJECUCION PRINCIPAL ---

async function main() {
  const { dryRun, confirmado, archivoPath } = parseArgs();

  console.log("==================================================");
  console.log("  FINANPY - MIGRACION Y LIMPIEZA DE DATOS");
  console.log("==================================================");
  console.log(`Modo:    ${dryRun ? "SIMULACION (--dry-run, sin cambios en DB)" : "PRODUCCION (Sobrescribe DB)"}`);
  console.log(`Archivo: ${archivoPath}`);

  if (!fs.existsSync(archivoPath)) {
    console.error(`\n[ERROR] No se encontro el archivo JSON en: ${archivoPath}`);
    process.exit(1);
  }

  if (!dryRun && !confirmado) {
    console.error("\n[BLOQUEADO POR SEGURIDAD]");
    console.error("Para ejecutar en produccion y reemplazar los datos actuales en Supabase, agrega --confirmar:");
    console.error("  npm run migrar:produccion -- --confirmar");
    process.exit(1);
  }

  const rawData = fs.readFileSync(archivoPath, "utf-8");
  const parsed = JSON.parse(rawData);
  const clientesRaw = Array.isArray(parsed)
    ? parsed
    : parsed.clientes || parsed.data || [];

  if (!Array.isArray(clientesRaw) || clientesRaw.length === 0) {
    console.error("\n[ERROR] El JSON no contiene un listado valido de clientes.");
    process.exit(1);
  }

  // Modalidades base + las del sistema legacy
  const modalidadesMap = new Map<number, { id: number; nombre: string; diasCiclo: number }>([
    [1, { id: 1, nombre: "Semanal", diasCiclo: 7 }],
    [2, { id: 2, nombre: "Quincenal", diasCiclo: 15 }],
    [3, { id: 3, nombre: "Mensual", diasCiclo: 30 }],
    [4, { id: 4, nombre: "Diario", diasCiclo: 1 }],
    [7, { id: 7, nombre: "Mensual (Legacy)", diasCiclo: 30 }],
  ]);

  const clientesLimpios: Array<{
    legacyId: number;
    nombre: string;
    ci: string | null;
    telefono: string | null;
    direccion: string | null;
    creadoEn: Date;
    cobranzas: any[];
  }> = [];

  const usedClienteIds = new Set<number>();
  let cisExtraidos = 0;
  let costosExtraidos = 0;
  let productosDetectados = 0;
  let totalCobranzasCount = 0;
  let totalCobrosCount = 0;
  let montoTotalVendido = 0;
  let montoTotalCobrado = 0;

  for (let i = 0; i < clientesRaw.length; i++) {
    const c = clientesRaw[i];
    let legacyId = toValidInt(c.idCliente ?? c.id ?? c.clienteId, i + 1);
    while (usedClienteIds.has(legacyId)) legacyId++;
    usedClienteIds.add(legacyId);

    const { ci, telefono } = separarCiYTelefono(
      c.telefono || c.celular,
      c.ci || c.documento
    );
    if (ci) cisExtraidos++;

    const cobranzasRaw = c.cobranzas || [];
    totalCobranzasCount += cobranzasRaw.length;

    for (const cob of cobranzasRaw) {
      const modId = toValidInt(cob.idModalidadPago ?? cob.modalidadPagoId, 3);
      if (!modalidadesMap.has(modId)) {
        modalidadesMap.set(modId, {
          id: modId,
          nombre: `Plan ${modId}`,
          diasCiclo: 30,
        });
      }

      const nombreProd = cob.nombre || cob.concepto || cob.articulo || cob.descripcion;
      if (nombreProd && String(nombreProd).trim().length > 0) {
        productosDetectados++;
      }

      const precio = Math.round(Number(cob.precio ?? 0));
      montoTotalVendido += precio;

      const { costo } = procesarObservacionYCosto(cob.obs || cob.observacion || null);
      if (costo !== null) costosExtraidos++;

      const cobrosRaw = cob.cobros || [];
      totalCobrosCount += cobrosRaw.length;
      for (const p of cobrosRaw) {
        montoTotalCobrado += Math.round(Number(p.monto ?? 0));
      }
    }

    clientesLimpios.push({
      legacyId,
      nombre: normalizarNombre(c.nombre),
      ci,
      telefono,
      direccion: c.direccion || c.domicilio || null,
      creadoEn: parseFecha(c.fechaAlta || c.createdAt || c.created_at),
      cobranzas: cobranzasRaw,
    });
  }

  console.log("\n--- RESUMEN DE LIMPIEZA DETECTADA ---");
  console.log(`Clientes procesados:      ${clientesLimpios.length}`);
  console.log(`CIs normalizados:         ${cisExtraidos}`);
  console.log(`Creditos / Ventas:        ${totalCobranzasCount}`);
  console.log(`Productos con nombre:     ${productosDetectados}`);
  console.log(`Costos extraidos de obs:  ${costosExtraidos}`);
  console.log(`Cobros historicos:        ${totalCobrosCount}`);
  console.log(`Total vendido calculado:  Gs. ${montoTotalVendido.toLocaleString("es-PY")}`);
  console.log(`Total cobrado calculado:  Gs. ${montoTotalCobrado.toLocaleString("es-PY")}`);
  console.log("-------------------------------------");

  if (dryRun) {
    console.log("\n[OK] Simulacion finalizada. No se modifico Supabase.");
    return;
  }

  // Respaldo previo automatico
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const snapshotPath = path.join(
    process.cwd(),
    "backups_seguridad",
    `pre_migracion_${timestamp}.json`
  );
  const clientesPrevios = await prisma.cliente.findMany({
    include: { cobranzas: { include: { cobros: true } } },
  });
  fs.writeFileSync(snapshotPath, JSON.stringify(clientesPrevios, null, 2), "utf-8");
  console.log(`\n[RESPALDO] Copia de seguridad previa guardada en:\n  ${snapshotPath}`);

  // Limpiar tablas y cargar nuevos datos
  console.log("\nLimpiando registros anteriores en Supabase...");
  await prisma.cobro.deleteMany();
  await prisma.cobranza.deleteMany();
  await prisma.cliente.deleteMany();

  await prisma.modalidadPago.createMany({
    data: Array.from(modalidadesMap.values()),
    skipDuplicates: true,
  });

  await prisma.cliente.createMany({
    data: clientesLimpios.map(({ cobranzas: _c, ...rest }) => rest),
  });

  const dbClientes = await prisma.cliente.findMany({
    select: { id: true, legacyId: true },
  });
  const clienteIdMap = new Map<number, number>();
  for (const dc of dbClientes) {
    if (dc.legacyId !== null) clienteIdMap.set(dc.legacyId, dc.id);
  }

  const cobranzasData: any[] = [];
  const usedCobranzaIds = new Set<number>();
  const cobrosTemp: { legacyCobranzaId: number; pago: any; index: number }[] = [];

  for (const c of clientesLimpios) {
    const dbClienteId = clienteIdMap.get(c.legacyId)!;

    for (let j = 0; j < c.cobranzas.length; j++) {
      const cob = c.cobranzas[j];
      let legacyCobId = toValidInt(
        cob.idCobranza ?? cob.id ?? cob.cobranzaId,
        c.legacyId * 1000 + (j + 1)
      );
      while (usedCobranzaIds.has(legacyCobId)) legacyCobId++;
      usedCobranzaIds.add(legacyCobId);

      const precio = Math.round(Number(cob.precio ?? 0));
      const cobrosList = cob.cobros || [];
      const totalPagado = cobrosList.reduce(
        (acc: number, item: any) => acc + Math.round(Number(item.monto ?? 0)),
        0
      );
      const estado = precio > 0 && totalPagado >= precio ? "PAGADO" : "ACTIVO";
      const { costo, observacionLimpia } = procesarObservacionYCosto(
        cob.obs || cob.observacion || null
      );

      const nombreProducto = normalizarNombre(
        cob.nombre || cob.concepto || cob.articulo || cob.descripcion || "Credito / Venta"
      );

      cobranzasData.push({
        legacyId: legacyCobId,
        clienteId: dbClienteId,
        modalidadPagoId: toValidInt(cob.idModalidadPago ?? cob.modalidadPagoId, 3),
        concepto: nombreProducto,
        precio,
        costo,
        cantidadPagos: toValidInt(cob.cantidadPagos, 1),
        fechaCompra: parseFecha(cob.fechaCompra || cob.fecha || cob.fechaAlta),
        fechaInicio: parseFecha(cob.fechaInicioCobro || cob.fechaInicio || cob.fechaCompra),
        observacion: observacionLimpia,
        estado,
      });

      cobrosList.forEach((pago: any, k: number) => {
        cobrosTemp.push({ legacyCobranzaId: legacyCobId, pago, index: k });
      });
    }
  }

  await prisma.cobranza.createMany({ data: cobranzasData });

  const dbCobranzas = await prisma.cobranza.findMany({
    select: { id: true, legacyId: true },
  });
  const cobranzaIdMap = new Map<number, number>();
  for (const dc of dbCobranzas) {
    if (dc.legacyId !== null) cobranzaIdMap.set(dc.legacyId, dc.id);
  }

  const cobrosData: any[] = [];
  const usedCobroIds = new Set<number>();

  for (const item of cobrosTemp) {
    const dbCobranzaId = cobranzaIdMap.get(item.legacyCobranzaId)!;
    const { pago, index } = item;
    let legacyCobroId = toValidInt(
      pago.idCobro ?? pago.id ?? pago.cobroId,
      item.legacyCobranzaId * 1000 + (index + 1)
    );
    while (usedCobroIds.has(legacyCobroId)) legacyCobroId++;
    usedCobroIds.add(legacyCobroId);

    const cargoExtraCargos = Array.isArray(pago.cargos)
      ? pago.cargos.reduce((acc: number, cg: any) => acc + Math.round(Number(cg.monto ?? 0)), 0)
      : 0;

    cobrosData.push({
      legacyId: legacyCobroId,
      cobranzaId: dbCobranzaId,
      monto: Math.round(Number(pago.monto ?? 0)),
      cargoExtra: Math.round(Number(pago.cargoAdicional ?? pago.cargoExtra ?? cargoExtraCargos)),
      fechaCobro: parseFecha(pago.fechaCobro || pago.fecha),
      fechaRegistro: parseFecha(pago.fechaAlta || pago.fechaRegistro || pago.fechaCobro),
      latitud: parseCoord(pago.latitudCobro ?? pago.latitud),
      longitud: parseCoord(pago.longitudCobro ?? pago.longitud),
      observacion: pago.obs || pago.observacion || null,
    });
  }

  await prisma.cobro.createMany({ data: cobrosData });

  console.log("\n==================================================");
  console.log("  MIGRACION REAL COMPLETADA CON EXITO");
  console.log("==================================================");
}

main()
  .catch((e) => {
    console.error("\n[ERROR CRITICO EN MIGRACION]:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });