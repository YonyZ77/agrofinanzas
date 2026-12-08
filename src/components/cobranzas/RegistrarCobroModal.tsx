"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Banknote,
  X,
  Calendar,
  FileText,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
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
  const { toast, confirm } = useUI();

  const hoyIso = new Date().toISOString().split("T")[0];
  const montoInicial = Math.min(saldoPendiente, Math.max(1, cuotaSugerida));

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState<string>(String(montoInicial));
  const [cargoExtra, setCargoExtra] = useState<string>("0");
  const [fechaCobro, setFechaCobro] = useState<string>(hoyIso);
  const [observacion, setObservacion] = useState<string>("");
  const [guardando, setGuardando] = useState(false);
  const [ticketCobro, setTicketCobro] = useState<DatosTicket | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const abrirModal = () => {
    setMonto(String(Math.min(saldoPendiente, Math.max(1, cuotaSugerida))));
    setCargoExtra("0");
    setFechaCobro(new Date().toISOString().split("T")[0]);
    setObservacion("");
    setAbierto(true);
  };

  const handleCerrarTicket = () => {
    setTicketCobro(null);
    // Refrescamos recien al cerrar el comprobante para que no desmonte la tarjeta antes de enviarlo
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const montoNum = Math.round(Number(monto.replace(/\./g, "")));
    const cargoNum = Math.round(Number(cargoExtra.replace(/\./g, "") || 0));

    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.warning("Monto invalido", "Ingresa un monto mayor a Gs. 0.");
      return;
    }

    if (montoNum > saldoPendiente) {
      const continuarExceso = await confirm({
        title: "El monto supera el saldo pendiente",
        message: `Vas a registrar ${gs(montoNum)} sobre un saldo de ${gs(
          saldoPendiente
        )}. Deseas continuar igualmente?`,
        confirmText: "Si, registrar cobro",
        cancelText: "Corregir monto",
        variant: "warning",
      });
      if (!continuarExceso) return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranzaId}/cobros`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monto: montoNum,
          cargoExtra: cargoNum,
          fechaCobro,
          observacion: observacion.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo registrar el cobro",
          data.error || "Verifica los datos e intenta nuevamente."
        );
        setGuardando(false);
        return;
      }

      const nuevoSaldo = Math.max(0, saldoPendiente - montoNum);
      toast.success(
        nuevoSaldo === 0 ? "Credito liquidado por completo" : "Cobro registrado",
        `${clienteNombre} • ${gs(montoNum)} (Saldo restante: ${gs(nuevoSaldo)})`
      );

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
      toast.error(
        "Error de red",
        "No se pudo conectar con el servidor para guardar el pago."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className={
          triggerVariant === "card"
            ? "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-sm"
            : "inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-sm"
        }
      >
        <Banknote className="w-4 h-4" />
        Cobrar
      </button>

      {mounted &&
        abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
              {/* Cabecera fija */}
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                <div className="min-w-0 pr-2">
                  <h3 className="text-base font-bold truncate">
                    Registrar Cobro
                  </h3>
                  <p className="text-xs text-slate-300 truncate">
                    {clienteNombre} • {concepto}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="text-slate-400 hover:text-white p-1.5 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Formulario con scroll interno */}
              <form
                onSubmit={handleSubmit}
                className="p-4 sm:p-5 space-y-4 overflow-y-auto"
              >
                {/* Resumen de Saldo */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                      Saldo Pendiente Actual
                    </span>
                    <span className="text-lg font-bold text-slate-900">
                      {gs(saldoPendiente)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonto(String(saldoPendiente))}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-lg hover:bg-emerald-200 transition-colors shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Liquidar total
                  </button>
                </div>

                {/* Monto a cobrar */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Monto a Cobrar (Gs.) *
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={1}
                    step={1}
                    autoFocus
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base font-bold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {cuotaSugerida > 0 && cuotaSugerida !== saldoPendiente && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Cuota sugerida del plan:{" "}
                      <button
                        type="button"
                        onClick={() => setMonto(String(cuotaSugerida))}
                        className="font-semibold text-emerald-700 underline"
                      >
                        {gs(cuotaSugerida)}
                      </button>
                    </p>
                  )}
                </div>

                {/* Fecha y Cargo Extra */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Fecha de Cobro
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        required
                        value={fechaCobro}
                        onChange={(e) => setFechaCobro(e.target.value)}
                        className="w-full pl-9 pr-2.5 py-2.5 text-sm sm:text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Cargo / Mora (Gs.)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={cargoExtra}
                      onChange={(e) => setCargoExtra(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm sm:text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Observacion */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Nota / Comprobante (Opcional)
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      type="text"
                      value={observacion}
                      onChange={(e) => setObservacion(e.target.value)}
                      placeholder="Ej: Transferencia, Recibo #045..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm sm:text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Acciones */}
                <div className="pt-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-center"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {guardando ? "Guardando..." : "Confirmar Cobro"}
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