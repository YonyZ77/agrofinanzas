import { prisma } from "@/lib/prisma";

export interface ClienteAlertaInforconf {
  clienteId: number;
  clienteNombre: string;
  ci: string | null;
  telefono: string | null;
  enInforconf: boolean;
  creditosActivos: number;
  saldoPendiente: number;
  ultimoPagoFecha: Date | null;
  fechaReferencia: Date;
  diasSinPago: number;
}

export interface ResumenInforconf {
  posiblesInforconf: number;
  yaMarcados: number;
  saldoTotalEnRiesgo: number;
  clientes: ClienteAlertaInforconf[];
}

export async function obtenerAlertasInforconf(
  diasMinimos = 90
): Promise<ResumenInforconf> {
  const rows = await prisma.$queryRaw<
    Array<{
      clienteId: number;
      clienteNombre: string;
      ci: string | null;
      telefono: string | null;
      enInforconf: boolean;
      creditosActivos: bigint;
      saldoPendiente: bigint;
      ultimoPagoFecha: Date | null;
      fechaReferencia: Date;
      diasSinPago: number;
    }>
  >`
    WITH cobranzas_saldo AS (
      SELECT
        c.id,
        c."clienteId",
        c.precio,
        c."fechaInicio",
        c."fechaCompra",
        COALESCE(SUM(p.monto), 0) AS pagado,
        MAX(p."fechaCobro") AS ultimo_pago
      FROM "Cobranza" c
      LEFT JOIN "Cobro" p ON p."cobranzaId" = c.id
      WHERE c.estado = 'ACTIVO'
      GROUP BY c.id
      HAVING (c.precio - COALESCE(SUM(p.monto), 0)) > 0
    ),
    resumen_cliente AS (
      SELECT
        cs."clienteId",
        COUNT(cs.id) AS "creditosActivos",
        SUM(cs.precio - cs.pagado) AS "saldoPendiente",
        MAX(cs.ultimo_pago) AS "ultimoPagoFecha",
        COALESCE(MAX(cs.ultimo_pago), MIN(COALESCE(cs."fechaInicio", cs."fechaCompra"))) AS "fechaReferencia"
      FROM cobranzas_saldo cs
      GROUP BY cs."clienteId"
    )
    SELECT
      cl.id AS "clienteId",
      cl.nombre AS "clienteNombre",
      cl.ci,
      cl.telefono,
      cl."enInforconf",
      COALESCE(rc."creditosActivos", 0) AS "creditosActivos",
      COALESCE(rc."saldoPendiente", 0) AS "saldoPendiente",
      rc."ultimoPagoFecha",
      COALESCE(rc."fechaReferencia", cl."creadoEn") AS "fechaReferencia",
      GREATEST(
        0,
        (
          (NOW() AT TIME ZONE 'America/Asuncion')::date
          - (COALESCE(rc."fechaReferencia", cl."creadoEn") AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion')::date
        )
      )::int AS "diasSinPago"
    FROM "Cliente" cl
    LEFT JOIN resumen_cliente rc ON rc."clienteId" = cl.id
    WHERE cl.activo = true
      AND (
        cl."enInforconf" = true
        OR (
          rc."saldoPendiente" > 0
          AND (
            (NOW() AT TIME ZONE 'America/Asuncion')::date
            - (rc."fechaReferencia" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Asuncion')::date
          ) >= ${diasMinimos}
        )
      )
    ORDER BY cl."enInforconf" ASC, "diasSinPago" DESC, "saldoPendiente" DESC
  `;

  const clientes: ClienteAlertaInforconf[] = rows.map((r) => ({
    clienteId: Number(r.clienteId),
    clienteNombre: r.clienteNombre,
    ci: r.ci,
    telefono: r.telefono,
    enInforconf: Boolean(r.enInforconf),
    creditosActivos: Number(r.creditosActivos),
    saldoPendiente: Number(r.saldoPendiente),
    ultimoPagoFecha: r.ultimoPagoFecha,
    fechaReferencia: r.fechaReferencia,
    diasSinPago: Number(r.diasSinPago),
  }));

  const posiblesInforconf = clientes.filter((c) => !c.enInforconf).length;
  const yaMarcados = clientes.filter((c) => c.enInforconf).length;
  const saldoTotalEnRiesgo = clientes.reduce(
    (acc, c) => acc + c.saldoPendiente,
    0
  );

  return {
    posiblesInforconf,
    yaMarcados,
    saldoTotalEnRiesgo,
    clientes,
  };
}