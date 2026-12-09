"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Tag, X, CheckCircle2, Percent, Banknote } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface AplicarDescuentoModalProps {
  cobranzaId: number;
  clienteNombre: string;
  concepto: string;
  precioActual: number;
  pagadoActual: number;
  saldoPendiente: number;
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function formatearMilesInput(valor: string): string {
  const soloDigitos = valor.replace(/\D/g, "");
  if (!soloDigitos) return "";
  const limpio = soloDigitos.replace(/^0+(?=\d)/, "");
  return limpio.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parsearMiles(valorFormateado: string): number {
  const soloDigitos = valorFormateado.replace(/\D/g, "");
  return soloDigitos ? parseInt(soloDigitos, 10) : 0;
}

export function AplicarDescuentoModal({
  cobranzaId,
  clienteNombre,
  concepto,
  precioActual,
  pagadoActual,
  saldoPendiente,
}: AplicarDescuentoModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<"MONTO" | "PORCENTAJE">("MONTO");
  const [valorInput, setValorInput] = useState("");
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const abrirModal = () => {
    setModo("MONTO");
    setValorInput("");
    setMotivo("");
    setAbierto(true);
  };

  const descuentoCalculado =
    modo === "MONTO"
      ? parsearMiles(valorInput)
      : Math.round((precioActual * Math.min(100, Number(valorInput || 0))) / 100);

  const nuevoTotal = Math.max(pagadoActual, precioActual - descuentoCalculado);
  const nuevoSaldo = Math.max(0, nuevoTotal - pagadoActual);
  const excedeSaldo = descuentoCalculado > saldoPendiente;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (descuentoCalculado <= 0) {
      toast.warning(
        "Descuento invalido",
        "Ingresa un monto o porcentaje mayor a 0."
      );
      return;
    }

    if (excedeSaldo) {
      toast.warning(
        "Descuento demasiado alto",
        `El descuento maximo posible sobre el saldo es ${gs(saldoPendiente)}.`
      );
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranzaId}/descuento`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          descuento: descuentoCalculado,
          motivo: motivo.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(
          "No se pudo aplicar el descuento",
          data.error || "Verifica los valores ingresados."
        );
        setGuardando(false);
        return;
      }

      toast.success(
        nuevoSaldo === 0
          ? "Descuento aplicado y credito liquidado"
          : "Descuento aplicado",
        `Se descontaron ${gs(descuentoCalculado)}. Nuevo total: ${gs(nuevoTotal)}`
      );

      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo guardar el descuento.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        title="Aplicar descuento al total de la deuda"
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#09359A] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors"
      >
        <Tag className="w-3.5 h-3.5" />
        <span>Descuento</span>
      </button>

      {mounted &&
        abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left">
              {/* Cabecera */}
              <div
                className="px-5 py-4 text-white flex items-center justify-between"
                style={{
                  background:
                    "linear-gradient(90deg, #061B49 0%, #09359A 70%, #269E68 100%)",
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Tag className="w-5 h-5 text-[#7CE84B] shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold truncate">
                      Aplicar Descuento
                    </h3>
                    <p className="text-xs text-blue-100/85 truncate">
                      {clienteNombre} • {concepto}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="text-blue-100 hover:text-white p-1.5 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4">
                {/* Situacion actual */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total actual venta:</span>
                    <span className="font-bold text-slate-900">
                      {gs(precioActual)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ya abonado:</span>
                    <span className="font-semibold text-[#27851B]">
                      {gs(pagadoActual)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/80 pt-1.5">
                    <span className="text-slate-600 font-semibold">
                      Saldo pendiente (Max. descuento):
                    </span>
                    <span className="font-bold text-amber-700">
                      {gs(saldoPendiente)}
                    </span>
                  </div>
                </div>

                {/* Selector Monto vs Porcentaje */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                    Tipo de Descuento
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setModo("MONTO");
                        setValorInput("");
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl border transition-all ${
                        modo === "MONTO"
                          ? "bg-[#061B49] text-white border-[#061B49]"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      Monto Fijo (Gs.)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setModo("PORCENTAJE");
                        setValorInput("");
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl border transition-all ${
                        modo === "PORCENTAJE"
                          ? "bg-[#061B49] text-white border-[#061B49]"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Percent className="w-3.5 h-3.5" />
                      Porcentaje (%)
                    </button>
                  </div>
                </div>

                {/* Input de descuento */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    {modo === "MONTO"
                      ? "Monto a Descontar (Gs.) *"
                      : "Porcentaje sobre el Total (%) *"}
                  </label>
                  {modo === "MONTO" ? (
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      autoFocus
                      value={valorInput}
                      onChange={(e) =>
                        setValorInput(formatearMilesInput(e.target.value))
                      }
                      placeholder="Ej: 50.000"
                      className="w-full px-3.5 py-2.5 text-base font-bold text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  ) : (
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      autoFocus
                      min={1}
                      max={100}
                      step="0.5"
                      value={valorInput}
                      onChange={(e) => setValorInput(e.target.value)}
                      placeholder="Ej: 10"
                      className="w-full px-3.5 py-2.5 text-base font-bold text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  )}
                </div>

                {/* Vista previa del resultado */}
                {descuentoCalculado > 0 && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      excedeSaldo
                        ? "bg-red-50 border-red-200 text-red-800"
                        : "bg-blue-50/70 border-[#09359A]/25 text-[#061B49]"
                    }`}
                  >
                    {excedeSaldo ? (
                      <p className="font-semibold">
                        El descuento ({gs(descuentoCalculado)}) no puede superar
                        el saldo pendiente ({gs(saldoPendiente)}).
                      </p>
                    ) : (
                      <>
                        <div className="flex justify-between">
                          <span>Descuento aplicado:</span>
                          <span className="font-bold text-red-600">
                            - {gs(descuentoCalculado)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Nuevo total de la deuda:</span>
                          <span className="font-bold text-slate-900">
                            {gs(nuevoTotal)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-[#09359A]/15 pt-1.5">
                          <span className="font-semibold">
                            Nuevo saldo pendiente:
                          </span>
                          <span className="font-extrabold text-[#27851B]">
                            {nuevoSaldo === 0
                              ? "Gs. 0 (Liquidado)"
                              : gs(nuevoSaldo)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Motivo */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Motivo del Descuento (Opcional)
                  </label>
                  <input
                    type="text"
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Ej: Cancelacion anticipada, acuerdo comercial..."
                    className="w-full px-3 py-2 text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                {/* Botones */}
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
                    disabled={
                      guardando || descuentoCalculado <= 0 || excedeSaldo
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white rounded-xl hover:opacity-95 disabled:opacity-50 shadow-sm"
                    style={{
                      background:
                        "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {guardando ? "Aplicando..." : "Confirmar Descuento"}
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