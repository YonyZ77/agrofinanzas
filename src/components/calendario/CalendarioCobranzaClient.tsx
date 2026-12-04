"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  MapPin,
  CheckCircle2,
  ListFilter,
} from "lucide-react";
import type { CuotaProgramada, ResumenCalendario } from "@/services/calendario.service";
import { RegistrarCobroModal } from "@/components/cobranzas/RegistrarCobroModal";

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function construirUrlWhatsapp(item: CuotaProgramada): string | null {
  const tel = item.clienteTelefono?.split("/")[0]?.replace(/[^\d]/g, "") || "";
  if (!tel) return null;
  const numeroPy = tel.startsWith("0") ? `595${tel.slice(1)}` : tel;

  const estadoTexto =
    item.diasDiferencia < 0
      ? `vencida hace ${Math.abs(item.diasDiferencia)} dia(s)`
      : item.diasDiferencia === 0
      ? "que vence hoy"
      : `con vencimiento el ${item.fechaVencimientoIso}`;

  const mensaje = `Hola ${item.clienteNombre}, te saludamos de FinanPy. Te recordamos tu cuota ${item.cuotaNumero}/${item.totalCuotas} por "${item.concepto}" (${gs(item.montoCuota)}) ${estadoTexto}. Muchas gracias!`;

  return `https://wa.me/${numeroPy}?text=${encodeURIComponent(mensaje)}`;
}

export function CalendarioCobranzaClient({
  resumen,
}: {
  resumen: ResumenCalendario;
}) {
  const [vista, setVista] = useState<"agenda" | "calendario">("agenda");
  const [filtroAgenda, setFiltroAgenda] = useState<"HOY" | "ATRASADO" | "PROXIMO">(
    resumen.hoy.length > 0 ? "HOY" : "ATRASADO"
  );

  // Estado del calendario mensual
  const [anioActual, setAnioActual] = useState(() =>
    Number(resumen.hoyIso.split("-")[0])
  );
  const [mesActual, setMesActual] = useState(
    () => Number(resumen.hoyIso.split("-")[1]) - 1
  );
  const [diaSeleccionado, setDiaSeleccionado] = useState<string>(resumen.hoyIso);

  // Agrupar cuotas por fecha YYYY-MM-DD para pintar puntos en el calendario
  const mapaPorFecha = useMemo(() => {
    const map = new Map<string, CuotaProgramada[]>();
    for (const item of resumen.todasProgramadas) {
      const lista = map.get(item.fechaVencimientoIso) || [];
      lista.push(item);
      map.set(item.fechaVencimientoIso, lista);
    }
    return map;
  }, [resumen.todasProgramadas]);

  // Construir celdas del mes (Lunes a Domingo)
  const celdasMes = useMemo(() => {
    const primerDia = new Date(Date.UTC(anioActual, mesActual, 1));
    const ultimoDia = new Date(Date.UTC(anioActual, mesActual + 1, 0));
    const totalDias = ultimoDia.getUTCDate();

    // Convertir Sunday=0..Saturday=6 a Monday=0..Sunday=6
    const offsetInicio = (primerDia.getUTCDay() + 6) % 7;

    const celdas: Array<{ fechaIso: string | null; diaNumero: number | null }> = [];
    for (let i = 0; i < offsetInicio; i++) {
      celdas.push({ fechaIso: null, diaNumero: null });
    }
    for (let d = 1; d <= totalDias; d++) {
      const mm = String(mesActual + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      celdas.push({ fechaIso: `${anioActual}-${mm}-${dd}`, diaNumero: d });
    }
    return celdas;
  }, [anioActual, mesActual]);

  const cambiarMes = (delta: number) => {
    const nuevaFecha = new Date(Date.UTC(anioActual, mesActual + delta, 1));
    setAnioActual(nuevaFecha.getUTCFullYear());
    setMesActual(nuevaFecha.getUTCMonth());
  };

  const listaAgendaActual =
    filtroAgenda === "HOY"
      ? resumen.hoy
      : filtroAgenda === "ATRASADO"
      ? resumen.atrasados
      : resumen.proximos7Dias;

  const cuotasDiaSeleccionado = mapaPorFecha.get(diaSeleccionado) || [];

  return (
    <div className="space-y-5">
      {/* Encabezado + Switch de Vista */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Calendario y Alertas de Cobro
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Vencimientos de cuotas, clientes en mora y ruta diaria de cobranza
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setVista("agenda")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              vista === "agenda"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ListFilter className="w-3.5 h-3.5 text-emerald-600" />
            Alertas y Ruta
          </button>
          <button
            type="button"
            onClick={() => setVista("calendario")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              vista === "calendario"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5 text-blue-600" />
            Calendario Mensual
          </button>
        </div>
      </div>

      {/* 3 Tarjetas de Alerta Tactiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setVista("agenda");
            setFiltroAgenda("ATRASADO");
          }}
          className={`p-4 rounded-xl border text-left transition-all ${
            vista === "agenda" && filtroAgenda === "ATRASADO"
              ? "bg-rose-50/90 border-rose-400 ring-2 ring-rose-500/20"
              : "bg-white border-slate-200 hover:border-rose-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Cuotas Atrasadas</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-rose-800">
            {gs(resumen.totales.montoAtrasado)}
          </p>
          <p className="mt-0.5 text-xs text-rose-600 font-medium">
            {resumen.atrasados.length} cliente(s) con vencimiento pasado
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setVista("agenda");
            setFiltroAgenda("HOY");
          }}
          className={`p-4 rounded-xl border text-left transition-all ${
            vista === "agenda" && filtroAgenda === "HOY"
              ? "bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-500/20"
              : "bg-white border-slate-200 hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Vencen Hoy</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-emerald-800">
            {gs(resumen.totales.montoHoy)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700 font-medium">
            {resumen.hoy.length} cobro(s) programados hoy
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setVista("agenda");
            setFiltroAgenda("PROXIMO");
          }}
          className={`p-4 rounded-xl border text-left transition-all ${
            vista === "agenda" && filtroAgenda === "PROXIMO"
              ? "bg-blue-50/90 border-blue-400 ring-2 ring-blue-500/20"
              : "bg-white border-slate-200 hover:border-blue-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-blue-700">
            <span>Proximos 7 Dias</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
            {gs(resumen.totales.montoProximos7Dias)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-medium">
            {resumen.proximos7Dias.length} vencimiento(s) esta semana
          </p>
        </button>
      </div>

      {/* ========================================================= */}
      {/* VISTA 1: AGENDA DE ALERTAS Y RUTA DE COBRO                */}
      {/* ========================================================= */}
      {vista === "agenda" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-slate-800">
              {filtroAgenda === "ATRASADO" &&
                `Clientes con Cuotas Atrasadas (${resumen.atrasados.length})`}
              {filtroAgenda === "HOY" &&
                `Cobros Programados para Hoy (${resumen.hoy.length})`}
              {filtroAgenda === "PROXIMO" &&
                `Proximos Vencimientos en 7 Dias (${resumen.proximos7Dias.length})`}
            </h2>
          </div>

          {listaAgendaActual.length === 0 ? (
            <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">
                No hay cuotas pendientes en esta categoria
              </p>
              <p className="text-xs text-slate-400">
                Selecciona otra tarjeta arriba o cambia a la vista de Calendario Mensual.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {listaAgendaActual.map((item) => {
                const waUrl = construirUrlWhatsapp(item);
                const atrasoDias = Math.abs(item.diasDiferencia);

                return (
                  <div
                    key={`${item.cobranzaId}-${item.cuotaNumero}`}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/clientes/${item.clienteId}`}
                          className="font-bold text-slate-900 text-sm hover:text-emerald-700 block truncate"
                        >
                          {item.clienteNombre}
                        </Link>
                        <p className="text-xs font-medium text-slate-700 truncate mt-0.5">
                          {item.concepto} •{" "}
                          <span className="text-slate-500">
                            Cuota {item.cuotaNumero}/{item.totalCuotas} ({item.modalidad})
                          </span>
                        </p>
                        {item.clienteDireccion && (
                          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.clienteDireccion}</span>
                          </p>
                        )}
                      </div>

                      {item.diasDiferencia < 0 ? (
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-rose-100 text-rose-800 rounded-full shrink-0">
                          Atraso {atrasoDias}d
                        </span>
                      ) : item.diasDiferencia === 0 ? (
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-emerald-100 text-emerald-800 rounded-full shrink-0">
                          Hoy
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-100 text-blue-800 rounded-full shrink-0">
                          En {item.diasDiferencia}d
                        </span>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-slate-400 block">
                          Cuota ({item.fechaVencimientoIso})
                        </span>
                        <span className="text-base font-bold text-slate-900">
                          {gs(item.montoCuota)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Enviar recordatorio por WhatsApp"
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Avisar</span>
                          </a>
                        )}

                        <RegistrarCobroModal
                          cobranzaId={item.cobranzaId}
                          clienteNombre={item.clienteNombre}
                          concepto={item.concepto}
                          saldoPendiente={item.saldoPendiente}
                          cuotaSugerida={item.montoCuota}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* VISTA 2: CALENDARIO MENSUAL INTERACTIVO                   */}
      {/* ========================================================= */}
      {vista === "calendario" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Cuadricula del Mes */}
          <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {MESES_ES[mesActual]} {anioActual}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => cambiarMes(-1)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const [y, m] = resumen.hoyIso.split("-").map(Number);
                    setAnioActual(y);
                    setMesActual(m - 1);
                    setDiaSeleccionado(resumen.hoyIso);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cabecera Dias */}
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 uppercase mb-2">
              {DIAS_CORTOS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Dias del Mes */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {celdasMes.map((celda, idx) => {
                if (!celda.fechaIso || !celda.diaNumero) {
                  return <div key={`empty-${idx}`} className="h-12 sm:h-16" />;
                }

                const itemsDia = mapaPorFecha.get(celda.fechaIso) || [];
                const esHoy = celda.fechaIso === resumen.hoyIso;
                const esSeleccionado = celda.fechaIso === diaSeleccionado;
                const tieneAtrasados = itemsDia.some((i) => i.diasDiferencia < 0);

                return (
                  <button
                    key={celda.fechaIso}
                    type="button"
                    onClick={() => setDiaSeleccionado(celda.fechaIso!)}
                    className={`h-12 sm:h-16 rounded-xl border p-1.5 flex flex-col items-center justify-between transition-all ${
                      esSeleccionado
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : esHoy
                        ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                        : "bg-white border-slate-100 hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <span className="text-xs font-bold">{celda.diaNumero}</span>

                    {itemsDia.length > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold leading-tight ${
                          esSeleccionado
                            ? "bg-emerald-500 text-white"
                            : tieneAtrasados
                            ? "bg-rose-100 text-rose-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {itemsDia.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detalle del Dia Seleccionado */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase block">
                Cobros del dia seleccionado
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {diaSeleccionado} ({cuotasDiaSeleccionado.length})
              </h3>
            </div>

            {cuotasDiaSeleccionado.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No hay vencimientos programados para esta fecha.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {cuotasDiaSeleccionado.map((item) => {
                  const waUrl = construirUrlWhatsapp(item);
                  return (
                    <div
                      key={`cal-${item.cobranzaId}`}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/clientes/${item.clienteId}`}
                          className="text-xs font-bold text-slate-900 hover:text-emerald-700 block truncate"
                        >
                          {item.clienteNombre}
                        </Link>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.concepto} • Cuota {item.cuotaNumero}/{item.totalCuotas}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-bold text-emerald-700">
                          {gs(item.montoCuota)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <RegistrarCobroModal
                            cobranzaId={item.cobranzaId}
                            clienteNombre={item.clienteNombre}
                            concepto={item.concepto}
                            saldoPendiente={item.saldoPendiente}
                            cuotaSugerida={item.montoCuota}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}