"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Loader2 } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface RevertirAmpliacionButtonProps {
  auditoriaId: number;
  productoAgregado?: string;
  conceptoAnterior?: string;
}

export function RevertirAmpliacionButton({
  auditoriaId,
  productoAgregado,
  conceptoAnterior,
}: RevertirAmpliacionButtonProps) {
  const router = useRouter();
  const { toast, confirm } = useUI();
  const [procesando, setProcesando] = useState(false);

  const handleRevertir = async () => {
    const aceptado = await confirm({
      title: "Resarcir / Revertir Ampliacion",
      message: `Se quitara "${productoAgregado || "el producto agregado"}" y se restaurara la deuda original "${conceptoAnterior || "anterior"}" junto con su plan previo (y se anulara la entrega inicial de la ampliacion si existio). ¿Deseas continuar?`,
      confirmText: "Si, revertir ampliacion",
      cancelText: "Cancelar",
      variant: "warning",
    });

    if (!aceptado) return;

    setProcesando(true);
    try {
      const res = await fetch(
        `/api/auditoria/${auditoriaId}/revertir-ampliacion`,
        {
          method: "POST",
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo revertir",
          data.error || "Error al resarcir la ampliacion."
        );
        return;
      }

      toast.success(
        "Ampliacion revertida",
        "La cobranza volvio a su estado original y quedo registrado en Auditoria."
      );
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleRevertir}
      disabled={procesando}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors disabled:opacity-50"
      title="Deshacer esta ampliacion y restaurar la cuenta anterior"
    >
      {procesando ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <RotateCcw className="w-3.5 h-3.5" />
      )}
      <span>{procesando ? "Revirtiendo..." : "Revertir"}</span>
    </button>
  );
}