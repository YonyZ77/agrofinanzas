import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// --- MODALIDADES LIMPIAS (SOLO LAS 5 QUE USA EL CLIENTE) ---

const MODALIDADES_LIMPIAS = [
  { id: 0, nombre: "Contado", diasCiclo: 1 },
  { id: 1, nombre: "Diario", diasCiclo: 1 },
  { id: 4, nombre: "Semanal", diasCiclo: 7 },
  { id: 6, nombre: "Quincenal", diasCiclo: 15 },
  { id: 7, nombre: "Mensual", diasCiclo: 30 },
] as const;

function normalizarModalidadId(rawModalidad: unknown, cantidadPagos: number): number {
  const modId = toValidInt(rawModalidad, 0);

  // Si en la app legacy dejaron "1" (Diario por defecto) pero es venta de 1 solo pago -> Contado (0)
  if (modId === 1 && cantidadPagos <= 1) {
    return 0;
  }

  switch (modId) {
    case 0:
      return 0; // Contado
    case 1:
    case 3: // Cada 3 días -> Diario
      return 1; // Diario
    case 2: // Cada 2 días (mediana 7d en el backup) -> Semanal
    case 4:
      return 4; // Semanal
    case 5: // Cada 10 días -> Quincenal
    case 6:
    case 9: // Personalizado (mediana 15d en el backup) -> Quincenal
      return 6; // Quincenal
    case 7:
    case 8: // Bimestral (mediana 31d en el backup) -> Mensual
      return 7; // Mensual
    default:
      return cantidadPagos <= 1 ? 0 : 7;
  }
}

// --- FUNCIONES DE NORMALIZACION Y LIMPIEZA ---

function normalizarNombre(raw?: string | null): string {
  if (!raw) return "Sin Nombre";
  return String(raw).replace(/\s+/g, " ").trim();
}

function esNumeroTelefonoPyOAr(valor: string): boolean {
  const limpio = valor.replace(/[\s\-().]/g, "");
  // Internacional explícito (+595 Paraguay, +54 Argentina, +1 EEUU, etc.)
  if (/^\+\d{8,15}$/.test(limpio)) return true;
  // Celular Paraguay: 09xx xxxxxx (10 dígitos) o 9xx xxxxxx (9 dígitos)
  if (/^(?:0?9[6-9]\d{7}|5959\d{8})$/.test(limpio)) return true;
  // Línea baja Paraguay (ej. Encarnación 071 xxxxxx)
  if (/^0[2-8]\d{7,8}$/.test(limpio)) return true;
  // Celular/Fijo Argentina (ej. Posadas/Misiones 3764xxxxxx, 11xxxxxxxx, 549...)
  if (/^(?:549?\d{10}|11\d{8}|[23]\d{9})$/.test(limpio)) return true;

  return false;
}

function separarCiYTelefono(
  rawCelular?: string | null,
  rawTel?: string | null,
  rawCi?: string | null
): {
  ci: string | null;
  telefono: string | null;
} {
  let ci: string | null = rawCi
    ? String(rawCi).replace(/[^\d]/g, "").trim() || null
    : null;

  const candidatos = [rawCelular, rawTel]
    .filter(Boolean)
    .flatMap((campo) =>
      String(campo)
        .split(/[\/,;]+/)
        .map((p) => p.trim())
        .filter(Boolean)
    );

  const telefonosLimpios: string[] = [];

  for (const parte of candidatos) {
    const soloDigitos = parte.replace(/[\s\-().+]/g, "");
    const esCiConPuntos = /^\d{1,2}\.\d{3}\.\d{3}$/.test(parte);
    // CI paraguaya típica sin puntos: 6 o 7 dígitos (entre 100.000 y 9.999.999)
    const esCiSinPuntos = /^[1-9]\d{5,6}$/.test(soloDigitos) && !parte.startsWith("+");

    if (esNumeroTelefonoPyOAr(parte)) {
      if (!telefonosLimpios.includes(parte)) {
        telefonosLimpios.push(parte);
      }
    } else if (esCiConPuntos || esCiSinPuntos) {
      if (!ci) {
        ci = soloDigitos;
      }
    } else {
      // Cualquier otro formato largo (>7 dígitos) se conserva como teléfono
      if (soloDigitos.length >= 8 && !telefonosLimpios.includes(parte)) {
        telefonosLimpios.push(parte);
      }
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
  const texto = obs ? String(obs).trim() : "";

  let costo: number | null = null;
  let sinCosto = texto;

  if (texto.length > 0) {
    // Captura "880.000Gs.", "3.627.000 Gs.", "2.000.000" e incluso typos como "32.0000Gs."
    const regexCostoGs = /(?:costo\s*[:\-]?\s*)?(\d{1,3}(?:\.\d{3,4})+|\d{5,})\s*(?:gs\.?)?/i;
    const match = texto.match(regexCostoGs);

    if (match) {
      let rawNumStr = match[1];
      // Corrige error de tipeo tipo "32.0000" -> "32000"
      const partesPunto = rawNumStr.split(".");
      if (partesPunto.length > 1 && partesPunto[partesPunto.length - 1].length === 4) {
        partesPunto[partesPunto.length - 1] = partesPunto[partesPunto.length - 1].slice(0, 3);
        rawNumStr = partesPunto.join("");
      } else {
        rawNumStr = rawNumStr.replace(/\./g, "");
      }

      const num = parseInt(rawNumStr, 10);
      if (!Number.isNaN(num) && num > 0) {
        costo = num;
        sinCosto = texto.replace(match[0], "");
      }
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
  const normalizada = String(fecha).trim().replace(/\//g, "-");

  // Si viene solo como "YYYY-MM-DD", fijar mediodía UTC (09:00 AM Paraguay)
  // igual que en los endpoints POST para evitar retroceder de día en UTC-3
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalizada)) {
    const parsed = new Date(`${normalizada}T12:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  // Si viene con hora pero sin zona horaria (ej. "2026-12-09 14:30:00"), asumir hora Paraguay (-03:00)
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(normalizada)) {
    const isoParaguay = `${normalizada.replace(" ", "T")}-03:00`;
    const parsed = new Date(isoParaguay);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  const parsed = new Date(normalizada);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function toValidInt(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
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
  console.log("  AGROFINANZAS - MIGRACION Y LIMPIEZA DE DATOS");
  console.log("==================================================");
  console.log(`Modo:    ${dryRun ? "SIMULACION (--dry-run)" : "PRODUCCION (Sobrescribe DB)"}`);
  console.log("Costos:  Solo reales de obs (si no tiene, queda null)");
  console.log(`Archivo: ${archivoPath}`);

  if (!fs.existsSync(archivoPath)) {
    console.error(`\n[ERROR] No se encontro el archivo JSON en: ${archivoPath}`);
    process.exit(1);
  }

  if (!dryRun && !confirmado) {
    console.error("\n[BLOQUEADO POR SEGURIDAD]");
    console.error("Agrega --confirmar para ejecutar en produccion:");
    console.error("  npx tsx scripts/migrar-cliente.ts --confirmar --archivo=prisma/backup/agrofinanza.json");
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

  const clientesLimpios: Array<{
    legacyId: number;
    nombre: string;
    ci: string | null;
    telefono: string | null;
    direccion: string | null;
    creadoEn: Date;
    cobranzas: any[];
  }> = [];

  const conteoPorModalidad = new Map<number, number>(
    MODALIDADES_LIMPIAS.map((m) => [m.id, 0])
  );

  let cisExtraidos = 0;
  let telefonosExtraidos = 0;
  let obsClientesPreservadas = 0;
  let cobrosConHoraPreservada = 0;
  let costosRealesObs = 0;
  let creditosSinCosto = 0;
  let totalCobranzasCount = 0;
  let totalCobrosCount = 0;
  let montoTotalVendido = 0;
  let montoTotalCobrado = 0;

  for (let i = 0; i < clientesRaw.length; i++) {
    const c = clientesRaw[i];
    const legacyId = i + 1;

    const { ci, telefono } = separarCiYTelefono(
      c.celular,
      c.telefono,
      c.ci || c.documento
    );
    if (ci) cisExtraidos++;
    if (telefono) telefonosExtraidos++;

    // Preservar obs del cliente (referencias/negocios) concatenándola a direccion
    const domBase = String(c.dom || c.direccion || c.domicilio || "").trim();
    const obsCliente = c.obs ? String(c.obs).trim() : "";
    if (obsCliente) obsClientesPreservadas++;

    const direccionFinal =
      [domBase, obsCliente ? `Ref: ${obsCliente}` : ""]
        .filter(Boolean)
        .join(" | ") || null;

    const cobranzasRaw = c.cobranzas || [];
    totalCobranzasCount += cobranzasRaw.length;

    for (const cob of cobranzasRaw) {
      const cobrosRaw = cob.cobros || [];
      const cantidadPagos = Math.max(toValidInt(cob.cantidadPagos, 1), cobrosRaw.length, 1);
      const modId = normalizarModalidadId(
        cob.idModalidadPago ?? cob.modalidadPagoId,
        cantidadPagos
      );
      conteoPorModalidad.set(modId, (conteoPorModalidad.get(modId) ?? 0) + 1);

      const precio = Math.round(Number(cob.precio ?? 0));
      montoTotalVendido += precio;

      const { costo } = procesarObservacionYCosto(cob.obs || cob.observacion || null);
      if (costo !== null) {
        costosRealesObs++;
      } else {
        creditosSinCosto++;
      }

      totalCobrosCount += cobrosRaw.length;
      for (const p of cobrosRaw) {
        if (p.fechaCobro && p.horaCobro) cobrosConHoraPreservada++;
        montoTotalCobrado += Math.round(Number(p.monto ?? 0));
      }
    }

    clientesLimpios.push({
      legacyId,
      nombre: normalizarNombre(c.nombre),
      ci,
      telefono,
      direccion: direccionFinal,
      creadoEn: parseFecha(c.fechaAlta || c.createdAt || c.created_at),
      cobranzas: cobranzasRaw,
    });
  }

  console.log("\n--- RESUMEN DE LIMPIEZA DETECTADA ---");
  console.log(`Clientes procesados:       ${clientesLimpios.length}`);
  console.log(`Telefonos validados:       ${telefonosExtraidos}`);
  console.log(`CIs extraidos:             ${cisExtraidos}`);
  console.log(`Refs (obs cliente) unidas: ${obsClientesPreservadas}`);
  console.log(`Creditos / Ventas:         ${totalCobranzasCount}`);
  console.log(`Costos reales (de obs):    ${costosRealesObs}`);
  console.log(`Creditos sin costo (null): ${creditosSinCosto}`);
  console.log(`Cobros historicos:         ${totalCobrosCount}`);
  console.log(`Cobros con horaCobro:      ${cobrosConHoraPreservada}`);
  console.log(`Total vendido calculado:   Gs. ${montoTotalVendido.toLocaleString("es-PY")}`);
  console.log(`Total cobrado calculado:   Gs. ${montoTotalCobrado.toLocaleString("es-PY")}`);
  console.log("\n--- DISTRIBUCION POR MODALIDAD LIMPIA ---");
  for (const mod of MODALIDADES_LIMPIAS) {
    console.log(
      `  [${mod.id}] ${mod.nombre.padEnd(10)} (${mod.diasCiclo}d): ${conteoPorModalidad.get(mod.id) ?? 0} creditos`
    );
  }
  console.log("-----------------------------------------");

  if (dryRun) {
    console.log("\n[OK] Simulacion finalizada. No se modifico Supabase.");
    return;
  }

  // Respaldo previo automatico
  const backupDir = path.join(process.cwd(), "backups_seguridad");
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const snapshotPath = path.join(backupDir, `pre_migracion_${timestamp}.json`);
  const clientesPrevios = await prisma.cliente.findMany({
    include: { cobranzas: { include: { cobros: true } } },
  });
  fs.writeFileSync(snapshotPath, JSON.stringify(clientesPrevios, null, 2), "utf-8");
  console.log(`\n[RESPALDO] Copia previa guardada en:\n  ${snapshotPath}`);

  // Limpiar tablas y cargar nuevos datos
  console.log("\nLimpiando registros anteriores en Supabase...");
  await prisma.cobro.deleteMany();
  await prisma.cobranza.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.modalidadPago.deleteMany();

  await prisma.modalidadPago.createMany({
    data: [...MODALIDADES_LIMPIAS],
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
  const cobrosTemp: { legacyCobranzaId: number; pago: any }[] = [];
  let seqCobranzaId = 1;

  for (const c of clientesLimpios) {
    const dbClienteId = clienteIdMap.get(c.legacyId)!;

    for (const cob of c.cobranzas) {
      const legacyCobId = seqCobranzaId++;
      const precio = Math.round(Number(cob.precio ?? 0));
      const cobrosList = cob.cobros || [];
      const totalPagado = cobrosList.reduce(
        (acc: number, item: any) => acc + Math.round(Number(item.monto ?? 0)),
        0
      );
      const estado = precio > 0 && totalPagado >= precio ? "PAGADO" : "ACTIVO";

      const cantidadPagos = Math.max(toValidInt(cob.cantidadPagos, 1), cobrosList.length, 1);
      const modalidadPagoId = normalizarModalidadId(
        cob.idModalidadPago ?? cob.modalidadPagoId,
        cantidadPagos
      );

      const { costo, observacionLimpia } = procesarObservacionYCosto(
        cob.obs || cob.observacion || null
      );

      const nombreProducto = normalizarNombre(
        cob.nombre || cob.concepto || cob.articulo || cob.descripcion || "Credito / Venta"
      );

      cobranzasData.push({
        legacyId: legacyCobId,
        clienteId: dbClienteId,
        modalidadPagoId,
        concepto: nombreProducto,
        precio,
        costo,
        cantidadPagos,
        fechaCompra: parseFecha(cob.fechaCompra || cob.fecha || cob.fechaAlta),
        fechaInicio: parseFecha(cob.fechaInicioCobro || cob.fechaInicio || cob.fechaCompra),
        observacion: observacionLimpia,
        estado,
      });

      for (const pago of cobrosList) {
        cobrosTemp.push({ legacyCobranzaId: legacyCobId, pago });
      }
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
  let seqCobroId = 1;

  for (const item of cobrosTemp) {
    const dbCobranzaId = cobranzaIdMap.get(item.legacyCobranzaId)!;
    const { pago } = item;
    const legacyCobroId = seqCobroId++;

    const cargoExtraCargos = Array.isArray(pago.cargos)
      ? pago.cargos.reduce((acc: number, cg: any) => acc + Math.round(Number(cg.monto ?? 0)), 0)
      : 0;

    // Conservar horaCobro cuando exista en el respaldo
    const fechaHoraCobro =
      pago.fechaCobro && pago.horaCobro
        ? `${String(pago.fechaCobro).trim()} ${String(pago.horaCobro).trim()}`
        : pago.fechaCobro || pago.fecha;

    cobrosData.push({
      legacyId: legacyCobroId,
      cobranzaId: dbCobranzaId,
      monto: Math.round(Number(pago.monto ?? 0)),
      cargoExtra: Math.round(Number(pago.cargoAdicional ?? pago.cargoExtra ?? cargoExtraCargos)),
      fechaCobro: parseFecha(fechaHoraCobro),
      fechaRegistro: parseFecha(pago.fechaAlta || pago.fechaRegistro || fechaHoraCobro),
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