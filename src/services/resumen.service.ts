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
  };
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
}

export async function obtenerResumenFinanciero(): Promise<ResumenDashboard> {
  const ahora = new Date();
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

  const [kpisRaw, ultimosCobros, mayoresDeudoresRaw] = await Promise.all([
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
        (SELECT COALESCE(SUM(monto), 0) FROM "Cobro" WHERE "fechaCobro" >= ${inicioHoy}) AS "cobradoHoy",
        (SELECT COUNT(*) FROM "Cobro" WHERE "fechaCobro" >= ${inicioHoy}) AS "cantidadCobrosHoy"
    `,
    prisma.cobro.findMany({
      take: 8,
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
  ]);

  const row = kpisRaw[0];
  const totalVendido = Number(row?.totalVendido ?? 0);
  const totalCobrado = Number(row?.totalCobrado ?? 0);
  const saldoPendiente = Math.max(0, totalVendido - totalCobrado);
  const porcentajeRecuperado =
    totalVendido > 0
      ? Math.min(100, Math.round((totalCobrado / totalVendido) * 100))
      : 0;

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
    },
    ultimosCobros,
    mayoresDeudores,
  };
}