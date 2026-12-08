"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Banknote, X, CheckCircle2, Calendar, AlertCircle } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import {
  TicketComprobanteModal,
  type DatosTicket,
} from "@/components/ui/TicketComprobanteModal";

interface RegistrarCobroModalProps {
  cobranzaId: number;
  clienteNombre: string;
  clienteCi?: string | null;
  clienteTelefono?: string | null;
  concepto: string;
  saldoPendiente: number;
  cuotaSugerida: number;
  triggerVariant?: "table" | "card";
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

export function RegistrarCobroModal({
  cobranzaId,
  clienteNombre,
  clienteCi,
  clienteTelefono,
  concepto,
  saldoPendiente,
  cuotaSugerida,
  triggerVariant = "table",
}: RegistrarCobroModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const montoInicial = Math.min(cuotaSugerida || saldoPendiente, saldoPendiente);

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState(
    montoInicial > 0 ? formatearMilesInput(String(montoInicial)) : ""
  );
  const [cargoExtra, setCargoExtra] = useState("");
  const [fechaCobro, setFechaCobro] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [ticketCobro, setTicketCobro] = useState<DatosTicket | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const abrirModal = () => {
    const sugerido = Math.min(cuotaSugerida || saldoPendiente, saldoPendiente);
    setMonto(sugerido > 0 ? formatearMilesInput(String(sugerido)) : "");
    setCargoExtra("");
    setFechaCobro(new Date().toISOString().split("T")[0]);
    setObservacion("");
    setAbierto(true);
  };

  const handleCerrarTicket = () => {
    setTicketCobro(null);
    // Recien al cerrar el ticket refrescamos la lista/agenda para que no desmonte el modal antes de tiempo
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const montoNum = parsearMiles(monto);
    const cargoNum = parsearMiles(cargoExtra);

    if (montoNum <= 0) {
      toast.warning("Monto invalido", "El monto a cobrar debe ser mayor a Gs. 0.");
      return;
    }

    if (montoNum > saldoPendiente) {
      toast.warning(
        "Monto excede el saldo",
        `El saldo pendiente maximo es ${gs(saldoPendiente)}.`
      );
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/cobros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cobranzaId,
          monto: montoNum,
          cargoExtra: cargoNum,
          fechaCobro,
          observacion: observacion.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(
          "Error al registrar cobro",
          data.error || "No se pudo guardar el pago."
        );
        setGuardando(false);
        return;
      }

      const nuevoSaldo = Math.max(0, saldoPendiente - montoNum);

      toast.success(
        "Cobro registrado",
        `${clienteNombre} • ${gs(montoNum)}`
      );

      // Abrimos el ticket ANTES de ejecutar router.refresh()
      setTicketCobro({
        tipo: "COBRO",
        numeroOperacion: data?.id,
        clienteNombre,
        clienteCi: clienteCi ?? null,
        clienteTelefono: clienteTelefono ?? null,
        concepto,
        fecha: fechaCobro,
        montoTotalVenta: saldoPendiente,
        montoAbonado: montoNum,
        cargoExtra: cargoNum,
        saldoRestante: nuevoSaldo,
        observacion: observacion.trim() || null,
      });

      setAbierto(false);
    } catch {
      toast.error("Error de conexion", "No se pudo procesar el cobro.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      {triggerVariant === "card" ? (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#09359A] hover:bg-[#061B49] rounded-xl shadow-xs transition-colors"
        >
          <Banknote className="w-3.5 h-3.5" />
          Cobrar
        </button>
      ) : (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#09359A] hover:bg-[#061B49] rounded-lg transition-colors"
        >
          <Banknote className="w-3.5 h-3.5" />
          Cobrar
        </button>
      )}

      {mounted &&
        abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left">
              <div
                className="px-5 py-4 text-white flex items-center justify-between"
                style={{
                  background:
                    "linear-gradient(90deg, #061B49 0%, #09359A 70%, #269E68 100%)",
                }}
              >
                <div className="flex items-center gap-2">
                  <Banknote className="w-5 h-5 text-[#7CE84B]" />
                  <div>
                    <h3 className="text-base font-bold">Registrar Cobro</h3>
                    <p className="text-xs text-blue-100/85 truncate max-w-[260px]">
                      {clienteNombre}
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
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Concepto:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {concepto}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Saldo pendiente:</span>
                    <span className="font-bold text-amber-700">
                      {gs(saldoPendiente)}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">
                      Monto a Cobrar (Gs.) *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setMonto(formatearMilesInput(String(saldoPendiente)))
                      }
                      className="text-[11px] font-semibold text-[#09359A] hover:underline"
                    >
                      Liquidar total ({gs(saldoPendiente)})
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    autoFocus
                    value={monto}
                    onChange={(e) =>
                      setMonto(formatearMilesInput(e.target.value))
                    }
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 text-base font-bold text-[#27851B] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Fecha de Cobro *
                    </label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        required
                        value={fechaCobro}
                        onChange={(e) => setFechaCobro(e.target.value)}
                        className="w-full pl-8 pr-2.5 py-2 text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Cargo / Mora (Gs.)
                    </label>
                    <div className="relative">
                      <AlertCircle className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cargoExtra}
                        onChange={(e) =>
                          setCargoExtra(formatearMilesInput(e.target.value))
                        }
                        placeholder="0"
                        className="w-full pl-8 pr-2.5 py-2 text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Observacion (Opcional)
                  </label>
                  <input
                    type="text"
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    placeholder="Ej: Pago por transferencia, recibo #..."
                    className="w-full px-3 py-2 text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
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
                    disabled={guardando}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white rounded-xl hover:opacity-95 disabled:opacity-50 shadow-sm"
                    style={{
                      background:
                        "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {guardando ? "Registrando..." : "Confirmar Cobro"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {mounted &&
        ticketCobro &&
        createPortal(
          <TicketComprobanteModal
            datos={ticketCobro}
            onClose={handleCerrarTicket}
          />,
          document.body
        )}
    </>
  );
}