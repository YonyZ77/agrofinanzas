"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { RotateCcw, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface RevertirMovimientoModalProps {
  auditoriaId: number;
  accion: string;
  descripcion: string;
}

export function RevertirMovimientoModal({
  auditoriaId,
  accion,
  descripcion,
}: RevertirMovimientoModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const esCobro = accion === "REGISTRAR_COBRO";

  const handleRevertir = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcesando(true);

    try {
      const res = await fetch(`/api/auditoria/${auditoriaId}/revertir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo revertir",
          data.error || "Ocurrio un error al corregir el movimiento."
        );
        setProcesando(false);
        return;
      }

      toast.success(
        esCobro ? "Cobro anulado" : "Descuento revertido",
        data.mensaje || "El saldo del cliente fue actualizado."
      );
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo conectar con el servidor.");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMotivo("");
          setAbierto(true);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>{esCobro ? "Anular cobro" : "Revertir descuento"}</span>
      </button>

      {mounted &&
        abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left">
              <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-100" />
                  <div>
                    <h3 className="text-base font-bold">
                      {esCobro
                        ? "Anular y Resarcir Cobro"
                        : "Revertir Descuento Aplicado"}
                    </h3>
                    <p className="text-xs text-amber-100">
                      Correccion administrativa auditada
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="text-amber-100 hover:text-white p-1.5 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleRevertir} className="p-5 space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
                  <p className="font-semibold">Movimiento a corregir:</p>
                  <p className="text-amber-900">{descripcion}</p>
                  <p className="text-[11px] text-amber-700 pt-1">
                    {esCobro
                      ? "Se eliminara este recibo de pago y el monto volvera a sumarse al saldo pendiente del cliente."
                      : "Se devolvera el monto descontado al total de la deuda del cliente."}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Motivo de la correccion *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Ej: Error de tipeo en el monto cobrado..."
                    className="w-full px-3 py-2.5 text-sm text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={procesando}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl disabled:opacity-50 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {procesando ? "Procesando..." : "Confirmar Correccion"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}