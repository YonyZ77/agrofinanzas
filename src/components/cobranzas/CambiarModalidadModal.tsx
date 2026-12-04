"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, X, History } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface ModalidadOption {
  id: number;
  nombre: string;
  diasCiclo: number;
}

interface HistorialItem {
  id: number;
  motivo: string | null;
  cambiadoEn: Date | string;
  modalidadAnterior: { nombre: string };
  modalidadNueva: { nombre: string };
}

interface CambiarModalidadModalProps {
  cobranzaId: number;
  concepto: string;
  modalidadActualId: number;
  modalidadActualNombre: string;
  cantidadPagosActual: number;
  modalidades: ModalidadOption[];
  historial: HistorialItem[];
}

export function CambiarModalidadModal({
  cobranzaId,
  concepto,
  modalidadActualId,
  modalidadActualNombre,
  cantidadPagosActual,
  modalidades,
  historial,
}: CambiarModalidadModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [nuevaModalidadId, setNuevaModalidadId] = useState<number>(modalidadActualId);
  const [cantidadPagos, setCantidadPagos] = useState<string>(
    String(cantidadPagosActual)
  );
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    const cuotasNum = Math.max(1, Math.round(Number(cantidadPagos || 1)));

    if (
      nuevaModalidadId === modalidadActualId &&
      cuotasNum === cantidadPagosActual
    ) {
      toast.warning("Sin cambios", "Selecciona una modalidad o cantidad de cuotas distinta.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranzaId}/modalidad`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modalidadNuevaId: nuevaModalidadId,
          cantidadPagos: cuotasNum,
          motivo: motivo.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo actualizar",
          data.error || "Verifica los datos ingresados."
        );
        return;
      }

      toast.success(
        "Modalidad actualizada",
        `El plan paso de ${modalidadActualNombre} a ${
          modalidades.find((m) => m.id === nuevaModalidadId)?.nombre || "nuevo plan"
        }.`
      );
      setAbierto(false);
      setMotivo("");
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo guardar el cambio de plan.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setNuevaModalidadId(modalidadActualId);
          setCantidadPagos(String(cantidadPagosActual));
          setAbierto(true);
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-md border border-slate-200 transition-colors"
        title="Cambiar modalidad de pago"
      >
        <RefreshCw className="w-3 h-3" />
        Cambiar plan
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold truncate">
                  Cambiar Modalidad de Pago
                </h3>
                <p className="text-xs text-slate-400 truncate">{concepto}</p>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleGuardar}
              className="p-4 sm:p-5 space-y-4 overflow-y-auto"
            >
              <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                Plan actual:{" "}
                <strong className="text-slate-900">{modalidadActualNombre}</strong>{" "}
                ({cantidadPagosActual} cuotas)
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                  Nueva Modalidad *
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {modalidades.map((m) => {
                    const activo = m.id === nuevaModalidadId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setNuevaModalidadId(m.id);
                          if (m.id === 0) setCantidadPagos("1");
                        }}
                        className={`px-2 py-2 rounded-lg text-xs font-semibold border transition-all ${
                          activo
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {m.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Cantidad Total de Cuotas
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={120}
                  disabled={nuevaModalidadId === 0}
                  value={nuevaModalidadId === 0 ? "1" : cantidadPagos}
                  onChange={(e) => setCantidadPagos(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Motivo del Cambio (Opcional)
                </label>
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ej: Cliente pidio pasar de semanal a quincenal..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {historial.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1">
                    <History className="w-3.5 h-3.5" />
                    Historial de cambios ({historial.length})
                  </span>
                  <div className="max-h-28 overflow-y-auto space-y-1.5">
                    {historial.map((h) => (
                      <div
                        key={h.id}
                        className="text-[11px] p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-600"
                      >
                        <div className="font-semibold text-slate-800">
                          {h.modalidadAnterior.nombre} &rarr;{" "}
                          {h.modalidadNueva.nombre}
                        </div>
                        {h.motivo && (
                          <p className="text-slate-500 mt-0.5">{h.motivo}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50"
                >
                  {guardando ? "Guardando..." : "Guardar Cambio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}