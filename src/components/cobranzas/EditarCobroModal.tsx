"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X, Save, Loader2 } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { InputGuaranies } from "@/components/ui/InputGuaranies";
import { hoyIsoParaguay, parsearMilesInput } from "@/lib/formatters";

export interface CobroEditable {
  id: number;
  monto: number;
  cargoExtra: number;
  fechaCobro: string | Date;
  cobrador?: string | null;
  observacion: string | null;
}

function toInputDate(fecha: string | Date): string {
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(d.getTime())) return hoyIsoParaguay();
  return hoyIsoParaguay(d);
}

export function EditarCobroModal({
  cobro,
  clienteNombre,
  concepto,
}: {
  cobro: CobroEditable;
  clienteNombre: string;
  concepto: string;
}) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [monto, setMonto] = useState(String(cobro.monto));
  const [cargoExtra, setCargoExtra] = useState(String(cobro.cargoExtra || 0));
  const [fechaCobro, setFechaCobro] = useState(() =>
    toInputDate(cobro.fechaCobro)
  );
  const [cobrador, setCobrador] = useState(cobro.cobrador || "");
  const [observacion, setObservacion] = useState(cobro.observacion || "");

  const abrirModal = () => {
    setMonto(String(cobro.monto));
    setCargoExtra(String(cobro.cargoExtra || 0));
    setFechaCobro(toInputDate(cobro.fechaCobro));
    setCobrador(cobro.cobrador || "");
    setObservacion(cobro.observacion || "");
    setAbierto(true);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const montoNum = parsearMilesInput(monto);

    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.error("Monto invalido", "El monto abonado debe ser mayor a Gs. 0.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobros/${cobro.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monto: montoNum,
          cargoExtra: parsearMilesInput(cargoExtra),
          fechaCobro,
          cobrador: cobrador.trim() || null,
          observacion: observacion.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo editar",
          data.error || "Error al actualizar el pago."
        );
        return;
      }

      if (data.sinCambios) {
        toast.info("Sin cambios", "No modificaste ningun dato del pago.");
      } else {
        toast.success(
          "Pago actualizado",
          "El pago se corrigio y quedo registrado en Auditoria."
        );
      }

      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-[#09359A] hover:bg-blue-50 rounded-lg transition-colors"
        title="Editar este pago"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-left">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#061B49] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Editar Pago Registrado</h3>
                <p className="text-xs text-blue-200">
                  {clienteNombre} — {concepto}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="p-1 rounded-lg hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGuardar} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monto Abonado (Gs.) *
                  </label>
                  <InputGuaranies
                    required
                    placeholder="0"
                    value={monto}
                    onValueChange={(val) => setMonto(val)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cargo Extra / Mora (Gs.)
                  </label>
                  <InputGuaranies
                    placeholder="0"
                    value={cargoExtra}
                    onValueChange={(val) => setCargoExtra(val || "0")}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha del Pago *
                </label>
                <input
                  type="date"
                  required
                  value={fechaCobro}
                  onChange={(e) => setFechaCobro(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cobrado por
                  </label>
                  <input
                    type="text"
                    value={cobrador}
                    onChange={(e) => setCobrador(e.target.value)}
                    placeholder="Ej. David Ibarra..."
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Observacion / Comentario
                  </label>
                  <input
                    type="text"
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    placeholder="Ej. Pago parcial, transferencia..."
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  disabled={guardando}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#5FD136] hover:bg-[#52ba2d] text-[#061B49] rounded-xl transition-colors shadow-sm disabled:opacity-60"
                >
                  {guardando ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{guardando ? "Guardando..." : "Guardar Pago"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}