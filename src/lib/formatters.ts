export const ZONA_PARAGUAY = "America/Asuncion";

/** Formatea montos en Guaraníes (ej. "Gs. 150.000") */
export function formatGuaranies(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "Gs. 0";
  return `Gs. ${Math.round(num).toLocaleString("es-PY")}`;
}

/**
- Devuelve "YYYY-MM-DD" en la hora exacta de Paraguay (America/Asuncion).
- Evita que después de las 21:00 (00:00 UTC) salte al día siguiente.
 */
export function hoyIsoParaguay(fecha: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_PARAGUAY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
}

/**
- Formatea una fecha para mostrar en pantalla ("DD/MM/YYYY") en hora Paraguay.
 */
export function formatFecha(fecha: string | Date | null | undefined): string {
  if (!fecha) return "-";
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(d.getTime())) return "-";

  return new Intl.DateTimeFormat("es-PY", {
    timeZone: ZONA_PARAGUAY,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

/**
- Convierte "YYYY-MM-DD" a mediodía UTC (12:00:00Z -> 09:00 Paraguay),
- garantizando que nunca cambie de día al convertirse entre UTC y America/Asuncion.
 */
export function parseFechaMediodiaUtc(fechaStr?: string | null): Date | null {
  if (!fechaStr) return null;
  const limpia = String(fechaStr).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpia)) return null;
  const parsed = new Date(`${limpia}T12:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
- Devuelve el inicio del día en Paraguay (00:00:00 PY -> 03:00:00 UTC)
- para consultas Prisma `gte`.
 */
export function inicioDiaParaguayUtc(fechaIso: string): Date {
  const limpia = fechaIso.trim().slice(0, 10);
  return new Date(`${limpia}T03:00:00.000Z`);
}

/**
- Devuelve el fin del día en Paraguay (23:59:59.999 PY -> 02:59:59.999 UTC del día siguiente)
- para consultas Prisma `lte`.
 */
export function finDiaParaguayUtc(fechaIso: string): Date {
  const inicio = inicioDiaParaguayUtc(fechaIso);
  return new Date(inicio.getTime() + 24 * 60 * 60 * 1000 - 1);
}

/**
- Formatea una cadena o número con puntos de miles para inputs (ej. "150000" -> "150.000").
 */
export function formatearMilesInput(valor: string | number | null | undefined): string {
  const soloDigitos = String(valor ?? "").replace(/\D/g, "");
  if (!soloDigitos) return "";
  return Number(soloDigitos).toLocaleString("es-PY");
}

/**
- Convierte un string formateado con puntos de miles en número entero (ej. "150.000" -> 150000).
 */
export function parsearMilesInput(valor: string | number | null | undefined): number {
  const soloDigitos = String(valor ?? "").replace(/\D/g, "");
  return soloDigitos ? Number(soloDigitos) : 0;
}