import { prisma } from "@/lib/prisma";
import { ClienteInput } from "@/lib/validations/cliente.schema";
import { Prisma } from "@prisma/client";

export interface ClienteListadoItem {
  id: number;
  legacyId: number | null;
  nombre: string;
  ci: string | null;
  telefono: string | null;
  direccion: string | null;
  activo: boolean;
  creditosActivos: number;
  totalComprado: number;
  totalPagado: number;
  saldoPendiente: number;
}

export interface ClientesPaginados {
  items: ClienteListadoItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listarClientes({
  query = "",
  soloConDeuda = false,
  page = 1,
  pageSize = 20,
}: {
  query?: string;
  soloConDeuda?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<ClientesPaginados> {
  const safePage = Math.max(1, page);
  const safePageSize = Math.min(100, Math.max(5, pageSize));
  const offset = (safePage - 1) * safePageSize;
  const searchPattern = `%${query.trim()}%`;

  const whereSearch = query.trim()
    ? Prisma.sql`AND (cl.nombre ILIKE ${searchPattern} OR cl.ci ILIKE ${searchPattern} OR cl.telefono ILIKE ${searchPattern})`
    : Prisma.empty;

  const havingDeuda = soloConDeuda
    ? Prisma.sql`HAVING GREATEST(0, COALESCE(SUM(c.precio), 0) - COALESCE(SUM(COALESCE(pagos."pagadoCobranza", 0)), 0)) > 0`
    : Prisma.empty;

  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        id: number;
        legacyId: number | null;
        nombre: string;
        ci: string | null;
        telefono: string | null;
        direccion: string | null;
        activo: boolean;
        creditosActivos: bigint;
        totalComprado: bigint;
        totalPagado: bigint;
        saldoPendiente: bigint;
      }>
    >`
      SELECT
        cl.id,
        cl."legacyId",
        cl.nombre,
        cl.ci,
        cl.telefono,
        cl.direccion,
        cl.activo,
        COUNT(DISTINCT CASE WHEN c.estado = 'ACTIVO' THEN c.id END) AS "creditosActivos",
        COALESCE(SUM(c.precio), 0) AS "totalComprado",
        COALESCE(SUM(COALESCE(pagos."pagadoCobranza", 0)), 0) AS "totalPagado",
        GREATEST(0, COALESCE(SUM(c.precio), 0) - COALESCE(SUM(COALESCE(pagos."pagadoCobranza", 0)), 0)) AS "saldoPendiente"
      FROM "Cliente" cl
      LEFT JOIN "Cobranza" c ON c."clienteId" = cl.id
      LEFT JOIN (
        SELECT "cobranzaId", SUM(monto) AS "pagadoCobranza"
        FROM "Cobro"
        GROUP BY "cobranzaId"
      ) pagos ON pagos."cobranzaId" = c.id
      WHERE cl.activo = true
      ${whereSearch}
      GROUP BY cl.id
      ${havingDeuda}
      ORDER BY "saldoPendiente" DESC, cl.nombre ASC
      LIMIT ${safePageSize} OFFSET ${offset}
    `,
    prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) AS total FROM (
        SELECT cl.id
        FROM "Cliente" cl
        LEFT JOIN "Cobranza" c ON c."clienteId" = cl.id
        LEFT JOIN (
          SELECT "cobranzaId", SUM(monto) AS "pagadoCobranza"
          FROM "Cobro"
          GROUP BY "cobranzaId"
        ) pagos ON pagos."cobranzaId" = c.id
        WHERE cl.activo = true
        ${whereSearch}
        GROUP BY cl.id
        ${havingDeuda}
      ) sub
    `,
  ]);

  const total = Number(countRows[0]?.total ?? 0);

  const items: ClienteListadoItem[] = rows.map((r) => ({
    id: Number(r.id),
    legacyId: r.legacyId ? Number(r.legacyId) : null,
    nombre: r.nombre,
    ci: r.ci,
    telefono: r.telefono,
    direccion: r.direccion,
    activo: r.activo,
    creditosActivos: Number(r.creditosActivos),
    totalComprado: Number(r.totalComprado),
    totalPagado: Number(r.totalPagado),
    saldoPendiente: Number(r.saldoPendiente),
  }));

  return {
    items,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

export async function obtenerClientePorId(id: number) {
  const cliente = await prisma.cliente.findUnique({
    where: { id },
    include: {
      cobranzas: {
        orderBy: [{ estado: "asc" }, { fechaCompra: "desc" }],
        include: {
          modalidadPago: true,
          cobros: {
            orderBy: { fechaCobro: "desc" },
          },
        },
      },
    },
  });

  if (!cliente) return null;

  const cobranzasEnriquecidas = cliente.cobranzas.map((cob) => {
    const totalPagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const saldoPendiente = Math.max(0, cob.precio - totalPagado);
    const valorCuota =
      cob.cantidadPagos > 0 ? Math.round(cob.precio / cob.cantidadPagos) : cob.precio;

    return {
      ...cob,
      totalPagado,
      saldoPendiente,
      valorCuota,
    };
  });

  const resumen = cobranzasEnriquecidas.reduce(
    (acc, c) => {
      acc.totalComprado += c.precio;
      acc.totalPagado += c.totalPagado;
      acc.saldoPendiente += c.saldoPendiente;
      if (c.estado === "ACTIVO" && c.saldoPendiente > 0) acc.creditosActivos++;
      return acc;
    },
    { totalComprado: 0, totalPagado: 0, saldoPendiente: 0, creditosActivos: 0 }
  );

  return {
    ...cliente,
    cobranzas: cobranzasEnriquecidas,
    resumen,
  };
}

export async function crearCliente(data: ClienteInput) {
  return prisma.cliente.create({
    data: {
      nombre: data.nombre,
      ci: data.ci ?? null,
      telefono: data.telefono ?? null,
      direccion: data.direccion ?? null,
      activo: data.activo ?? true,
    },
  });
}

export async function actualizarCliente(id: number, data: ClienteInput) {
  return prisma.cliente.update({
    where: { id },
    data: {
      nombre: data.nombre,
      ci: data.ci ?? null,
      telefono: data.telefono ?? null,
      direccion: data.direccion ?? null,
      activo: data.activo ?? true,
    },
  });
}