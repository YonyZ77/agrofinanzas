import { prisma } from "@/lib/prisma";
import { hoyIsoParaguay } from "@/lib/formatters";

export interface CobroDetalleReporte {
  id: number;
  monto: number;
  cargoExtra: number;
  fechaCobro: Date;
  observacion: string | null;
  clienteId: number;
  clienteNombre: string;
  clienteCi: string | null;
  concepto: string;
  fechaCompra: Date;
  esDeVentaDelRango: boolean;
}

export interface VentaDetalleReporte {
  id: number;
  clienteId: number;
  clienteNombre: string;
  clienteCi: string | null;
  concepto: string;
  modalidadNombre: string;
  cantidadPagos: number;
  cobrador: string | null;
  fechaCompra: Date;
  costo: number | null;
  precio: number;
  posibleGanancia: number | null;
  pagadoEnRango: number;
  totalPagado: number;
  saldoPendiente: number;
  estado: string;
}

export interface FlujoMensualItem {
  mes: string;
  cantidadCobros: number;
  totalCobrado: number;
  totalVendido: number;
  gananciaNetaMes: number;
}

export interface ProductoRankingItem {
  producto: string;
  cantidadVendida: number;
  ingresosTotales: number;
  costoTotal: number;
  gananciaTotal: number;
  margenPorcentaje: number;
}

export interface ModalidadAnalyticsItem {
  modalidad: string;
  cantidadCreditos: number;
  montoTotal: number;
  porcentajeCartera: number;
}

export interface DiaSemanaAnalyticsItem {
  diaNumero: number;
  diaNombre: string;
  cantidadCobros: number;
  totalCobrado: number;
}

export interface RentabilidadItem {
  id: number;
  clienteId: number;
  clienteNombre: string;
  concepto: string;
  precio: number;
  costo: number;
  ganancia: number;
  margenPorcentaje: number;
  fechaCompra: Date;
}

export interface ReporteFinanciero {
  kpisGlobales: {
    ticketPromedioVenta: number;
    ticketPromedioCobro: number;
    margenGlobalPorcentaje: number;
    gananciaNetaHistorica: number;
    totalVentasHistoricas: number;
    totalCobradoHistorico: number;
    saldoPendienteGlobal: number;
    tasaRecuperacionGlobal: number;
  };
  rango: {
    desde: string;
    hasta: string;
    totalCobradoRango: number;
    totalCargosExtraRango: number;
    cantidadPagosRango: number;
    cobrosDetalle: CobroDetalleReporte[];
    totalCostoRango: number;
    totalVendidoRango: number;
    posiblesGananciasRango: number;
    cantidadVentasSinCostoRango: number;
    cantidadVentasRango: number;
    totalCobradoDeVentasRango: number;
    totalPendienteDeVentasRango: number;
    ventasDetalle: VentaDetalleReporte[];
  };
  comparacionAnterior: {
    desde: string;
    hasta: string;
    dias: number;
    totalCobrado: number;
    cantidadPagos: number;
    totalVendido: number;
    cantidadVentas: number;
    posiblesGanancias: number;
    ticketPromedioVenta: number;
    ticketPromedioCobro: number;
  };
  flujoMensual: FlujoMensualItem[];
  granularidadFlujo: "dia" | "mes" | "anio";
  topProductos: ProductoRankingItem[];
  porModalidad: ModalidadAnalyticsItem[];
  porDiaSemana: DiaSemanaAnalyticsItem[];
  rentabilidad: {
    totalVentasConCosto: number;
    totalCostoInvertido: number;
    gananciaNetaTotal: number;
    operaciones: RentabilidadItem[];
  };
}

const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export async function obtenerReporteFinanciero({
  desde,
  hasta,
}: {
  desde?: string;
  hasta?: string;
}): Promise<ReporteFinanciero> {
  const hoyIso = hoyIsoParaguay();
  const fechaDesdeStr =
    desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? desde : hoyIso;
  const fechaHastaStr =
    hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta) ? hasta : hoyIso;

  const [dY, dM, dD] = fechaDesdeStr.split("-").map(Number);
  const [hY, hM, hD] = fechaHastaStr.split("-").map(Number);
  const dtDesde = new Date(Date.UTC(dY, dM - 1, dD));
  const dtHasta = new Date(Date.UTC(hY, hM - 1, hD));
  const diffDias = Math.max(
    1,
    Math.round((dtHasta.getTime() - dtDesde.getTime()) / 86_400_000) + 1
  );
  const dtAntHasta = new Date(dtDesde.getTime() - 86_400_000);
  const dtAntDesde = new Date(dtAntHasta.getTime() - (diffDias - 1) * 86_400_000);
  const prevDesdeStr = dtAntDesde.toISOString().slice(0, 10);
  const prevHastaStr = dtAntHasta.toISOString().slice(0, 10);

  const [
    kpisGlobalesRaw,
    cobrosRangoRaw,
    ventasRangoRaw,
    cobrosMensualRaw,
    ventasMensualRaw,
    topProductosRaw,
    modalidadesRaw,
    diasSemanaRaw,
    rentabilidadRaw,
    comparacionAnteriorRaw,
  ] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        totalVentas: bigint;
        cantidadVentas: bigint;
        totalCobrado: bigint;
        cantidadCobros: bigint;
        ventasConCosto: bigint;
        costoTotal: bigint;
        gananciaTotal: bigint;
      }>
    >`
      SELECT
        (SELECT COALESCE(SUM(precio), 0) FROM "Cobranza") AS "totalVentas",
        (SELECT COUNT(id) FROM "Cobranza") AS "cantidadVentas",
        (SELECT COALESCE(SUM(monto), 0) FROM "Cobro") AS "totalCobrado",
        (SELECT COUNT(id) FROM "Cobro") AS "cantidadCobros",
        (SELECT COALESCE(SUM(precio), 0) FROM "Cobranza" WHERE costo IS NOT NULL) AS "ventasConCosto",
        (SELECT COALESCE(SUM(costo), 0) FROM "Cobranza" WHERE costo IS NOT NULL) AS "costoTotal",
        (SELECT COALESCE(SUM(precio - costo), 0) FROM "Cobranza" WHERE costo IS NOT NULL) AS "gananciaTotal"
    `,

    prisma.$queryRaw<
      Array<{
        id: number;
        monto: number;
        cargoExtra: number;
        fechaCobro: Date;
        observacion: string | null;
        clienteId: number;
        clienteNombre: string;
        clienteCi: string | null;
        concepto: string;
        fechaCompra: Date;
        esDeVentaDelRango: boolean;
      }>
    >`
      SELECT
        p.id,
        p.monto,
        p."cargoExtra",
        p."fechaCobro",
        p.observacion,
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        cl.ci AS "clienteCi",
        c.concepto,
        c."fechaCompra",
        (
          TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${fechaDesdeStr}
          AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${fechaHastaStr}
        ) AS "esDeVentaDelRango"
      FROM "Cobro" p
      INNER JOIN "Cobranza" c ON c.id = p."cobranzaId"
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      WHERE TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${fechaDesdeStr}
        AND TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${fechaHastaStr}
      ORDER BY p."fechaCobro" DESC, p.id DESC
    `,

    prisma.$queryRaw<
      Array<{
        id: number;
        clienteId: number;
        clienteNombre: string;
        clienteCi: string | null;
        concepto: string;
        modalidadNombre: string;
        cantidadPagos: number;
        cobrador: string | null;
        fechaCompra: Date;
        costo: number | null;
        precio: number;
        estado: string;
        pagadoEnRango: bigint;
        totalPagado: bigint;
      }>
    >`
      SELECT
        c.id,
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        cl.ci AS "clienteCi",
        c.concepto,
        mp.nombre AS "modalidadNombre",
        c."cantidadPagos",
        c.cobrador,
        c."fechaCompra",
        c.costo,
        c.precio,
        c.estado,
        COALESCE((
          SELECT SUM(p.monto)
          FROM "Cobro" p
          WHERE p."cobranzaId" = c.id
            AND TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${fechaDesdeStr}
            AND TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${fechaHastaStr}
        ), 0) AS "pagadoEnRango",
        COALESCE((
          SELECT SUM(p.monto)
          FROM "Cobro" p
          WHERE p."cobranzaId" = c.id
        ), 0) AS "totalPagado"
      FROM "Cobranza" c
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      INNER JOIN "ModalidadPago" mp ON mp.id = c."modalidadPagoId"
      WHERE TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${fechaDesdeStr}
        AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${fechaHastaStr}
      ORDER BY c."fechaCompra" DESC, c.id DESC
    `,

    prisma.$queryRaw<
      Array<{
        mes: string;
        cantidadCobros: bigint;
        totalCobrado: bigint;
      }>
    >`
      SELECT
        TO_CHAR(DATE_TRUNC('month', "fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion'), 'YYYY-MM') AS mes,
        COUNT(id) AS "cantidadCobros",
        COALESCE(SUM(monto), 0) AS "totalCobrado"
      FROM "Cobro"
      GROUP BY DATE_TRUNC('month', "fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion')
      ORDER BY DATE_TRUNC('month', "fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion') DESC
      LIMIT 12
    `,

    prisma.$queryRaw<
      Array<{
        mes: string;
        totalVendido: bigint;
        gananciaNetaMes: bigint;
      }>
    >`
      SELECT
        TO_CHAR(DATE_TRUNC('month', "fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion'), 'YYYY-MM') AS mes,
        COALESCE(SUM(precio), 0) AS "totalVendido",
        COALESCE(SUM(CASE WHEN costo IS NOT NULL THEN (precio - costo) ELSE 0 END), 0) AS "gananciaNetaMes"
      FROM "Cobranza"
      GROUP BY DATE_TRUNC('month', "fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion')
      ORDER BY DATE_TRUNC('month', "fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion') DESC
      LIMIT 12
    `,

    prisma.$queryRaw<
      Array<{
        producto: string;
        cantidadVendida: bigint;
        ingresosTotales: bigint;
        costoTotal: bigint;
        gananciaTotal: bigint;
      }>
    >`
      SELECT
        TRIM(concepto) AS producto,
        COUNT(id) AS "cantidadVendida",
        COALESCE(SUM(precio), 0) AS "ingresosTotales",
        COALESCE(SUM(COALESCE(costo, 0)), 0) AS "costoTotal",
        COALESCE(SUM(CASE WHEN costo IS NOT NULL THEN (precio - costo) ELSE 0 END), 0) AS "gananciaTotal"
      FROM "Cobranza"
      GROUP BY TRIM(concepto)
      ORDER BY "ingresosTotales" DESC
      LIMIT 10
    `,

    prisma.$queryRaw<
      Array<{
        modalidad: string;
        cantidadCreditos: bigint;
        montoTotal: bigint;
      }>
    >`
      SELECT
        mp.nombre AS modalidad,
        COUNT(c.id) AS "cantidadCreditos",
        COALESCE(SUM(c.precio), 0) AS "montoTotal"
      FROM "Cobranza" c
      INNER JOIN "ModalidadPago" mp ON mp.id = c."modalidadPagoId"
      GROUP BY mp.nombre
      ORDER BY "montoTotal" DESC
    `,

    prisma.$queryRaw<
      Array<{
        diaNumero: number;
        cantidadCobros: bigint;
        totalCobrado: bigint;
      }>
    >`
      SELECT
        EXTRACT(DOW FROM ("fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion'))::int AS "diaNumero",
        COUNT(id) AS "cantidadCobros",
        COALESCE(SUM(monto), 0) AS "totalCobrado"
      FROM "Cobro"
      GROUP BY EXTRACT(DOW FROM ("fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion'))
      ORDER BY "diaNumero" ASC
    `,

    prisma.$queryRaw<
      Array<{
        id: number;
        clienteId: number;
        clienteNombre: string;
        concepto: string;
        precio: number;
        costo: number;
        ganancia: number;
        fechaCompra: Date;
      }>
    >`
      SELECT
        c.id,
        cl.id AS "clienteId",
        cl.nombre AS "clienteNombre",
        c.concepto,
        c.precio,
        c.costo,
        (c.precio - c.costo) AS ganancia,
        c."fechaCompra"
      FROM "Cobranza" c
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      WHERE c.costo IS NOT NULL
      ORDER BY c."fechaCompra" DESC, c.id DESC
    `,

    prisma.$queryRaw<
      Array<{
        totalCobrado: bigint;
        cantidadPagos: bigint;
        totalVendido: bigint;
        cantidadVentas: bigint;
        posiblesGanancias: bigint;
      }>
    >`
      SELECT
        (SELECT COALESCE(SUM(p.monto), 0) FROM "Cobro" p
          WHERE TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${prevDesdeStr}
            AND TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${prevHastaStr}) AS "totalCobrado",
        (SELECT COUNT(p.id) FROM "Cobro" p
          WHERE TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${prevDesdeStr}
            AND TO_CHAR(p."fechaCobro" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${prevHastaStr}) AS "cantidadPagos",
        (SELECT COALESCE(SUM(c.precio), 0) FROM "Cobranza" c
          WHERE TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${prevDesdeStr}
            AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${prevHastaStr}) AS "totalVendido",
        (SELECT COUNT(c.id) FROM "Cobranza" c
          WHERE TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${prevDesdeStr}
            AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${prevHastaStr}) AS "cantidadVentas",
        (SELECT COALESCE(SUM(c.precio - c.costo), 0) FROM "Cobranza" c
          WHERE c.costo IS NOT NULL
            AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') >= ${prevDesdeStr}
            AND TO_CHAR(c."fechaCompra" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion', 'YYYY-MM-DD') <= ${prevHastaStr}) AS "posiblesGanancias"
    `,
  ]);

  const comp = comparacionAnteriorRaw[0];
  const prevTotalCobrado = Number(comp?.totalCobrado ?? 0);
  const prevCantidadPagos = Number(comp?.cantidadPagos ?? 0);
  const prevTotalVendido = Number(comp?.totalVendido ?? 0);
  const prevCantidadVentas = Number(comp?.cantidadVentas ?? 0);
  const prevPosiblesGanancias = Number(comp?.posiblesGanancias ?? 0);

  const g = kpisGlobalesRaw[0];
  const totalVentasHistoricas = Number(g?.totalVentas ?? 0);
  const cantidadVentas = Number(g?.cantidadVentas ?? 0);
  const totalCobradoHistorico = Number(g?.totalCobrado ?? 0);
  const cantidadCobros = Number(g?.cantidadCobros ?? 0);
  const ventasConCosto = Number(g?.ventasConCosto ?? 0);
  const gananciaNetaHistorica = Number(g?.gananciaTotal ?? 0);

  const ticketPromedioVenta =
    cantidadVentas > 0 ? Math.round(totalVentasHistoricas / cantidadVentas) : 0;
  const ticketPromedioCobro =
    cantidadCobros > 0 ? Math.round(totalCobradoHistorico / cantidadCobros) : 0;
  const margenGlobalPorcentaje =
    ventasConCosto > 0 ? Math.round((gananciaNetaHistorica / ventasConCosto) * 100) : 0;
  const saldoPendienteGlobal = Math.max(0, totalVentasHistoricas - totalCobradoHistorico);
  const tasaRecuperacionGlobal =
    totalVentasHistoricas > 0
      ? Math.min(100, Math.round((totalCobradoHistorico / totalVentasHistoricas) * 100))
      : 0;

  const cobrosDetalle: CobroDetalleReporte[] = cobrosRangoRaw.map((r) => ({
    id: Number(r.id),
    monto: Number(r.monto),
    cargoExtra: Number(r.cargoExtra),
    fechaCobro: r.fechaCobro,
    observacion: r.observacion,
    clienteId: Number(r.clienteId),
    clienteNombre: r.clienteNombre,
    clienteCi: r.clienteCi,
    concepto: r.concepto,
    fechaCompra: r.fechaCompra,
    esDeVentaDelRango: Boolean(r.esDeVentaDelRango),
  }));

  const ventasDetalle: VentaDetalleReporte[] = ventasRangoRaw.map((v) => {
    const precio = Number(v.precio);
    const costo = v.costo !== null && v.costo !== undefined ? Number(v.costo) : null;
    const posibleGanancia = costo !== null ? precio - costo : null;
    const totalPagado = Number(v.totalPagado);
    const pagadoEnRango = Number(v.pagadoEnRango);
    return {
      id: Number(v.id),
      clienteId: Number(v.clienteId),
      clienteNombre: v.clienteNombre,
      clienteCi: v.clienteCi,
      concepto: v.concepto,
      modalidadNombre: v.modalidadNombre,
      cantidadPagos: Number(v.cantidadPagos ?? 1),
      cobrador: v.cobrador ?? null,
      fechaCompra: v.fechaCompra,
      costo,
      precio,
      posibleGanancia,
      pagadoEnRango,
      totalPagado,
      saldoPendiente: Math.max(0, precio - totalPagado),
      estado: v.estado,
    };
  });

  const totalCobradoRango = cobrosDetalle.reduce((acc, item) => acc + item.monto, 0);
  const totalCargosExtraRango = cobrosDetalle.reduce(
    (acc, item) => acc + item.cargoExtra,
    0
  );
  const totalCostoRango = ventasDetalle.reduce(
    (acc, item) => acc + (item.costo ?? 0),
    0
  );
  const totalVendidoRango = ventasDetalle.reduce((acc, item) => acc + item.precio, 0);
  const posiblesGananciasRango = ventasDetalle.reduce(
    (acc, item) => acc + (item.posibleGanancia ?? 0),
    0
  );
  const cantidadVentasSinCostoRango = ventasDetalle.filter(
    (item) => item.costo === null
  ).length;
  const totalCobradoDeVentasRango = ventasDetalle.reduce(
    (acc, item) => acc + item.pagadoEnRango,
    0
  );
  const totalPendienteDeVentasRango = ventasDetalle.reduce(
    (acc, item) => acc + item.saldoPendiente,
    0
  );

  const fmtPy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const toIsoPy = (d: Date | string) => fmtPy.format(new Date(d));
  const mesesCortos = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];

  const granularidadFlujo: "dia" | "mes" | "anio" =
    diffDias <= 45 ? "dia" : diffDias <= 400 ? "mes" : "anio";
  let flujoMensual: FlujoMensualItem[] = [];

  if (granularidadFlujo === "dia") {
    const cobrosPorDia = new Map<string, { cant: number; monto: number }>();
    for (const c of cobrosDetalle) {
      const key = toIsoPy(c.fechaCobro);
      const prev = cobrosPorDia.get(key) ?? { cant: 0, monto: 0 };
      cobrosPorDia.set(key, { cant: prev.cant + 1, monto: prev.monto + c.monto });
    }
    const ventasPorDia = new Map<string, { vendido: number; ganancia: number }>();
    for (const v of ventasDetalle) {
      const key = toIsoPy(v.fechaCompra);
      const prev = ventasPorDia.get(key) ?? { vendido: 0, ganancia: 0 };
      ventasPorDia.set(key, {
        vendido: prev.vendido + v.precio,
        ganancia: prev.ganancia + (v.posibleGanancia ?? 0),
      });
    }

    const cursor = new Date(dtDesde.getTime());
    while (cursor.getTime() <= dtHasta.getTime()) {
      const iso = cursor.toISOString().slice(0, 10);
      const [, mm, dd] = iso.split("-");
      const c = cobrosPorDia.get(iso);
      const v = ventasPorDia.get(iso);
      flujoMensual.push({
        mes: `${Number(dd)}/${Number(mm)}`,
        cantidadCobros: c?.cant ?? 0,
        totalCobrado: c?.monto ?? 0,
        totalVendido: v?.vendido ?? 0,
        gananciaNetaMes: v?.ganancia ?? 0,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  } else if (granularidadFlujo === "mes") {
    const cobrosPorMes = new Map<string, { cant: number; monto: number }>();
    for (const c of cobrosDetalle) {
      const key = toIsoPy(c.fechaCobro).slice(0, 7);
      const prev = cobrosPorMes.get(key) ?? { cant: 0, monto: 0 };
      cobrosPorMes.set(key, { cant: prev.cant + 1, monto: prev.monto + c.monto });
    }
    const ventasPorMes = new Map<string, { vendido: number; ganancia: number }>();
    for (const v of ventasDetalle) {
      const key = toIsoPy(v.fechaCompra).slice(0, 7);
      const prev = ventasPorMes.get(key) ?? { vendido: 0, ganancia: 0 };
      ventasPorMes.set(key, {
        vendido: prev.vendido + v.precio,
        ganancia: prev.ganancia + (v.posibleGanancia ?? 0),
      });
    }

    const startCursor = new Date(Date.UTC(dY, dM - 1, 1));
    const endKey = fechaHastaStr.slice(0, 7);
    while (startCursor.toISOString().slice(0, 7) <= endKey) {
      const key = startCursor.toISOString().slice(0, 7);
      const [yy, mm] = key.split("-");
      const c = cobrosPorMes.get(key);
      const v = ventasPorMes.get(key);
      flujoMensual.push({
        mes: `${mesesCortos[Number(mm) - 1] ?? mm} ${yy.slice(2)}`,
        cantidadCobros: c?.cant ?? 0,
        totalCobrado: c?.monto ?? 0,
        totalVendido: v?.vendido ?? 0,
        gananciaNetaMes: v?.ganancia ?? 0,
      });
      startCursor.setUTCMonth(startCursor.getUTCMonth() + 1);
    }
  } else {
    const cobrosPorAnio = new Map<string, { cant: number; monto: number }>();
    for (const c of cobrosDetalle) {
      const key = toIsoPy(c.fechaCobro).slice(0, 4);
      const prev = cobrosPorAnio.get(key) ?? { cant: 0, monto: 0 };
      cobrosPorAnio.set(key, { cant: prev.cant + 1, monto: prev.monto + c.monto });
    }
    const ventasPorAnio = new Map<string, { vendido: number; ganancia: number }>();
    for (const v of ventasDetalle) {
      const key = toIsoPy(v.fechaCompra).slice(0, 4);
      const prev = ventasPorAnio.get(key) ?? { vendido: 0, ganancia: 0 };
      ventasPorAnio.set(key, {
        vendido: prev.vendido + v.precio,
        ganancia: prev.ganancia + (v.posibleGanancia ?? 0),
      });
    }

    for (let y = dY; y <= hY; y++) {
      const key = String(y);
      const c = cobrosPorAnio.get(key);
      const v = ventasPorAnio.get(key);
      flujoMensual.push({
        mes: key,
        cantidadCobros: c?.cant ?? 0,
        totalCobrado: c?.monto ?? 0,
        totalVendido: v?.vendido ?? 0,
        gananciaNetaMes: v?.ganancia ?? 0,
      });
    }
  }

  // Respaldo de meses globales si el rango actual no tuvo ningún bucket
  if (flujoMensual.length === 0) {
    const mesesSet = new Set<string>([
      ...cobrosMensualRaw.map((c) => c.mes),
      ...ventasMensualRaw.map((v) => v.mes),
    ]);
    const cobrosMap = new Map(cobrosMensualRaw.map((c) => [c.mes, c]));
    const ventasMap = new Map(ventasMensualRaw.map((v) => [v.mes, v]));
    flujoMensual = Array.from(mesesSet)
      .sort()
      .slice(-12)
      .map((mes) => {
        const c = cobrosMap.get(mes);
        const v = ventasMap.get(mes);
        return {
          mes,
          cantidadCobros: Number(c?.cantidadCobros ?? 0),
          totalCobrado: Number(c?.totalCobrado ?? 0),
          totalVendido: Number(v?.totalVendido ?? 0),
          gananciaNetaMes: Number(v?.gananciaNetaMes ?? 0),
        };
      });
  }

  const topProductos: ProductoRankingItem[] = topProductosRaw.map((p) => {
    const ingresos = Number(p.ingresosTotales);
    const costo = Number(p.costoTotal);
    const ganancia = Number(p.gananciaTotal);
    return {
      producto: p.producto,
      cantidadVendida: Number(p.cantidadVendida),
      ingresosTotales: ingresos,
      costoTotal: costo,
      gananciaTotal: ganancia,
      margenPorcentaje: ingresos > 0 ? Math.round((ganancia / ingresos) * 100) : 0,
    };
  });

  const totalModalidadesMonto = modalidadesRaw.reduce(
    (acc, m) => acc + Number(m.montoTotal),
    0
  );
  const porModalidad: ModalidadAnalyticsItem[] = modalidadesRaw.map((m) => {
    const monto = Number(m.montoTotal);
    return {
      modalidad: m.modalidad,
      cantidadCreditos: Number(m.cantidadCreditos),
      montoTotal: monto,
      porcentajeCartera:
        totalModalidadesMonto > 0 ? Math.round((monto / totalModalidadesMonto) * 100) : 0,
    };
  });

  const diasMap = new Map(diasSemanaRaw.map((d) => [Number(d.diaNumero), d]));
  const ordenDias = [1, 2, 3, 4, 5, 6, 0];
  const porDiaSemana: DiaSemanaAnalyticsItem[] = ordenDias.map((num) => {
    const row = diasMap.get(num);
    return {
      diaNumero: num,
      diaNombre: DIAS_SEMANA[num],
      cantidadCobros: Number(row?.cantidadCobros ?? 0),
      totalCobrado: Number(row?.totalCobrado ?? 0),
    };
  });

  const operaciones: RentabilidadItem[] = rentabilidadRaw.map((op) => {
    const precio = Number(op.precio);
    const costo = Number(op.costo);
    const ganancia = Number(op.ganancia);
    return {
      id: Number(op.id),
      clienteId: Number(op.clienteId),
      clienteNombre: op.clienteNombre,
      concepto: op.concepto,
      precio,
      costo,
      ganancia,
      margenPorcentaje: precio > 0 ? Math.round((ganancia / precio) * 100) : 0,
      fechaCompra: op.fechaCompra,
    };
  });

  const resumenRentabilidad = operaciones.reduce(
    (acc, item) => {
      acc.totalVentasConCosto += item.precio;
      acc.totalCostoInvertido += item.costo;
      acc.gananciaNetaTotal += item.ganancia;
      return acc;
    },
    { totalVentasConCosto: 0, totalCostoInvertido: 0, gananciaNetaTotal: 0 }
  );

  return {
    kpisGlobales: {
      ticketPromedioVenta,
      ticketPromedioCobro,
      margenGlobalPorcentaje,
      gananciaNetaHistorica,
      totalVentasHistoricas,
      totalCobradoHistorico,
      saldoPendienteGlobal,
      tasaRecuperacionGlobal,
    },
    rango: {
      desde: fechaDesdeStr,
      hasta: fechaHastaStr,
      totalCobradoRango,
      totalCargosExtraRango,
      cantidadPagosRango: cobrosDetalle.length,
      cobrosDetalle,
      totalCostoRango,
      totalVendidoRango,
      posiblesGananciasRango,
      cantidadVentasSinCostoRango,
      cantidadVentasRango: ventasDetalle.length,
      totalCobradoDeVentasRango,
      totalPendienteDeVentasRango,
      ventasDetalle,
    },
    comparacionAnterior: {
      desde: prevDesdeStr,
      hasta: prevHastaStr,
      dias: diffDias,
      totalCobrado: prevTotalCobrado,
      cantidadPagos: prevCantidadPagos,
      totalVendido: prevTotalVendido,
      cantidadVentas: prevCantidadVentas,
      posiblesGanancias: prevPosiblesGanancias,
      ticketPromedioVenta:
        prevCantidadVentas > 0
          ? Math.round(prevTotalVendido / prevCantidadVentas)
          : 0,
      ticketPromedioCobro:
        prevCantidadPagos > 0
          ? Math.round(prevTotalCobrado / prevCantidadPagos)
          : 0,
    },
    flujoMensual,
    granularidadFlujo,
    topProductos,
    porModalidad,
    porDiaSemana,
    rentabilidad: {
      ...resumenRentabilidad,
      operaciones,
    },
  };
}