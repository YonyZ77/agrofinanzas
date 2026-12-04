export function formatGuaranies(monto: number | null | undefined): string {
  const valor = Math.round(Number(monto ?? 0));
  return `Gs. ${valor.toLocaleString("es-PY")}`;
}

export function formatFecha(fecha: string | Date | null | undefined): string {
  if (!fecha) return "-";
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("es-PY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatFechaHora(fecha: string | Date | null | undefined): string {
  if (!fecha) return "-";
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("es-PY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}