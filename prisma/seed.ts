import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function separarCiYTelefono(rawTel?: string | null, rawCi?: string | null): {
  ci: string | null;
  telefono: string | null;
} {
  let ci: string | null = rawCi ? String(rawCi).replace(/\./g, "").trim() : null;
  if (!rawTel) return { ci, telefono: null };

  // Divide si vienen varios valores separados por / , ; o -
  const partes = String(rawTel)
    .split(/[\/,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const telefonosLimpios: string[] = [];

  for (const parte of partes) {
    // Quita espacios y guiones para analizar digitos
    const soloDigitos = parte.replace(/[\s\-()]/g, "");

    // Patron de CI paraguaya: tiene puntos de miles (ej. 7.661.552) o son 6-7 digitos sin empezar con 0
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
  const regexCosto = /\bcosto\s*[:\-]?\s*([\d.]+)/i;
  const match = obs.match(regexCosto);
  let costo: number | null = null;
  if (match) {
    const num = parseInt(match[1].replace(/\./g, ""), 10);
    if (!isNaN(num)) costo = num;
  }
  const sinCosto = obs
    .replace(regexCosto, "")
    .replace(/^[\s\-/,.;]+|[\s\-/,.;]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return {
    costo,
    observacionLimpia: sinCosto.length > 0 ? sinCosto : null,
  };
}

function parseFecha(fecha?: string | null): Date {
  if (!fecha) return new Date();
  const parsed = new Date(fecha);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function toValidInt(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

async function main() {
  const backupPath = path.join(process.cwd(), "prisma", "backup", "backup.json");
  const rawData = fs.readFileSync(backupPath, "utf-8");
  const parsed = JSON.parse(rawData);
  const clientes = Array.isArray(parsed) ? parsed : parsed.clientes || parsed.data || [];

  console.log(`Preparando carga masiva limpia de ${clientes.length} clientes...`);

  await prisma.cobro.deleteMany();
  await prisma.cobranza.deleteMany();
  await prisma.cliente.deleteMany();

  const modalidadesMap = new Map<number, { id: number; nombre: string; diasCiclo: number }>([
    [1, { id: 1, nombre: "Semanal", diasCiclo: 7 }],
    [2, { id: 2, nombre: "Quincenal", diasCiclo: 15 }],
    [3, { id: 3, nombre: "Mensual", diasCiclo: 30 }],
    [4, { id: 4, nombre: "Diario", diasCiclo: 1 }],
  ]);

  const clientesData: any[] = [];
  const usedClienteIds = new Set<number>();
  let cisSeparados = 0;

  for (let i = 0; i < clientes.length; i++) {
    const c = clientes[i];
    let legacyId = toValidInt(c.idCliente ?? c.id ?? c.clienteId, i + 1);
    while (usedClienteIds.has(legacyId)) legacyId++;
    usedClienteIds.add(legacyId);
    c._resolvedId = legacyId;

    const { ci, telefono } = separarCiYTelefono(c.telefono || c.celular, c.ci || c.documento);
    if (ci) cisSeparados++;

    clientesData.push({
      legacyId,
      nombre: (c.nombre || "Sin Nombre").trim(),
      ci,
      telefono,
      direccion: c.direccion || c.domicilio || null,
      creadoEn: parseFecha(c.fechaAlta || c.createdAt || c.created_at),
    });

    for (const cob of c.cobranzas || []) {
      const modId = toValidInt(cob.idModalidadPago ?? cob.modalidadPagoId, 3);
      if (!modalidadesMap.has(modId)) {
        modalidadesMap.set(modId, { id: modId, nombre: `Modalidad ${modId}`, diasCiclo: 30 });
      }
    }
  }

  await prisma.modalidadPago.createMany({
    data: Array.from(modalidadesMap.values()),
    skipDuplicates: true,
  });

  await prisma.cliente.createMany({ data: clientesData });
  const dbClientes = await prisma.cliente.findMany({ select: { id: true, legacyId: true } });
  const clienteIdMap = new Map<number, number>();
  for (const dc of dbClientes) {
    if (dc.legacyId !== null) clienteIdMap.set(dc.legacyId, dc.id);
  }

  const cobranzasData: any[] = [];
  const usedCobranzaIds = new Set<number>();
  const cobrosTemp: { legacyCobranzaId: number; pago: any; index: number }[] = [];

  for (const c of clientes) {
    const dbClienteId = clienteIdMap.get(c._resolvedId)!;
    const cobranzas = c.cobranzas || [];

    for (let j = 0; j < cobranzas.length; j++) {
      const cob = cobranzas[j];
      let legacyCobId = toValidInt(
        cob.idCobranza ?? cob.id ?? cob.cobranzaId,
        c._resolvedId * 1000 + (j + 1)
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

      cobranzasData.push({
        legacyId: legacyCobId,
        clienteId: dbClienteId,
        modalidadPagoId: toValidInt(cob.idModalidadPago ?? cob.modalidadPagoId, 3),
        concepto: (cob.concepto || cob.articulo || cob.descripcion || "Credito / Venta").trim(),
        precio,
        costo,
        cantidadPagos: toValidInt(cob.cantidadPagos, 1),
        fechaCompra: parseFecha(cob.fechaCompra || cob.fecha || cob.createdAt),
        fechaInicio: parseFecha(cob.fechaInicio || cob.fechaCompra || cob.fecha),
        observacion: observacionLimpia,
        estado,
      });

      cobrosList.forEach((pago: any, k: number) => {
        cobrosTemp.push({ legacyCobranzaId: legacyCobId, pago, index: k });
      });
    }
  }

  await prisma.cobranza.createMany({ data: cobranzasData });
  const dbCobranzas = await prisma.cobranza.findMany({ select: { id: true, legacyId: true } });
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

    cobrosData.push({
      legacyId: legacyCobroId,
      cobranzaId: dbCobranzaId,
      monto: Math.round(Number(pago.monto ?? 0)),
      cargoExtra: Math.round(Number(pago.cargoAdicional ?? pago.cargoExtra ?? 0)),
      fechaCobro: parseFecha(pago.fechaCobro || pago.fecha),
      fechaRegistro: parseFecha(pago.fechaRegistro || pago.fechaCobro || pago.fecha),
      latitud: pago.latitud ? Number(pago.latitud) : null,
      longitud: pago.longitud ? Number(pago.longitud) : null,
      observacion: pago.obs || pago.observacion || null,
    });
  }

  await prisma.cobro.createMany({ data: cobrosData });

  console.log("========================================");
  console.log("Migracion masiva limpia completada:");
  console.log(`- Clientes importados:  ${clientesData.length}`);
  console.log(`- CIs extraidos a campo:${cisSeparados}`);
  console.log(`- Creditos/Ventas:      ${cobranzasData.length}`);
  console.log(`- Cobros registrados:   ${cobrosData.length}`);
  console.log("========================================");
}

main()
  .catch((e) => {
    console.error("Error durante la migracion:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });