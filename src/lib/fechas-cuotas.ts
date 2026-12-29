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