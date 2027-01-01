"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Calendar,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  Banknote,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import type { ReporteFinanciero } from "@/services/reporte.service";
import { InfoTooltip } from "@/components/ui/InfoTooltip";

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function restarDiasIso(fechaIso: string, dias: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - dias);
  return dt.toISOString().slice(0, 10);
}

function formatearFechaCorta(fechaIso: string): string {
  const [y, m, d] = fechaIso.split("-");
  if (!y || !m || !d) return fechaIso;
  return `${d}/${m}/${y}`;
}

export function InformeFinalDiaModal({
  abierto,
  onCerrar,
  hoyIso,
  onVerEnCaja,
}: {
  abierto: boolean;
  onCerrar: () => void;
  hoyIso: string;
  onVerEnCaja: (fechaIso: string) => void;
}) {
  const ayerIso = restarDiasIso(hoyIso, 1);
  const [fecha, setFecha] = useState(hoyIso);
  const [data, setData] = useState<ReporteFinanciero["rango"] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  const cargarResumen = useCallback(async (fechaObjetivo: string) => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/reportes?desde=${encodeURIComponent(fechaObjetivo)}&hasta=${encodeURIComponent(fechaObjetivo)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("No se pudo obtener el informe del día");
      const json: ReporteFinanciero = await res.json();
      setData(json.rango);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar el informe del día"
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!abierto) return;
    cargarResumen(fecha);
  }, [abierto, fecha, cargarResumen]);

  useEffect(() => {
    if (!abierto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [abierto, onCerrar]);

  if (!abierto || !montado) return null;

  const cobrosVentasAnteriores = (data?.cobrosDetalle ?? []).filter(
    (c) => !c.esDeVentaDelRango
  );
  const cobrosVentasDelDia = (data?.cobrosDetalle ?? []).filter(
    (c) => c.esDeVentaDelRango
  );
  const cobrosConCargoExtra = (data?.cobrosDetalle ?? []).filter(
    (c) => c.cargoExtra > 0
  );

  const montoAnteriores = cobrosVentasAnteriores.reduce(
    (acc, c) => acc + c.monto,
    0
  );
  const montoDelDia = cobrosVentasDelDia.reduce((acc, c) => acc + c.monto, 0);
  const montoCargosExtra = data?.totalCargosExtraRango ?? 0;
  const totalIngresado = data?.totalCobradoRango ?? 0;

  const etiquetaFecha =
    fecha === hoyIso
      ? "Hoy"
      : fecha === ayerIso
      ? "Ayer"
      : formatearFechaCorta(fecha);

  const handleCopiarWhatsApp = async () => {
    if (!data) return;
    const lineas = [
      `*Informe final del día - Agrofinanzas*`,
      `Fecha: ${etiquetaFecha} (${formatearFechaCorta(fecha)})`,
      ``,
      `*INGRESOS DE CAJA*`,
      `• Cobros de ventas anteriores (${cobrosVentasAnteriores.length}): ${gs(montoAnteriores)}`,
      `• Entregas/cobros de ventas del día (${cobrosVentasDelDia.length}): ${gs(montoDelDia)}`,
      ...(montoCargosExtra > 0
        ? [`• Cargos extra / mora (${cobrosConCargoExtra.length}): ${gs(montoCargosExtra)}`]
        : []),
      `*Subtotal cobrado: ${gs(totalIngresado)}*`,
      ``,
      `*MOVIMIENTO COMERCIAL DEL DÍA*`,
      `• Ventas nuevas (${data.cantidadVentasRango}): ${gs(data.totalVendidoRango)}`,
      `• Posible ganancia: ${gs(data.posiblesGananciasRango)}`,
      `• Saldo pendiente de ventas del día: ${gs(data.totalPendienteDeVentasRango)}`,
    ];
    try {
      await navigator.clipboard.writeText(lineas.join("\n"));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setCopiado(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      onClick={onCerrar}
      role="dialog"
      aria-modal="true"
      aria-label="Informe final del día"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-lg font-bold text-slate-900">
                Informe final del día
              </h2>
              <InfoTooltip
                titulo="Informe final del día"
                texto="Resumen ejecutivo tipo arqueo que separa el dinero real que entró en caja (cobros) de las ventas comerciales registradas en la fecha elegida."
                align="left"
              />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Agrofinanzas • {formatearFechaCorta(fecha)}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector rápido de día */}
        <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFecha(hoyIso)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
              fecha === hoyIso
                ? "bg-[#003B73] text-white border-[#003B73]"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
            }`}
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setFecha(ayerIso)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
              fecha === ayerIso
                ? "bg-[#003B73] text-white border-[#003B73]"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
            }`}
          >
            Ayer
          </button>
          <label className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:border-[#0058A8] cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-[#0058A8]" />
            <input
              type="date"
              value={fecha}
              onChange={(e) => {
                if (e.target.value) setFecha(e.target.value);
              }}
              className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
              aria-label="Elegir otra fecha"
            />
          </label>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4 space-y-5">
          {cargando ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#0058A8]" />
              <span className="text-xs font-medium">
                Calculando resumen del {formatearFechaCorta(fecha)}...
              </span>
            </div>
          ) : error ? (
            <div className="py-8 text-center text-sm text-rose-600">
              {error}
            </div>
          ) : data ? (
            <>
              {/* Sección 1: Ingresos de caja */}
              <div>
                <div className="flex items-center gap-1.5 mb-2.5">
                  <Banknote className="w-4 h-4 text-[#128A2A]" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Ingresos en caja
                  </h3>
                  <InfoTooltip
                    titulo="Ingresos en caja"
                    texto="Dinero efectivo real que ingresó mediante recibos de cobro en esta fecha, independientemente de cuándo se hizo la venta."
                    align="left"
                  />
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-12 px-3.5 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    <span className="col-span-6">Fuente de ingresos</span>
                    <span className="col-span-2 text-center">Cant.</span>
                    <span className="col-span-4 text-right">Monto</span>
                  </div>

                  <div className="divide-y divide-slate-100 text-sm">
                    <div className="grid grid-cols-12 items-center px-3.5 py-2.5">
                      <span className="col-span-6 text-slate-700 text-xs sm:text-sm flex items-center gap-1">
                        Cobros ventas anteriores
                        <InfoTooltip
                          titulo="Cobros de ventas anteriores"
                          texto="Cuotas pagadas hoy correspondientes a créditos o ventas realizadas en fechas anteriores."
                          align="left"
                        />
                      </span>
                      <span className="col-span-2 text-center text-xs font-semibold text-slate-600">
                        {cobrosVentasAnteriores.length}
                      </span>
                      <span className="col-span-4 text-right text-xs sm:text-sm font-semibold text-slate-800 whitespace-nowrap">
                        {gs(montoAnteriores)}
                      </span>
                    </div>

                    <div className="grid grid-cols-12 items-center px-3.5 py-2.5">
                      <span className="col-span-6 text-slate-700 text-xs sm:text-sm flex items-center gap-1">
                        Entregas / ventas del día
                        <InfoTooltip
                          titulo="Entregas y cobros del día"
                          texto="Pagos al contado o entregas iniciales recibidas sobre ventas creadas en esta misma fecha."
                          align="left"
                        />
                      </span>
                      <span className="col-span-2 text-center text-xs font-semibold text-slate-600">
                        {cobrosVentasDelDia.length}
                      </span>
                      <span className="col-span-4 text-right text-xs sm:text-sm font-semibold text-slate-800 whitespace-nowrap">
                        {gs(montoDelDia)}
                      </span>
                    </div>

                    <div className="grid grid-cols-12 items-center px-3.5 py-2.5">
                      <span className="col-span-6 text-slate-700 text-xs sm:text-sm flex items-center gap-1">
                        Cargos extra / mora
                        <InfoTooltip
                          titulo="Cargos extra / mora"
                          texto="Recargos adicionales o intereses por atraso registrados en los cobros de la fecha."
                          align="left"
                        />
                      </span>
                      <span className="col-span-2 text-center text-xs font-semibold text-slate-600">
                        {cobrosConCargoExtra.length}
                      </span>
                      <span className="col-span-4 text-right text-xs sm:text-sm font-medium text-amber-700 whitespace-nowrap">
                        {gs(montoCargosExtra)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-3 bg-emerald-50/70 border-t border-slate-200">
                    <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      Subtotal cobrado
                      <InfoTooltip
                        titulo="Subtotal cobrado"
                        texto="Suma total de los recibos cobrados en caja en esta fecha. Es el monto que debe cuadrar en tu arqueo."
                        align="left"
                      />
                    </span>
                    <span className="text-base font-bold text-[#006B3C] whitespace-nowrap">
                      {gs(totalIngresado)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sección 2: Movimiento comercial del día */}
              <div>
                <div className="flex items-center gap-1.5 mb-2.5">
                  <ShoppingBag className="w-4 h-4 text-[#003B73]" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Movimiento comercial
                  </h3>
                  <InfoTooltip
                    titulo="Movimiento comercial"
                    texto="Ventas nuevas cargadas en el sistema en esta fecha (incluye ventas a crédito que aún no se cobraron por completo)."
                    align="left"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                    <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      Ventas nuevas
                      <InfoTooltip
                        texto="Monto total de ventas registradas en la fecha."
                        align="left"
                      />
                    </p>
                    <p className="text-sm font-bold text-[#003B73] mt-1">
                      {gs(data.totalVendidoRango)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {data.cantidadVentasRango}{" "}
                      {data.cantidadVentasRango === 1 ? "operación" : "operaciones"}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 bg-emerald-50/40">
                    <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      Posible ganancia
                      <InfoTooltip
                        texto="Ganancia estimada (Precio - Costo) si se cobra el 100% de las ventas del día con costo cargado."
                        align="center"
                      />
                    </p>
                    <p className="text-sm font-bold text-emerald-700 mt-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      {gs(data.posiblesGananciasRango)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {data.cantidadVentasSinCostoRango > 0
                        ? `${data.cantidadVentasSinCostoRango} sin costo`
                        : "Con costo completo"}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 bg-amber-50/40">
                    <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      Saldo pendiente
                      <InfoTooltip
                        texto="Parte de las ventas de hoy que quedó financiada o por cobrar en futuras cuotas."
                        align="right"
                      />
                    </p>
                    <p className="text-sm font-bold text-amber-800 mt-1">
                      {gs(data.totalPendienteDeVentasRango)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Por cobrar
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer sticky */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopiarWhatsApp}
            disabled={!data || cargando}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {copiado ? (
              <>
                <Check className="w-3.5 h-3.5" />
                ¡Copiado!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar para WhatsApp
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onVerEnCaja(fecha);
              onCerrar();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#003B73] text-white hover:bg-[#002D59] transition-colors cursor-pointer"
          >
            Ver detalle en Caja
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
