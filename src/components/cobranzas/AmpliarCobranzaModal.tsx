"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  PlusCircle,
  X,
  Save,
  Loader2,
  Calculator,
  CalendarDays,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { hoyIsoParaguay } from "@/lib/formatters";

interface ModalidadOption {
  id: number;
  nombre: string;
}

function calcularFechaCuota(
  fechaBaseIso: string,
  indiceCuota: number,
  nombreModalidad: string
): string {
  const [y, m, d] = fechaBaseIso.split("-").map(Number);
  if (!y || !m || !d) return "-";

  const fecha = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const mod = nombreModalidad.toLowerCase();

  if (indiceCuota > 0) {
    if (mod.includes("diar")) {
      fecha.setUTCDate(fecha.getUTCDate() + indiceCuota);
    } else if (mod.includes("seman")) {
      fecha.setUTCDate(fecha.getUTCDate() + indiceCuota * 7);
    } else if (mod.includes("quincen")) {
      fecha.setUTCDate(fecha.getUTCDate() + indiceCuota * 15);
    } else if (mod.includes("mensual") || mod.includes("mes")) {
      fecha.setUTCMonth(fecha.getUTCMonth() + indiceCuota);
    } else {
      fecha.setUTCMonth(fecha.getUTCMonth() + indiceCuota);
    }
  }

  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(fecha);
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
  const [fechaInicio, setFechaInicio] = useState(hoyIsoParaguay);

  const precioAddNum = Math.max(0, Math.round(Number(precioAdicional) || 0));
  const entregaAddNum = Math.max(0, Math.round(Number(entregaAdicional) || 0));
  const cuotasNum = Math.min(
    365,
    Math.max(1, Math.round(Number(nuevasCuotas) || 1))
  );

  const nuevoSaldoUnificado = Math.max(
    0,
    saldoActual + precioAddNum - entregaAddNum
  );
  const nuevaCuotaEstimada =
    nuevoSaldoUnificado > 0 ? Math.ceil(nuevoSaldoUnificado / cuotasNum) : 0;

  const modalidadSeleccionadaNombre = useMemo(() => {
    const found = modalidades.find((m) => String(m.id) === modalidadPagoId);
    return found?.nombre || "Mensual";
  }, [modalidades, modalidadPagoId]);

  const cronogramaCuotas = useMemo(() => {
    if (nuevoSaldoUnificado <= 0) return [];
    const lista: Array<{ numero: number; fecha: string; monto: number }> = [];
    let restante = nuevoSaldoUnificado;

    for (let i = 0; i < cuotasNum; i++) {
      const esUltima = i === cuotasNum - 1;
      const montoCuota = esUltima
        ? restante
        : Math.min(restante, nuevaCuotaEstimada);
      restante = Math.max(0, restante - montoCuota);

      lista.push({
        numero: i + 1,
        fecha: calcularFechaCuota(
          fechaInicio,
          i,
          modalidadSeleccionadaNombre
        ),
        monto: montoCuota,
      });

      if (restante === 0) break;
    }

    return lista;
  }, [
    nuevoSaldoUnificado,
    cuotasNum,
    nuevaCuotaEstimada,
    fechaInicio,
    modalidadSeleccionadaNombre,
  ]);

  const abrirModal = () => {
    setProductoNuevo("");
    setPrecioAdicional("");
    setCostoAdicional("");
    setEntregaAdicional("");
    setNuevasCuotas("6");
    setModalidadPagoId(String(modalidadActualId));
    setFechaInicio(hoyIsoParaguay());
    setAbierto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productoNuevo.trim()) {
      toast.error(
        "Campo requerido",
        "Ingresa el nombre del producto a sumar."
      );
      return;
    }
    if (precioAddNum <= 0) {
      toast.error(
        "Precio invalido",
        "El precio del nuevo producto debe ser mayor a 0."
      );
      return;
    }
    if (entregaAddNum > saldoActual + precioAddNum) {
      toast.error(
        "Entrega invalida",
        "La entrega supera el nuevo saldo total."
      );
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
          fechaInicio,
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
            {/* Cabecera */}
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-[#061B49] text-white flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-snug">
                  Sumar Producto a Deuda Activa
                </h3>
                <p className="text-xs text-blue-200 mt-0.5 line-clamp-2">
                  {clienteNombre} • Cuenta actual: {conceptoActual}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 space-y-4 overflow-y-auto"
            >
              {/* Resumen previo simétrico */}
              <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="p-3 flex flex-col justify-between">
                  <span className="text-slate-500">Pagado anterior</span>
                  <strong className="text-sm text-[#27851B] mt-0.5">
                    Gs. {pagadoActual.toLocaleString("es-PY")}
                  </strong>
                </div>
                <div className="p-3 flex flex-col justify-between">
                  <span className="text-slate-500">Saldo pendiente</span>
                  <strong className="text-sm text-amber-700 mt-0.5">
                    Gs. {saldoActual.toLocaleString("es-PY")}
                  </strong>
                </div>
              </div>

              {/* Producto */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nuevo Producto a Agregar *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Plancha a vapor"
                  value={productoNuevo}
                  onChange={(e) => setProductoNuevo(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              {/* Fila 1: Precio / Costo / Entrega */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    Precio Producto *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="300000"
                    value={precioAdicional}
                    onChange={(e) => setPrecioAdicional(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    Costo (Opcional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="200000"
                    value={costoAdicional}
                    onChange={(e) => setCostoAdicional(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    Entrega Hoy
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={entregaAdicional}
                    onChange={(e) => setEntregaAdicional(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              {/* Fila 2: Frecuencia / Cuotas / Fecha (simétrica y sin recorte de fecha en móvil) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    Frecuencia
                  </label>
                  <select
                    value={modalidadPagoId}
                    onChange={(e) => setModalidadPagoId(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  >
                    {modalidades.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    Cuotas Restantes *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={nuevasCuotas}
                    onChange={(e) => setNuevasCuotas(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1 flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 whitespace-nowrap">
                    1ra Cuota Nueva *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              {/* Resumen de cálculo simétrico */}
              <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 grid grid-cols-2 items-center gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Calculator className="w-5 h-5 text-[#09359A] shrink-0" />
                  <div className="text-xs min-w-0">
                    <span className="text-slate-600 block">
                      Nuevo Saldo Total:
                    </span>
                    <strong className="text-sm text-[#061B49] block truncate">
                      Gs. {nuevoSaldoUnificado.toLocaleString("es-PY")}
                    </strong>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <span className="text-slate-600 block">Nueva Cuota:</span>
                  <strong className="text-sm text-[#27851B] whitespace-nowrap">
                    {cronogramaCuotas.length} x Gs.{" "}
                    {nuevaCuotaEstimada.toLocaleString("es-PY")}
                  </strong>
                </div>
              </div>

              {/* Cronograma */}
              {cronogramaCuotas.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-[#09359A]" />
                      Cronograma de Cuotas Nuevas ({cronogramaCuotas.length})
                    </span>
                    <span className="text-[11px] font-normal text-slate-500">
                      Plan {modalidadSeleccionadaNombre}
                    </span>
                  </div>

                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {cronogramaCuotas.map((cuota) => (
                      <div
                        key={cuota.numero}
                        className="px-3 py-2 flex items-center justify-between hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-[#09359A] font-bold text-[11px]">
                            #{cuota.numero}
                          </span>
                          <span className="text-slate-700 capitalize">
                            {cuota.fecha}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-900">
                          Gs. {cuota.monto.toLocaleString("es-PY")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Botones de acción */}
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