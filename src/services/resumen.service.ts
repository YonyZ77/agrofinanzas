import { prisma } from "@/lib/prisma";

export interface TopDeudor {
  cobranzaId: number;
  clienteId: number;
  clienteNombre: string;
  telefono: string | null;
  concepto: string;
  precio: number;
  pagado: number;
  pendiente: number;
}

export interface DeudorAgrupado {
  clienteId: number;
  clienteNombre: string;
  ci: string | null;
  telefono: string | null;
  creditosActivos: number;
  totalComprado: number;
  totalPagado: number;
  saldoTotal: number;
}

export interface CobroPendienteAgenda {
  cobranzaId: number;
  clienteId: number;
  clienteNombre: string;
  telefono: string | null;
  concepto: string;
  modalidadNombre: string;
  cuotaSugerida: number;
  pendiente: number;
  diasAtraso: number;
  fechaProximaCuota: Date;
}

export interface DistribucionModalidad {
  modalidadId: number;
  nombre: string;
  cantidadCreditos: number;
  saldoPendiente: number;
  porcentaje: number;
}

export interface ResumenDashboard {
  kpis: {
    totalClientes: number;
    cobranzasActivas: number;
    cobranzasPagadas: number;
    totalVendido: number;
    totalCobrado: number;
    saldoPendiente: number;
    porcentajeRecuperado: number;
    gananciaEstimada: number;
    operacionesConCosto: number;
    cobradoMes: number;
    cantidadCobrosMes: number;
    cobradoHoy: number;
    cantidadCobrosHoy: number;
    metaHoyEstimada: number;
    cantidadAgendaHoy: number;
  };
  cobrosAgenda: CobroPendienteAgenda[];
  distribucionModalidades: DistribucionModalidad[];
  ultimosCobros: Array<{
    id: number;
    monto: number;
    fechaCobro: Date;
    cobranza: {
      id: number;
      concepto: string;
      cliente: {
        id: number;
        nombre: string;
        ci: string | null;
      };
    };
  }>;
  mayoresDeudores: TopDeudor[];
  rankingDeudoresCliente: DeudorAgrupado[];
}

function obtenerFechaParaguayPartes(fecha: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const [y, m, d] = formatter.format(fecha).split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function sumarCicloParaguay(
  fechaInicio: Date,
  indiceCuota: number,
  modalidadId: number,
  diasCiclo: number
): Date {
  const { year: y, month: m, day: d } = obtenerFechaParaguayPartes(fechaInicio);
  // 15:00 UTC equivale a 12:00 en Paraguay (UTC-3)
  const base = new Date(Date.UTC(y, m, d, 15, 0, 0));

  if (modalidadId === 7) {
    const targetMonth = m + indiceCuota;
    const targetYear = y + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const ultimoDiaMes = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    base.setUTCFullYear(targetYear, normalizedMonth, Math.min(d, ultimoDiaMes));
  } else {
    base.setUTCDate(base.getUTCDate() + indiceCuota * Math.max(1, diasCiclo));
  }

  return base;
}

export async function obtenerResumenFinanciero(): Promise<ResumenDashboard> {
  const { year, month, day } = obtenerFechaParaguayPartes(new Date());

  // 00:00:00 en Paraguay (UTC-3) = 03:00:00 UTC
  const inicioHoy = new Date(Date.UTC(year, month, day, 3, 0, 0));
  const finHoy = new Date(Date.UTC(year, month, day + 1, 3, 0, 0));
  const inicioMes = new Date(Date.UTC(year, month, 1, 3, 0, 0));
  const hoyParaguayMediodia = Date.UTC(year, month, day, 15, 0, 0);

  const [
    kpisRaw,
    ultimosCobros,
    mayoresDeudoresRaw,
    rankingDeudoresRaw,
    activasDetalle,
  ] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        totalClientes: bigint;
        cobranzasActivas: bigint;
        cobranzasPagadas: bigint;
        totalVendido: bigint;
        gananciaEstimada: bigint;
        operacionesConCosto: bigint;
        totalCobrado: bigint;
        cobradoMes: bigint;
        cantidadCobrosMes: bigint;
        cobradoHoy: bigint;
        cantidadCobrosHoy: bigint;
      }>
    >`
      SELECT
        (SELECT COUNT(*) FROM "Cliente" WHERE activo = true) AS "totalClientes",
        (SELECT COUNT(*) FROM "Cobranza" WHERE estado = 'ACTIVO') AS "cobranzasActivas",
        (SELECT COUNT(*) FROM "Cobranza" WHERE estado = 'PAGADO') AS "cobranzasPagadas",
        (SELECT COALESCE(SUM(precio), 0) FROM "Cobranza") AS "totalVendido",
        (SELECT COALESCE(SUM(precio - costo), 0) FROM "Cobranza" WHERE costo IS NOT NULL) AS "gananciaEstimada",
        (SELECT COUNT(*) FROM "Cobranza" WHERE costo IS NOT NULL) AS "operacionesConCosto",
        (SELECT COALESCE(SUM(monto), 0) FROM "Cobro") AS "totalCobrado",
        (SELECT COALESCE(SUM(monto), 0) FROM "Cobro" WHERE "fechaCobro" >= ${inicioMes}) AS "cobradoMes",
        (SELECT COUNT(*) FROM "Cobro" WHERE "fechaCobro" >= ${inicioMes}) AS "cantidadCobrosMes",
        (SELECT COALESCE(SUM(monto), 0) FROM "Cobro" WHERE "fechaCobro" >= ${inicioHoy} AND "fechaCobro" < ${finHoy}) AS "cobradoHoy",
        (SELECT COUNT(*) FROM "Cobro" WHERE "fechaCobro" >= ${inicioHoy} AND "fechaCobro" < ${finHoy}) AS "cantidadCobrosHoy"
    `,
    prisma.cobro.findMany({
      take: 6,
      orderBy: [{ fechaCobro: "desc" }, { id: "desc" }],
      select: {
        id: true,
        monto: true,
        fechaCobro: true,
        cobranza: {
          select: {
            id: true,
            concepto: true,
            cliente: { select: { id: true, nombre: true, ci: true } },
          },
        },
      },
    }),
    prisma.$queryRaw<
      Array<{
        cobranzaId: number;
        clienteId: number;
        clienteNombre: string;
        telefono: string | null;
        concepto: string;
        precio: number;
        pagado: bigint;
        pendiente: bigint;
      }>
    >`
      SELECT
        c.id AS "cobranzaId",
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        cl.telefono AS "telefono",
        c.concepto AS "concepto",
        c.precio AS "precio",
        COALESCE(SUM(p.monto), 0) AS "pagado",
        (c.precio - COALESCE(SUM(p.monto), 0)) AS "pendiente"
      FROM "Cobranza" c
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      LEFT JOIN "Cobro" p ON p."cobranzaId" = c.id
      WHERE c.estado = 'ACTIVO'
      GROUP BY c.id, cl.id, cl.nombre, cl.telefono, c.concepto, c.precio
      HAVING (c.precio - COALESCE(SUM(p.monto), 0)) > 0
      ORDER BY "pendiente" DESC
      LIMIT 6
    `,
    prisma.$queryRaw<
      Array<{
        clienteId: number;
        clienteNombre: string;
        ci: string | null;
        telefono: string | null;
        creditosActivos: bigint;
        totalComprado: bigint;
        totalPagado: bigint;
        saldoTotal: bigint;
      }>
    >`
      SELECT
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        cl.ci AS "ci",
        cl.telefono AS "telefono",
        COUNT(DISTINCT c.id) AS "creditosActivos",
        COALESCE(SUM(DISTINCT_PRECIOS.precio), 0) AS "totalComprado",
        COALESCE(SUM(DISTINCT_PRECIOS.pagado), 0) AS "totalPagado",
        COALESCE(SUM(DISTINCT_PRECIOS.precio - DISTINCT_PRECIOS.pagado), 0) AS "saldoTotal"
      FROM "Cliente" cl
      INNER JOIN (
        SELECT
          c2.id,
          c2."clienteId",
          c2.precio,
          COALESCE(SUM(p2.monto), 0) AS pagado
        FROM "Cobranza" c2
        LEFT JOIN "Cobro" p2 ON p2."cobranzaId" = c2.id
        WHERE c2.estado = 'ACTIVO'
        GROUP BY c2.id, c2."clienteId", c2.precio
        HAVING (c2.precio - COALESCE(SUM(p2.monto), 0)) > 0
      ) DISTINCT_PRECIOS ON DISTINCT_PRECIOS."clienteId" = cl.id
      INNER JOIN "Cobranza" c ON c.id = DISTINCT_PRECIOS.id
      GROUP BY cl.id, cl.nombre, cl.ci, cl.telefono
      ORDER BY "saldoTotal" DESC
    `,
    prisma.cobranza.findMany({
      where: { estado: "ACTIVO" },
      select: {
        id: true,
        concepto: true,
        precio: true,
        cantidadPagos: true,
        fechaInicio: true,
        modalidadPagoId: true,
        modalidadPago: {
          select: { id: true, nombre: true, diasCiclo: true },
        },
        cliente: {
          select: { id: true, nombre: true, telefono: true },
        },
        cobros: {
          select: { monto: true },
        },
      },
    }),
  ]);

  const row = kpisRaw[0];
  const totalVendido = Number(row?.totalVendido ?? 0);
  const totalCobrado = Number(row?.totalCobrado ?? 0);
  const saldoPendiente = Math.max(0, totalVendido - totalCobrado);
  const porcentajeRecuperado =
    totalVendido > 0
      ? Math.min(100, Math.round((totalCobrado / totalVendido) * 100))
      : 0;

  const agendaCompleta: CobroPendienteAgenda[] = [];
  const mapaModalidades = new Map<
    number,
    { nombre: string; cantidadCreditos: number; saldoPendiente: number }
  >();
  let totalSaldoModalidades = 0;

  for (const cob of activasDetalle) {
    const pagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const pendiente = Math.max(0, cob.precio - pagado);
    if (pendiente <= 0) continue;

    totalSaldoModalidades += pendiente;
    const modEntry = mapaModalidades.get(cob.modalidadPagoId) || {
      nombre: cob.modalidadPago.nombre,
      cantidadCreditos: 0,
      saldoPendiente: 0,
    };
    modEntry.cantidadCreditos += 1;
    modEntry.saldoPendiente += pendiente;
    mapaModalidades.set(cob.modalidadPagoId, modEntry);

    const cuotasTotales = Math.max(1, cob.cantidadPagos);
    const valorCuotaBase = Math.ceil(cob.precio / cuotasTotales);
    const cuotasCubiertas =
      valorCuotaBase > 0 ? Math.floor(pagado / valorCuotaBase) : 0;
    const indiceProximaCuota = Math.min(cuotasTotales - 1, cuotasCubiertas);

    const fechaProximaCuota = sumarCicloParaguay(
      cob.fechaInicio,
      indiceProximaCuota,
      cob.modalidadPagoId,
      cob.modalidadPago.diasCiclo
    );

    const diffMs = hoyParaguayMediodia - fechaProximaCuota.getTime();
    const diasAtraso = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diasAtraso >= 0) {
      agendaCompleta.push({
        cobranzaId: cob.id,
        clienteId: cob.cliente.id,
        clienteNombre: cob.cliente.nombre,
        telefono: cob.cliente.telefono,
        concepto: cob.concepto,
        modalidadNombre: cob.modalidadPago.nombre,
        cuotaSugerida: Math.min(pendiente, valorCuotaBase),
        pendiente,
        diasAtraso,
        fechaProximaCuota,
      });
    }
  }

  agendaCompleta.sort((a, b) => a.diasAtraso - b.diasAtraso);

  const metaHoyEstimada = agendaCompleta
    .filter((item) => item.diasAtraso <= 7)
    .reduce((acc, item) => acc + item.cuotaSugerida, 0);

  const distribucionModalidades: DistribucionModalidad[] = Array.from(
    mapaModalidades.entries()
  )
    .map(([modalidadId, data]) => ({
      modalidadId,
      nombre: data.nombre,
      cantidadCreditos: data.cantidadCreditos,
      saldoPendiente: data.saldoPendiente,
      porcentaje:
        totalSaldoModalidades > 0
          ? Math.round((data.saldoPendiente / totalSaldoModalidades) * 100)
          : 0,
    }))
    .sort((a, b) => b.saldoPendiente - a.saldoPendiente);

  const mayoresDeudores: TopDeudor[] = mayoresDeudoresRaw.map((r) => ({
    cobranzaId: Number(r.cobranzaId),
    clienteId: Number(r.clienteId),
    clienteNombre: r.clienteNombre,
    telefono: r.telefono,
    concepto: r.concepto,
    precio: Number(r.precio),
    pagado: Number(r.pagado),
    pendiente: Number(r.pendiente),
  }));

  const rankingDeudoresCliente: DeudorAgrupado[] = rankingDeudoresRaw.map((r) => ({
    clienteId: Number(r.clienteId),
    clienteNombre: r.clienteNombre,
    ci: r.ci,
    telefono: r.telefono,
    creditosActivos: Number(r.creditosActivos),
    totalComprado: Number(r.totalComprado),
    totalPagado: Number(r.totalPagado),
    saldoTotal: Number(r.saldoTotal),
  }));

  return {
    kpis: {
      totalClientes: Number(row?.totalClientes ?? 0),
      cobranzasActivas: Number(row?.cobranzasActivas ?? 0),
      cobranzasPagadas: Number(row?.cobranzasPagadas ?? 0),
      totalVendido,
      totalCobrado,
      saldoPendiente,
      porcentajeRecuperado,
      gananciaEstimada: Number(row?.gananciaEstimada ?? 0),
      operacionesConCosto: Number(row?.operacionesConCosto ?? 0),
      cobradoMes: Number(row?.cobradoMes ?? 0),
      cantidadCobrosMes: Number(row?.cantidadCobrosMes ?? 0),
      cobradoHoy: Number(row?.cobradoHoy ?? 0),
      cantidadCobrosHoy: Number(row?.cantidadCobrosHoy ?? 0),
      metaHoyEstimada,
      cantidadAgendaHoy: agendaCompleta.length,
    },
    cobrosAgenda: agendaCompleta.slice(0, 10),
    distribucionModalidades,
    ultimosCobros,
    mayoresDeudores,
    rankingDeudoresCliente,
  };
}