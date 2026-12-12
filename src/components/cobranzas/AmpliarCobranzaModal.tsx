"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusCircle, X, Save, Loader2, Calculator } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface ModalidadOption {
  id: number;
  nombre: string;
}

export function AmpliarCobranzaModal({
  cobranzaId,
  clienteNombre,
  conceptoActual,
  saldoActual,
  pagadoActual,
  modalidadActualId,
  modalidades,
}: {
  cobranzaId: number;
  clienteNombre: string;
  conceptoActual: string;
  saldoActual: number;
  pagadoActual: number;
  modalidadActualId: number;
  modalidades: ModalidadOption[];
}) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [productoNuevo, setProductoNuevo] = useState("");
  const [precioAdicional, setPrecioAdicional] = useState("");
  const [costoAdicional, setCostoAdicional] = useState("");
  const [entregaAdicional, setEntregaAdicional] = useState("");
  const [nuevasCuotas, setNuevasCuotas] = useState("6");
  const [modalidadPagoId, setModalidadPagoId] = useState(
    String(modalidadActualId)
  );

  const precioAddNum = Math.max(0, Math.round(Number(precioAdicional) || 0));
  const entregaAddNum = Math.max(0, Math.round(Number(entregaAdicional) || 0));
  const cuotasNum = Math.max(1, Math.round(Number(nuevasCuotas) || 1));

  const nuevoSaldoUnificado = Math.max(
    0,
    saldoActual + precioAddNum - entregaAddNum
  );
  const nuevaCuotaEstimada =
    nuevoSaldoUnificado > 0 ? Math.ceil(nuevoSaldoUnificado / cuotasNum) : 0;

  const abrirModal = () => {
    setProductoNuevo("");
    setPrecioAdicional("");
    setCostoAdicional("");
    setEntregaAdicional("");
    setNuevasCuotas("6");
    setModalidadPagoId(String(modalidadActualId));
    setAbierto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productoNuevo.trim()) {
      toast.error("Campo requerido", "Ingresa el nombre del producto a sumar.");
      return;
    }
    if (precioAddNum <= 0) {
      toast.error("Precio invalido", "El precio del nuevo producto debe ser mayor a 0.");
      return;
    }
    if (entregaAddNum > saldoActual + precioAddNum) {
      toast.error("Entrega invalida", "La entrega supera el nuevo saldo total.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranzaId}/ampliar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productoNuevo: productoNuevo.trim(),
          precioAdicional: precioAddNum,
          costoAdicional:
            costoAdicional.trim() === "" ? null : Number(costoAdicional),
          entregaAdicional: entregaAddNum,
          nuevasCuotasRestantes: cuotasNum,
          modalidadPagoId: Number(modalidadPagoId),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Error al sumar producto",
          data.error || "No se pudo unificar la deuda."
        );
        return;
      }

      toast.success(
        "Deuda unificada",
        `Se agrego "${productoNuevo.trim()}" y se recalcularon las cuotas.`
      );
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
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#09359A] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
        title="Agregar otro producto a esta misma deuda y recalcular cuotas"
      >
        <PlusCircle className="w-3.5 h-3.5" />
        <span>Sumar Producto</span>
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#061B49] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Sumar Producto a Deuda Activa
                </h3>
                <p className="text-xs text-blue-200">
                  {clienteNombre} • Cuenta actual: {conceptoActual}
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

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Estado actual antes de sumar */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Ya pagado anteriormente</span>
                  <strong className="text-sm text-[#27851B]">
                    Gs. {pagadoActual.toLocaleString("es-PY")}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Saldo pendiente actual</span>
                  <strong className="text-sm text-amber-700">
                    Gs. {saldoActual.toLocaleString("es-PY")}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nuevo Producto a Agregar *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Plancha a vapor"
                  value={productoNuevo}
                  onChange={(e) => setProductoNuevo(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio Producto *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="300000"
                    value={precioAdicional}
                    onChange={(e) => setPrecioAdicional(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo (Opcional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="200000"
                    value={costoAdicional}
                    onChange={(e) => setCostoAdicional(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Entrega Hoy
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={entregaAdicional}
                    onChange={(e) => setEntregaAdicional(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Frecuencia de Pago
                  </label>
                  <select
                    value={modalidadPagoId}
                    onChange={(e) => setModalidadPagoId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  >
                    {modalidades.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nuevas Cuotas Restantes *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={nuevasCuotas}
                    onChange={(e) => setNuevasCuotas(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              {/* Simulador en vivo del nuevo plan */}
              <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-5 h-5 text-[#09359A] shrink-0" />
                  <div className="text-xs">
                    <span className="text-slate-600 block">
                      Nuevo Saldo Total Unificado:
                    </span>
                    <strong className="text-sm text-[#061B49]">
                      Gs. {nuevoSaldoUnificado.toLocaleString("es-PY")}
                    </strong>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <span className="text-slate-600 block">Nueva Cuota:</span>
                  <strong className="text-sm text-[#27851B]">
                    {cuotasNum} x Gs. {nuevaCuotaEstimada.toLocaleString("es-PY")}
                  </strong>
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
                  <span>
                    {guardando ? "Unificando..." : "Sumar y Recalcular Cuotas"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}