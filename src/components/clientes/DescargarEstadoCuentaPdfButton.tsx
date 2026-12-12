"use client";

import { FileDown } from "lucide-react";
import {
  descargarEstadoCuentaPdf,
  type CobranzaPdfData,
} from "@/lib/generarEstadoCuentaPdf";
import { useUI } from "@/components/ui/UIProvider";

export function DescargarEstadoCuentaPdfButton({
  data,
}: {
  data: CobranzaPdfData;
}) {
  const { toast } = useUI();

  const handleDescargar = () => {
    try {
      descargarEstadoCuentaPdf(data);
      toast.success(
        "PDF generado",
        `Estado de cuenta de "${data.concepto}" listo para enviar.`
      );
    } catch (error) {
      console.error("Error generando PDF:", error);
      toast.error("Error al generar PDF", "No se pudo crear el comprobante.");
    }
  };

  return (
    <button
      type="button"
      onClick={handleDescargar}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#061B49] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
      title="Descargar detalle de pagos en PDF para enviar al cliente"
    >
      <FileDown className="w-3.5 h-3.5 text-[#09359A]" />
      <span>PDF Pagos</span>
    </button>
  );
}