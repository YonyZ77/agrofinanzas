import { prisma } from "@/lib/prisma";
import {
  CrearCobranzaInput,
  RegistrarCobroInput,
} from "@/lib/validations/cobranza.schema";
import { Prisma } from "@prisma/client";

export interface CobranzaListadoItem {
  id: number;
  clienteId: number;
  clienteNombre: string;
  clienteCi: string | null;
  clienteTelefono: string | null;
  modalidadNombre: string;
  concepto: string;
  precio: number;
  costo: number | null;
  cantidadPagos: number;
  valorCuota: number;
  totalPagado: number;
  saldoPendiente: number;
  cuotasPagadas: number;
  estado: string;
  fechaCompra: Date;
}

function parsearFechaParaguay(fechaInput?: string | Date | null): Date {
  if (!fechaInput) {
    return new Date();
  }
  if (fechaInput instanceof Date) {
    return fechaInput;
  }
  const soloFecha = fechaInput.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(soloFecha)) {
    // Mediodía en Paraguay (15:00 UTC): evita saltos de día tanto en UTC como en UTC-3
    return new Date(`${soloFecha}T12:00:00-03:00`);
  }
  const parsed = new Date(fechaInput);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export async function listarCobranzas({
  query = "",
  estado = "ACTIVO",
  page = 1,
  pageSize = 20,
}: {
  query?: string;
  estado?: string;
  page?: number;
  pageSize?: number;
}) {
  const safePage = Math.max(1, page);
  const safePageSize = Math.min(100, Math.max(5, pageSize));
  const offset = (safePage - 1) * safePageSize;
  const searchPattern = `%${query.trim()}%`;

  const whereSearch = query.trim()
    ? Prisma.sql`AND (cl.nombre ILIKE ${searchPattern} OR cl.ci ILIKE ${searchPattern} OR c.concepto ILIKE ${searchPattern})`
    : Prisma.empty;

  const whereEstado =
    estado === "ACTIVO" || estado === "PAGADO"
      ? Prisma.sql`AND c.estado = ${estado}`
      : Prisma.empty;

  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        id: number;
        clienteId: number;
        clienteNombre: string;
        clienteCi: string | null;
        clienteTelefono: string | null;
        modalidadNombre: string;
        concepto: string;
        precio: number;
        costo: number | null;
        cantidadPagos: number;
        totalPagado: bigint;
        cuotasPagadas: bigint;
        estado: string;
        fechaCompra: Date;
      }>
    >`
      SELECT
        c.id,
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        cl.ci AS "clienteCi",
        cl.telefono AS "clienteTelefono",
        m.nombre AS "modalidadNombre",
        c.concepto,
        c.precio,
        c.costo,
        c."cantidadPagos",
        COALESCE(SUM(p.monto), 0) AS "totalPagado",
        COUNT(p.id) AS "cuotasPagadas",
        c.estado,
        c."fechaCompra"
      FROM "Cobranza" c
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      INNER JOIN "ModalidadPago" m ON m.id = c."modalidadPagoId"
      LEFT JOIN "Cobro" p ON p."cobranzaId" = c.id
      WHERE 1 = 1
      ${whereEstado}
      ${whereSearch}
      GROUP BY c.id, cl.id, cl.nombre, cl.ci, cl.telefono, m.nombre
      ORDER BY c."fechaCompra" DESC, c.id DESC
      LIMIT ${safePageSize} OFFSET ${offset}
    `,
    prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) AS total
      FROM "Cobranza" c
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      WHERE 1 = 1
      ${whereEstado}
      ${whereSearch}
    `,
  ]);

  const total = Number(countRows[0]?.total ?? 0);

  const items: CobranzaListadoItem[] = rows.map((r) => {
    const precio = Number(r.precio);
    const totalPagado = Number(r.totalPagado);
    const cantidadPagos = Number(r.cantidadPagos);
    return {
      id: Number(r.id),
      clienteId: Number(r.clienteId),
      clienteNombre: r.clienteNombre,
      clienteCi: r.clienteCi,
      clienteTelefono: r.clienteTelefono,
      modalidadNombre: r.modalidadNombre,
      concepto: r.concepto,
      precio,
      costo: r.costo !== null ? Number(r.costo) : null,
      cantidadPagos,
      valorCuota: cantidadPagos > 0 ? Math.round(precio / cantidadPagos) : precio,
      totalPagado,
      saldoPendiente: Math.max(0, precio - totalPagado),
      cuotasPagadas: Number(r.cuotasPagadas),
      estado: r.estado,
      fechaCompra: r.fechaCompra,
    };
  });

  return {
    items,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

export async function obtenerCatalogosCobranza() {
  const [modalidades, clientes] = await Promise.all([
    prisma.modalidadPago.findMany({ orderBy: { id: "asc" } }),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, ci: true, telefono: true },
    }),
  ]);

  return { modalidades, clientes };
}

export async function crearCobranza(data: CrearCobranzaInput) {
  const fechaCompra = parsearFechaParaguay(data.fechaCompra);
  const fechaInicio = data.fechaInicio
    ? parsearFechaParaguay(data.fechaInicio)
    : fechaCompra;
  const entrega = data.entregaInicial ?? 0;
  const estadoInicial = entrega >= data.precio ? "PAGADO" : "ACTIVO";

  return prisma.$transaction(async (tx) => {
    const cobranza = await tx.cobranza.create({
      data: {
        clienteId: data.clienteId,
        modalidadPagoId: data.modalidadPagoId,
        concepto: data.concepto,
        precio: data.precio,
        costo: data.costo ?? null,
        cantidadPagos: data.cantidadPagos,
        fechaCompra,
        fechaInicio,
        observacion: data.observacion ?? null,
        estado: estadoInicial,
      },
    });

    if (entrega > 0) {
      await tx.cobro.create({
        data: {
          cobranzaId: cobranza.id,
          monto: entrega,
          cargoExtra: 0,
          fechaCobro: fechaCompra,
          observacion: "Entrega inicial",
        },
      });
    }

    return cobranza;
  });
}

export async function registrarCobro(
  cobranzaId: number,
  data: RegistrarCobroInput
) {
  const fechaCobro = parsearFechaParaguay(data.fechaCobro);

  return prisma.$transaction(async (tx) => {
    const cobranza = await tx.cobranza.findUnique({
      where: { id: cobranzaId },
      include: { cobros: { select: { monto: true } } },
    });

    if (!cobranza) {
      throw new Error("COBRANZA_NO_ENCONTRADA");
    }

    const pagadoPrevio = cobranza.cobros.reduce((acc, c) => acc + c.monto, 0);
    const nuevoTotalPagado = pagadoPrevio + data.monto;
    const nuevoEstado = nuevoTotalPagado >= cobranza.precio ? "PAGADO" : "ACTIVO";

    const cobro = await tx.cobro.create({
      data: {
        cobranzaId,
        monto: data.monto,
        cargoExtra: data.cargoExtra ?? 0,
        fechaCobro,
        observacion: data.observacion ?? null,
      },
    });

    await tx.cobranza.update({
      where: { id: cobranzaId },
      data: { estado: nuevoEstado },
    });

    return {
      cobro,
      estado: nuevoEstado,
      saldoRestante: Math.max(0, cobranza.precio - nuevoTotalPagado),
    };
  });
}