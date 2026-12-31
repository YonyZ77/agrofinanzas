export const ZONA_HORARIA_PY = "America/Asuncion";

export function obtenerFechaParaguayPartes(fecha: Date = new Date()): {
  year: number;
  month: number; // 0-11
  day: number;
} {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_PY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(fecha);

  const get = (type: string) =>
    Number(partes.find((p) => p.type === type)?.value ?? 0);

  return {
    year: get("year"),
    month: get("month") - 1,
    day: get("day"),
  };
}

export function formatearIsoDesdePartes(
  year: number,
  month: number,
  day: number
): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Calcula la fecha de vencimiento de una cuota (índice 0-based: 0 = primera cuota en fechaInicio).
 * Devuelve la fecha fijada a las 15:00 UTC (12:00 hora Paraguay, UTC-3) para evitar saltos de día.
 */
export function sumarCicloParaguay(
  fechaInicio: Date,
  indiceCuota0Based: number,
  diasCiclo: number,
  nombreModalidad?: string | null
): Date {
  const { year: y, month: m, day: d } = obtenerFechaParaguayPartes(fechaInicio);
  const base = new Date(Date.UTC(y, m, d, 15, 0, 0));
  const esMensual =
    diasCiclo === 30 || (nombreModalidad || "").toLowerCase().includes("mensual");

  if (esMensual) {
    const targetMonth = m + indiceCuota0Based;
    const targetYear = y + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const ultimoDiaMes = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    base.setUTCFullYear(targetYear, normalizedMonth, Math.min(d, ultimoDiaMes));
  } else {
    base.setUTCDate(
      base.getUTCDate() + indiceCuota0Based * Math.max(1, diasCiclo)
    );
  }

  return base;
}

export interface ProximaCuotaCalculada {
  totalCuotas: number;
  valorCuotaBase: number;
  cuotasCubiertas: number;
  indiceProximaCuota: number; // 0-based
  cuotaNumero: number; // 1-based
  montoCuota: number;
  saldoPendiente: number;
  fechaVencimiento: Date;
  diasDiferencia: number; // < 0 atrasado, 0 hoy, > 0 futuro
}

/**
 * Calcula la próxima cuota pendiente de una cobranza activa usando hora Paraguay.
 * Fuente única de verdad para Dashboard (`resumen.service`) y Agenda (`calendario.service`).
 */
export function calcularProximaCuotaParaguay(params: {
  precio: number;
  totalPagado: number;
  cantidadPagos: number;
  fechaInicio?: Date | null;
  fechaCompra: Date;
  diasCiclo?: number | null;
  nombreModalidad?: string | null;
  hoyUtcMediodia: number;
}): ProximaCuotaCalculada | null {
  const {
    precio,
    totalPagado,
    cantidadPagos,
    fechaInicio,
    fechaCompra,
    diasCiclo,
    nombreModalidad,
    hoyUtcMediodia,
  } = params;

  const saldoPendiente = Math.max(0, precio - totalPagado);
  if (saldoPendiente <= 0) return null;

  const totalCuotas = Math.max(1, cantidadPagos);
  const valorCuotaBase = Math.ceil(precio / totalCuotas);
  const cuotasCubiertas =
    valorCuotaBase > 0 ? Math.floor(totalPagado / valorCuotaBase) : 0;

  // Índice 0-based: cuota 1 = fechaInicio
  const indiceProximaCuota = Math.min(totalCuotas - 1, cuotasCubiertas);
  const cuotaNumero = indiceProximaCuota + 1;
  const montoCuota = Math.min(saldoPendiente, valorCuotaBase);

  const fechaBase = fechaInicio || fechaCompra;
  const fechaVencimiento = sumarCicloParaguay(
    fechaBase,
    indiceProximaCuota,
    diasCiclo || 30,
    nombreModalidad
  );

  const msPorDia = 1000 * 60 * 60 * 24;
  const diasDiferencia = Math.round(
    (fechaVencimiento.getTime() - hoyUtcMediodia) / msPorDia
  );

  return {
    totalCuotas,
    valorCuotaBase,
    cuotasCubiertas,
    indiceProximaCuota,
    cuotaNumero,
    montoCuota,
    saldoPendiente,
    fechaVencimiento,
    diasDiferencia,
  };
}