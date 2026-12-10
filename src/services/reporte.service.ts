import { prisma } from "@/lib/prisma";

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
  };
  flujoMensual: FlujoMensualItem[];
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

function obtenerFechaHoyParaguayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function obtenerReporteFinanciero({
  desde,
  hasta,
}: {
  desde?: string;
  hasta?: string;
}): Promise<ReporteFinanciero> {
  const hoyIso = obtenerFechaHoyParaguayIso();
  const fechaDesdeStr =
    desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? desde : hoyIso;
  const fechaHastaStr =
    hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta) ? hasta : hoyIso;

  // Rango exacto en hora Paraguay (UTC-3)
  const inicioRango = new Date(`${fechaDesdeStr}T00:00:00.000-03:00`);
  const finRango = new Date(`${fechaHastaStr}T23:59:59.999-03:00`);

  const [
    kpisGlobalesRaw,
    cobrosRangoRaw,
    cobrosMensualRaw,
    ventasMensualRaw,
    topProductosRaw,
    modalidadesRaw,
    diasSemanaRaw,
    rentabilidadRaw,
  ] = await Promise.all([
    // 1. KPIs Analiticos Globales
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

    // 2. Detalle de Cobros en el Rango (Cierre de Caja)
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
        c.concepto
      FROM "Cobro" p
      INNER JOIN "Cobranza" c ON c.id = p."cobranzaId"
      INNER JOIN "Cliente" cl ON cl.id = c."clienteId"
      WHERE p."fechaCobro" >= ${inicioRango} AND p."fechaCobro" <= ${finRango}
      ORDER BY p."fechaCobro" DESC, p.id DESC
      LIMIT 300
    `,

    // 3. Cobros por Mes en hora Paraguay (ultimos 12 meses)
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

    // 4. Ventas y Ganancia por Mes en hora Paraguay (ultimos 12 meses)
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

    // 5. Top 10 Productos mas vendidos y rentables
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

    // 6. Distribucion por Modalidad de Pago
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

    // 7. Rendimiento de Cobranza por Dia de la Semana en Paraguay (0 = Domingo ... 6 = Sabado)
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

    // 8. Ultimas 50 operaciones con costo cargado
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
      LIMIT 50
    `,
  ]);

  // Procesar KPIs Globales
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

  // Procesar Cierre de Caja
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
  }));

  const totalCobradoRango = cobrosDetalle.reduce((acc, item) => acc + item.monto, 0);
  const totalCargosExtraRango = cobrosDetalle.reduce(
    (acc, item) => acc + item.cargoExtra,
    0
  );

  // Combinar Flujo Mensual (Cobros vs Ventas vs Ganancia)
  const mesesSet = new Set<string>([
    ...cobrosMensualRaw.map((c) => c.mes),
    ...ventasMensualRaw.map((v) => v.mes),
  ]);
  const cobrosMap = new Map(cobrosMensualRaw.map((c) => [c.mes, c]));
  const ventasMap = new Map(ventasMensualRaw.map((v) => [v.mes, v]));

  const flujoMensual: FlujoMensualItem[] = Array.from(mesesSet)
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

  // Top Productos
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

  // Modalidades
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

  // Dias de la semana (ordenado de Lunes a Domingo)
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

  // Detalle Rentabilidad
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
    },
    flujoMensual,
    topProductos,
    porModalidad,
    porDiaSemana,
    rentabilidad: {
      ...resumenRentabilidad,
      operaciones,
    },
  };
}