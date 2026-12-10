"use client";

import { Download } from "lucide-react";
import type { CobroDetalleReporte } from "@/services/reporte.service";

export function ExportarCsvButton({
  cobros,
  desde,
  hasta,
}: {
  cobros: CobroDetalleReporte[];
  desde: string;
  hasta: string;
}) {
  const handleExport = () => {
    if (cobros.length === 0) return;

    const encabezados = ["Fecha", "Cliente", "CI", "Producto", "Monto Gs", "Cargo Extra Gs", "Nota"];
    const filas = cobros.map((c) => [
      new Date(c.fechaCobro).toLocaleDateString("es-PY", {
        timeZone: "America/Asuncion",
      }),
      `"${c.clienteNombre.replace(/"/g, '""')}"`,
      c.clienteCi || "",
      `"${c.concepto.replace(/"/g, '""')}"`,
      c.monto,
      c.cargoExtra,
      `"${(c.observacion || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "\uFEFF" +
      [encabezados.join(";"), ...filas.map((f) => f.join(";"))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `cierre_caja_${desde}_a_${hasta}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={cobros.length === 0}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
    >
      <Download className="w-3.5 h-3.5" />
      Exportar Excel (CSV)
    </button>
  );
}