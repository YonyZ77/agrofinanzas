"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X, Save, Loader2, UserCheck } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { InputGuaranies } from "@/components/ui/InputGuaranies";
import {
  formatGuaranies,
  hoyIsoParaguay,
  parsearMilesInput,
} from "@/lib/formatters";

export interface CobranzaEditable {
  id: number;
  concepto: string;
  categoria?: string | null;
  proveedor?: string | null;
  facturaNumero?: string | null;
  cobrador?: string | null;
  precio: number;
  costo: number | null;
  costoInstalacion?: number;
  costoFlete?: number;
  cantidadPagos: number;
  fechaCompra: string | Date;
  fechaInicio?: string | Date;
  observacion: string | null;
  pagado: number;
}

function toInputDate(fecha: string | Date | undefined): string {
  if (!fecha) return hoyIsoParaguay();
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(d.getTime())) return hoyIsoParaguay();
  return hoyIsoParaguay(d);
}

export function EditarCobranzaModal({
  cobranza,
  clienteNombre,
}: {
  cobranza: CobranzaEditable;
  clienteNombre: string;
}) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [concepto, setConcepto] = useState(cobranza.concepto);
  const [categoria, setCategoria] = useState(cobranza.categoria || "");
  const [proveedor, setProveedor] = useState(cobranza.proveedor || "");
  const [facturaNumero, setFacturaNumero] = useState(
    cobranza.facturaNumero || ""
  );
  const [cobrador, setCobrador] = useState(cobranza.cobrador || "");
  const [precio, setPrecio] = useState(String(cobranza.precio));
  const [costo, setCosto] = useState(
    cobranza.costo !== null ? String(cobranza.costo) : ""
  );
  const [costoInstalacion, setCostoInstalacion] = useState(
    cobranza.costoInstalacion && cobranza.costoInstalacion > 0
      ? String(cobranza.costoInstalacion)
      : ""
  );
  const [costoFlete, setCostoFlete] = useState(
    cobranza.costoFlete && cobranza.costoFlete > 0
      ? String(cobranza.costoFlete)
      : ""
  );
  const [cantidadPagos, setCantidadPagos] = useState(
    String(cobranza.cantidadPagos)
  );
  const [fechaCompra, setFechaCompra] = useState(() =>
    toInputDate(cobranza.fechaCompra)
  );
  const [fechaInicio, setFechaInicio] = useState(() =>
    toInputDate(cobranza.fechaInicio ?? cobranza.fechaCompra)
  );
  const [observacion, setObservacion] = useState(cobranza.observacion || "");

  const abrirModal = () => {
    setConcepto(cobranza.concepto);
    setCategoria(cobranza.categoria || "");
    setProveedor(cobranza.proveedor || "");
    setFacturaNumero(cobranza.facturaNumero || "");
    setCobrador(cobranza.cobrador || "");
    setPrecio(String(cobranza.precio));
    setCosto(cobranza.costo !== null ? String(cobranza.costo) : "");
    setCostoInstalacion(
      cobranza.costoInstalacion && cobranza.costoInstalacion > 0
        ? String(cobranza.costoInstalacion)
        : ""
    );
    setCostoFlete(
      cobranza.costoFlete && cobranza.costoFlete > 0
        ? String(cobranza.costoFlete)
        : ""
    );
    setCantidadPagos(String(cobranza.cantidadPagos));
    setFechaCompra(toInputDate(cobranza.fechaCompra));
    setFechaInicio(toInputDate(cobranza.fechaInicio ?? cobranza.fechaCompra));
    setObservacion(cobranza.observacion || "");
    setAbierto(true);
  };

  const precioNum = parsearMilesInput(precio);
  const costoNum = costo.trim() === "" ? null : parsearMilesInput(costo);
  const instNum =
    costoInstalacion.trim() === "" ? 0 : parsearMilesInput(costoInstalacion);
  const fleteNum = costoFlete.trim() === "" ? 0 : parsearMilesInput(costoFlete);
  const hayCostos = costoNum !== null || instNum > 0 || fleteNum > 0;
  const gananciaEstimada =
    hayCostos && precioNum > 0
      ? precioNum - ((costoNum ?? 0) + instNum + fleteNum)
      : null;

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!concepto.trim()) {
      toast.error(
        "Campo requerido",
        "Ingresa el nombre del producto o concepto."
      );
      return;
    }
    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      toast.error("Precio invalido", "El precio debe ser mayor a 0.");
      return;
    }
    if (precioNum < cobranza.pagado) {
      toast.error(
        "Monto invalido",
        `El precio no puede ser menor a lo ya pagado (Gs. ${cobranza.pagado.toLocaleString("es-PY")}).`
      );
      return;
    }

    const cuotasNum = Number(cantidadPagos);
    if (!Number.isInteger(cuotasNum) || cuotasNum < 1 || cuotasNum > 120) {
      toast.error(
        "Cuotas inválidas",
        "La cantidad de cuotas debe estar entre 1 y 120."
      );
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranza.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          concepto: concepto.trim(),
          categoria: categoria.trim() || null,
          proveedor: proveedor.trim() || null,
          facturaNumero: facturaNumero.trim() || null,
          cobrador: cobrador.trim() || null,
          precio: precioNum,
          costo: costoNum,
          costoInstalacion: instNum,
          costoFlete: fleteNum,
          cantidadPagos: cuotasNum,
          fechaCompra,
          fechaInicio,
          observacion: observacion.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo editar",
          data.error || "Error al guardar cambios."
        );
        return;
      }

      if (data.sinCambios) {
        toast.info("Sin cambios", "No modificaste ningun dato.");
      } else {
        toast.success(
          "Venta actualizada",
          "Los cambios se guardaron y registraron en Auditoria."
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
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors"
        title="Editar datos de esta venta o credito"
      >
        <Pencil className="w-3.5 h-3.5 text-[#09359A]" />
        <span>Editar</span>
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl w-full sm:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#061B49] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold">Editar Venta / Credito</h3>
                <p className="text-xs text-blue-200">
                  Cliente: {clienteNombre}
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

            <form
              onSubmit={handleGuardar}
              className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vendido por / Cobrador
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={cobrador}
                    onChange={(e) => setCobrador(e.target.value)}
                    placeholder="Ej: David Ibarra"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Producto / Concepto *
                </label>
                <input
                  type="text"
                  required
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoría
                  </label>
                  <input
                    type="text"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    placeholder="Ej: Crédito, Muebles..."
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Proveedor
                  </label>
                  <input
                    type="text"
                    value={proveedor}
                    onChange={(e) => setProveedor(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    N° Factura
                  </label>
                  <input
                    type="text"
                    value={facturaNumero}
                    onChange={(e) => setFacturaNumero(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio Total (Gs.) *
                  </label>
                  <InputGuaranies
                    required
                    placeholder="0"
                    value={precio}
                    onValueChange={(val) => setPrecio(val)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                  {cobranza.pagado > 0 && (
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      Minimo: Gs. {cobranza.pagado.toLocaleString("es-PY")}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo Base (Gs.)
                  </label>
                  <InputGuaranies
                    placeholder="Opcional"
                    value={costo}
                    onValueChange={(val) => setCosto(val)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo Instalación (Gs.)
                  </label>
                  <InputGuaranies
                    placeholder="0"
                    value={costoInstalacion}
                    onValueChange={(val) => setCostoInstalacion(val)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo Flete (Gs.)
                  </label>
                  <InputGuaranies
                    placeholder="0"
                    value={costoFlete}
                    onValueChange={(val) => setCostoFlete(val)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              {gananciaEstimada !== null && (
                <div className="p-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600">Ganancia recalculada:</span>
                  <span
                    className={`font-bold ${
                      gananciaEstimada >= 0 ? "text-[#27851B]" : "text-red-600"
                    }`}
                  >
                    {formatGuaranies(gananciaEstimada)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cuotas (1-120) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={cantidadPagos}
                    onChange={(e) => setCantidadPagos(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha Compra *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaCompra}
                    onChange={(e) => setFechaCompra(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha 1er Pago *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observacion / Nota
                </label>
                <textarea
                  rows={2}
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Detalle adicional opcional..."
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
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
                  <span>{guardando ? "Guardando..." : "Guardar Cambios"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
