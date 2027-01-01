"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  TrendingUp,
  PieChart as PieIcon,
  Award,
  BarChart3,
  Receipt,
  Banknote,
  Filter,
  Search,
  Wallet,
  Calendar,
  ShoppingBag,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import type { ReporteFinanciero } from "@/services/reporte.service";
import { ExportarCsvButton } from "./ExportarCsvButton";
import { MontoPrivado } from "@/components/ui/MontoPrivado";
import { ExportarPdfButton } from "./ExportarPdfButton";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { InformeFinalDiaModal } from "./InformeFinalDiaModal";
import { SelectorPeriodoModal } from "./SelectorPeriodoModal";

function BadgeComparacion({
  actual,
  anterior,
  dias,
  onDark = false,
}: {
  actual: number;
  anterior: number;
  dias: number;
  onDark?: boolean;
}) {
  if (anterior === 0 && actual === 0) {
    return (
      <span
        className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
          onDark
            ? "bg-white/15 text-blue-100"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        = Sin cambios vs. {dias}d previos
      </span>
    );
  }
  if (anterior === 0) {
    return (
      <span
        className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
          onDark
            ? "bg-emerald-400/25 text-emerald-100"
            : "bg-emerald-50 text-emerald-700"
        }`}
      >
        ▲ Nuevo vs. {dias}d previos
      </span>
    );
  }
  const pct = Math.round(((actual - anterior) / anterior) * 100);
  if (pct === 0) {
    return (
      <span
        className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
          onDark
            ? "bg-white/15 text-blue-100"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        = 0% vs. {dias}d previos
      </span>
    );
  }
  const subio = pct > 0;
  return (
    <span
      className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
        onDark
          ? subio
            ? "bg-emerald-400/25 text-emerald-100"
            : "bg-amber-400/25 text-amber-100"
          : subio
          ? "bg-emerald-50 text-emerald-700"
          : "bg-amber-50 text-amber-700"
      }`}
    >
      {subio ? `▲ +${pct}%` : `▼ ${pct}%`} vs. {dias}d previos
    </span>
  );
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function gsCorto(valor: number) {
  if (valor >= 1_000_000) return `${(valor / 1_000_000).toFixed(1)}M`;
  if (valor >= 1_000) return `${Math.round(valor / 1_000)}k`;
  return String(valor);
}

// Formatea Date o string ISO ("2026-12-09" o timestamp) a "9/12/2026"
function formatearFechaParaguay(fecha: Date | string) {
  if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return new Date(`${fecha}T12:00:00.000Z`).toLocaleDateString("es-PY", {
      timeZone: "America/Asuncion",
    });
  }
  return new Date(fecha).toLocaleDateString("es-PY", {
    timeZone: "America/Asuncion",
  });
}

// Input de fecha unificado que siempre muestra DD/MM/YYYY al usuario
// pero trabaja internamente con YYYY-MM-DD y abre el calendario nativo al tocarlo
function InputFechaParaguay({
  label,
  name,
  valueIso,
  onChangeIso,
}: {
  label: string;
  name: string;
  valueIso: string;
  onChangeIso: (nuevoIso: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
        {label}
      </label>
      <div className="relative flex items-center justify-between gap-2 px-3 py-2 min-w-[145px] text-sm bg-white border border-slate-300 rounded-xl focus-within:ring-2 focus-within:ring-[#0058A8]">
        <span className="font-medium text-slate-800 select-none">
          {valueIso ? formatearFechaParaguay(valueIso) : "--/--/----"}
        </span>
        <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
        <input
          type="date"
          name={name}
          value={valueIso}
          onChange={(e) => onChangeIso(e.target.value)}
          onClick={(e) => {
            if ("showPicker" in e.currentTarget) {
              try {
                e.currentTarget.showPicker();
              } catch {}
            }
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}

export function ReportesDashboardClient({
  reporte,
  hoyIso,
  primerDiaMesIso,
}: {
  reporte: ReporteFinanciero;
  hoyIso: string;
  primerDiaMesIso: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const tabParam = searchParams.get("tab");
  const initialTab =
    tabParam === "productos" || tabParam === "caja" ? tabParam : "analytics";

  const [tab, setTab] = useState<"analytics" | "productos" | "caja">(initialTab);
  const [vistaCaja, setVistaCaja] = useState<"ventas" | "cobros">("ventas");
  const [desde, setDesde] = useState(reporte.rango.desde);
  const [hasta, setHasta] = useState(reporte.rango.hasta);
  const [filtroProducto, setFiltroProducto] = useState("");
  const [modalInformeDia, setModalInformeDia] = useState(false);
  const [compararAnterior, setCompararAnterior] = useState(true);
  const [ordenProducto, setOrdenProducto] = useState<
    "producto" | "cantidadVendida" | "ingresosTotales" | "costoTotal" | "gananciaTotal"
  >("ingresosTotales");
  const [ordenDir, setOrdenDir] = useState<"asc" | "desc">("desc");
  const [filasPorPagina, setFilasPorPagina] = useState(5);
  const [paginaActual, setPaginaActual] = useState(1);

  const actualizarQuery = (
    nuevoDesde: string,
    nuevoHasta: string,
    nuevaTab: "analytics" | "productos" | "caja" = tab
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("desde", nuevoDesde);
    params.set("hasta", nuevoHasta);
    params.set("tab", nuevaTab);

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const handleCambiarTab = (nuevaTab: "analytics" | "productos" | "caja") => {
    setTab(nuevaTab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nuevaTab);
    window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
  };

  const handleAplicarFiltro = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    actualizarQuery(desde, hasta, tab);
  };

  const handleRangoRapido = (nuevoDesde: string, nuevoHasta: string) => {
    setDesde(nuevoDesde);
    setHasta(nuevoHasta);
    actualizarQuery(nuevoDesde, nuevoHasta, tab);
  };

  const productosFiltrados = reporte.topProductos
    .filter((p) =>
      p.producto.toLowerCase().includes(filtroProducto.toLowerCase())
    )
    .sort((a, b) => {
      const factor = ordenDir === "asc" ? 1 : -1;
      if (ordenProducto === "producto") {
        return a.producto.localeCompare(b.producto, "es") * factor;
      }
      return (a[ordenProducto] - b[ordenProducto]) * factor;
    });

  const totalPaginasProductos = Math.max(
    1,
    Math.ceil(productosFiltrados.length / filasPorPagina)
  );
  const paginaSegura = Math.min(paginaActual, totalPaginasProductos);
  const indiceInicio = (paginaSegura - 1) * filasPorPagina;
  const productosPaginados = productosFiltrados.slice(
    indiceInicio,
    indiceInicio + filasPorPagina
  );

  const handleOrdenarProducto = (
    col: "producto" | "cantidadVendida" | "ingresosTotales" | "costoTotal" | "gananciaTotal"
  ) => {
    if (ordenProducto === col) {
      setOrdenDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setOrdenProducto(col);
      setOrdenDir(col === "producto" ? "asc" : "desc");
    }
    setPaginaActual(1);
  };

  const dataMensual = reporte.flujoMensual.map((m) => ({
    mes: m.mes,
    Vendido: m.totalVendido,
    Cobrado: m.totalCobrado,
    Ganancia: m.gananciaNetaMes,
  }));

  const dataDias = reporte.porDiaSemana.map((d) => ({
    dia: d.diaNombre.slice(0, 3),
    diaCompleto: d.diaNombre,
    Recaudado: d.totalCobrado,
    Pagos: d.cantidadCobros,
  }));

  const maxDia = Math.max(...dataDias.map((d) => d.Recaudado), 1);

  const dataComparativaRango = [
    {
      categoria: "Ventas del Periodo",
      Monto: reporte.rango.totalVendidoRango,
      color: "#003B73",
    },
    {
      categoria: "Cobros en Caja",
      Monto: reporte.rango.totalCobradoRango,
      color: "#47B527",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Encabezado con Paleta Oficial Agrofinanzas */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        style={{
          background:
            "linear-gradient(120deg, #003B73 0%, #0058A8 50%, #006B3C 85%, #128A2A 100%)",
        }}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Reportes y Analytics
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90">
            Visualiza ingresos, rentabilidad por articulo y cuadre diario de caja
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Selector de Pestanas */}
          <div className="inline-flex p-1 bg-white/15 backdrop-blur-xs border border-white/20 rounded-xl">
            <button
              type="button"
              onClick={() => handleCambiarTab("analytics")}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                tab === "analytics"
                  ? "bg-white text-[#003B73] shadow-sm"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <BarChart3
                className={`w-3.5 h-3.5 ${
                  tab === "analytics" ? "text-[#006B3C]" : "text-[#47B527]"
                }`}
              />
              Resumen Visual
            </button>
            <button
              type="button"
              onClick={() => handleCambiarTab("productos")}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                tab === "productos"
                  ? "bg-white text-[#003B73] shadow-sm"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <Award
                className={`w-3.5 h-3.5 ${
                  tab === "productos" ? "text-amber-600" : "text-amber-300"
                }`}
              />
              Productos
            </button>
            <button
              type="button"
              onClick={() => handleCambiarTab("caja")}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                tab === "caja"
                  ? "bg-white text-[#003B73] shadow-sm"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <Wallet
                className={`w-3.5 h-3.5 ${
                  tab === "caja" ? "text-[#0058A8]" : "text-blue-200"
                }`}
              />
              Cierre de Caja
            </button>
          </div>
        </div>
      </div>

      {/* Barra superior estilo PedidosYa: selector de período + Informe final del día + comparar período */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SelectorPeriodoModal
            desde={desde}
            hasta={hasta}
            hoyIso={hoyIso}
            primerDiaMesIso={primerDiaMesIso}
            onAplicar={(nuevoDesde, nuevoHasta) => {
              setDesde(nuevoDesde);
              setHasta(nuevoHasta);
              actualizarQuery(nuevoDesde, nuevoHasta, tab);
            }}
          />

          <button
            type="button"
            onClick={() => setModalInformeDia(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-emerald-600/30 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <FileBarChart2 className="w-3.5 h-3.5 text-emerald-700" />
            Informe final del día
          </button>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <button
            type="button"
            role="switch"
            aria-checked={compararAnterior}
            onClick={() => setCompararAnterior((prev) => !prev)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              compararAnterior ? "bg-[#0058A8]" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                compararAnterior ? "translate-x-4.5" : "translate-x-0.5"
              }`}
            />
          </button>
          <span className="inline-flex items-center gap-1">
            Compara con el período anterior
            <InfoTooltip
              titulo="Comparar con el período anterior"
              texto={`Compara los cobros y ventas del rango elegido (${reporte.comparacionAnterior.dias} día${reporte.comparacionAnterior.dias === 1 ? "" : "s"}) contra el período inmediatamente anterior de la misma duración.`}
              align="right"
            />
          </span>
        </label>
      </div>

      {/* PESTANA 1: RESUMEN VISUAL Y GRAFICOS INTERACTIVOS */}
      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span className="inline-flex items-center gap-1">
                  Ganancia Neta Total
                  <InfoTooltip
                    titulo="Ganancia Neta Total"
                    texto="Diferencia entre el precio de venta y el costo (incluyendo flete e instalación) de las ventas que tienen costo cargado."
                    align="left"
                  />
                </span>
                <TrendingUp className="w-4 h-4 text-[#128A2A]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#006B3C]">
                <MontoPrivado
                  valorFormateado={gs(reporte.kpisGlobales.gananciaNetaHistorica)}
                />
              </p>
              <p className="mt-1 text-xs text-slate-500 inline-flex items-center gap-1">
                Margen bruto:{" "}
                <strong>{reporte.kpisGlobales.margenGlobalPorcentaje}%</strong>
                <InfoTooltip
                  titulo="Margen bruto"
                  texto="Porcentaje que representa la ganancia sobre el total vendido en operaciones con costo registrado."
                  align="left"
                />
              </p>
              {compararAnterior && (
                <div className="block">
                  <BadgeComparacion
                    actual={reporte.rango.posiblesGananciasRango}
                    anterior={reporte.comparacionAnterior.posiblesGanancias}
                    dias={reporte.comparacionAnterior.dias}
                  />
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span className="inline-flex items-center gap-1">
                  Recuperacion de Cartera
                  <InfoTooltip
                    titulo="Recuperación de Cartera"
                    texto="Porcentaje del total vendido históricamente que ya se cobró. Lo restante es el saldo por cobrar en cuotas."
                    align="center"
                  />
                </span>
                <PieIcon className="w-4 h-4 text-[#0058A8]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {reporte.kpisGlobales.tasaRecuperacionGlobal}%
              </p>
              <p className="mt-1 text-xs text-slate-500 inline-flex items-center gap-1">
                Por cobrar:{" "}
                <MontoPrivado
                  valorFormateado={gs(reporte.kpisGlobales.saldoPendienteGlobal)}
                  mascara="Gs. ******"
                />
                <InfoTooltip
                  titulo="Saldo por cobrar"
                  texto="Suma total de cuotas o saldos pendientes que los clientes todavía deben pagar."
                  align="center"
                />
              </p>
              {compararAnterior && (
                <div className="block">
                  <BadgeComparacion
                    actual={reporte.rango.totalVendidoRango}
                    anterior={reporte.comparacionAnterior.totalVendido}
                    dias={reporte.comparacionAnterior.dias}
                  />
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span className="inline-flex items-center gap-1">
                  Venta / Cuota Promedio
                  <InfoTooltip
                    titulo="Venta / Cuota Promedio"
                    texto="Ticket promedio por venta total realizada y monto promedio recibido en cada cobro o cuota."
                    align="center"
                  />
                </span>
                <BarChart3 className="w-4 h-4 text-[#0058A8]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                <MontoPrivado
                  valorFormateado={gs(reporte.kpisGlobales.ticketPromedioVenta)}
                />
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cuota media:{" "}
                <MontoPrivado
                  valorFormateado={gs(reporte.kpisGlobales.ticketPromedioCobro)}
                  mascara="Gs. ******"
                />
              </p>
              {compararAnterior && (
                <div className="block">
                  <BadgeComparacion
                    actual={
                      reporte.rango.cantidadVentasRango > 0
                        ? Math.round(
                            reporte.rango.totalVendidoRango /
                              reporte.rango.cantidadVentasRango
                          )
                        : 0
                    }
                    anterior={reporte.comparacionAnterior.ticketPromedioVenta}
                    dias={reporte.comparacionAnterior.dias}
                  />
                </div>
              )}
            </div>

            <div
              onClick={() => handleCambiarTab("caja")}
              className="text-white p-5 rounded-2xl border border-[#002D59] shadow-sm cursor-pointer hover:opacity-95 transition-opacity"
              style={{
                background:
                  "linear-gradient(135deg, #003B73 0%, #0058A8 58%, #128A2A 100%)",
              }}
            >
              <div className="flex items-center justify-between text-blue-100 text-xs font-semibold uppercase">
                <span className="inline-flex items-center gap-1">
                  Caja Periodo Seleccionado
                  <InfoTooltip
                    titulo="Caja del Período"
                    texto="Total de dinero efectivamente cobrado entre las fechas elegidas, sumando cuotas nuevas, cuotas viejas y cargos extra."
                    align="right"
                    iconClassName="text-blue-200 hover:text-white"
                  />
                </span>
                <Banknote className="w-4 h-4 text-[#47B527]" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                <MontoPrivado
                  valorFormateado={gs(reporte.rango.totalCobradoRango)}
                />
              </p>
              <p className="mt-1 text-xs text-[#47B527] font-medium">
                {reporte.rango.cantidadPagosRango} recibos • Clic para auditar
              </p>
              {compararAnterior && (
                <div className="block">
                  <BadgeComparacion
                    actual={reporte.rango.totalCobradoRango}
                    anterior={reporte.comparacionAnterior.totalCobrado}
                    dias={reporte.comparacionAnterior.dias}
                    onDark
                  />
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  {reporte.granularidadFlujo === "dia"
                    ? "Evolucion Diaria: Vendido vs. Cobrado"
                    : reporte.granularidadFlujo === "anio"
                    ? "Evolucion Anual: Vendido vs. Cobrado"
                    : "Evolucion Mensual: Vendido vs. Cobrado"}
                  <InfoTooltip
                    titulo={
                      reporte.granularidadFlujo === "dia"
                        ? "Evolución Diaria"
                        : reporte.granularidadFlujo === "anio"
                        ? "Evolución Anual"
                        : "Evolución Mensual"
                    }
                    texto={
                      reporte.granularidadFlujo === "dia"
                        ? "Barra azul: monto vendido ese día (incluye crédito). Barra verde: dinero real cobrado ese día. Se ajusta automáticamente al rango de fechas elegido."
                        : reporte.granularidadFlujo === "anio"
                        ? "Barra azul: monto total vendido en el año (incluye crédito). Barra verde: dinero real cobrado ese año. Se ajusta automáticamente al rango de años elegido."
                        : "Barra azul: monto total vendido en el mes (incluye crédito). Barra verde: dinero real cobrado ese mes. Se ajusta automáticamente al rango de fechas elegido."
                    }
                    align="left"
                  />
                </h2>
                <p className="text-xs text-slate-500">
                  {formatearFechaParaguay(reporte.rango.desde)} al{" "}
                  {formatearFechaParaguay(reporte.rango.hasta)} • Pasa el cursor o
                  toca una barra para ver el detalle
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-[#003B73] inline-block" />
                  Vendido
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-[#47B527] inline-block" />
                  Cobrado
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dataMensual} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="mes"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={gsCorto}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => gs(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="Vendido" fill="#003B73" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Cobrado" fill="#47B527" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="font-semibold text-slate-900 mb-1 inline-flex items-center gap-1.5">
                Mejores Dias para Cobrar en la Calle
                <InfoTooltip
                  titulo="Mejores días para cobrar"
                  texto="Muestra en qué días de la semana históricamente se recauda más dinero en cuotas. La barra verde marca el mejor día."
                  align="left"
                />
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Recaudacion historica acumulada segun el dia de la semana
              </p>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataDias} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="dia"
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={gsCorto}
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      formatter={(value) => gs(Number(value ?? 0))}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload?.diaCompleto || ""
                      }
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="Recaudado" radius={[6, 6, 0, 0]}>
                      {dataDias.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={entry.Recaudado === maxDia ? "#47B527" : "#0058A8"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 mb-1 inline-flex items-center gap-1.5">
                  Planes de Pago Preferidos
                  <InfoTooltip
                    titulo="Planes de pago"
                    texto="Distribución de ventas según la frecuencia de cobro elegida (diario, semanal, quincenal o mensual)."
                    align="left"
                  />
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Proporcion de creditos activos e historicos por frecuencia
                </p>

                <div className="space-y-4">
                  {reporte.porModalidad.map((mod) => (
                    <div key={mod.modalidad} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {mod.modalidad}{" "}
                          <span className="text-slate-400 font-normal">
                            ({mod.cantidadCreditos.toLocaleString("es-PY")} ventas)
                          </span>
                        </span>
                        <span className="font-bold text-slate-900">
                          <MontoPrivado
                            valorFormateado={gs(mod.montoTotal)}
                            mascara="Gs. ******"
                          />{" "}
                          ({mod.porcentajeCartera}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-2.5 rounded-full"
                          style={{
                            width: `${Math.max(3, mod.porcentajeCartera)}%`,
                            background:
                              "linear-gradient(90deg, #003B73 0%, #0058A8 40%, #00A37E 72%, #47B527 100%)",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 text-xs text-slate-600 flex items-center justify-between">
                <span>Total colocado historico:</span>
                <strong className="text-[#003B73] text-sm">
                  <MontoPrivado
                    valorFormateado={gs(reporte.kpisGlobales.totalVentasHistoricas)}
                  />
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTANA 2: RANKING DE PRODUCTOS Y MARGENES */}
      {tab === "productos" && (() => {
        const COLORS_PRODUCTOS = [
          "#003B73",
          "#0058A8",
          "#269E68",
          "#47B527",
          "#F59E0B",
          "#94A3B8",
        ];
        const top10 = productosFiltrados.slice(0, 10).map((p) => ({
          nombre: p.producto.length > 22 ? `${p.producto.slice(0, 20)}…` : p.producto,
          nombreCompleto: p.producto,
          Vendido: p.ingresosTotales,
          Ganancia: p.gananciaTotal,
        }));
        const top5 = productosFiltrados.slice(0, 5);
        const otrosVentas = productosFiltrados
          .slice(5)
          .reduce((acc, p) => acc + p.ingresosTotales, 0);
        const dataDona = [
          ...top5.map((p) => ({
            name: p.producto,
            value: p.ingresosTotales,
          })),
          ...(otrosVentas > 0 ? [{ name: "Otros", value: otrosVentas }] : []),
        ];
        const productoTop: (typeof productosFiltrados)[number] | null =
          productosFiltrados[0] ?? null;
        const productoMayorMargen = productosFiltrados.reduce<
          (typeof productosFiltrados)[number] | null
        >(
          (best, curr) =>
            !best || curr.margenPorcentaje > best.margenPorcentaje ? curr : best,
          null
        );
        const unidadesTotales = productosFiltrados.reduce(
          (acc, p) => acc + p.cantidadVendida,
          0
        );
        const maxMargen = Math.max(
          1,
          ...productosFiltrados.map((p) => p.margenPorcentaje)
        );

        return (
          <div className="space-y-4">
            {/* 3 Mini KPIs de Productos */}
            {productosFiltrados.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#003B73]" />
                    #1 en Facturación
                  </span>
                  <p className="mt-1.5 text-base font-bold text-[#003B73] truncate" title={productoTop?.producto}>
                    {productoTop?.producto || "—"}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {productoTop ? `${gs(productoTop.ingresosTotales)} · ${productoTop.cantidadVendida} u.` : ""}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    Mayor Margen
                  </span>
                  <p className="mt-1.5 text-base font-bold text-emerald-700 truncate" title={productoMayorMargen?.producto}>
                    {productoMayorMargen?.producto || "—"}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {productoMayorMargen ? `${productoMayorMargen.margenPorcentaje}% margen · ${gs(productoMayorMargen.gananciaTotal)}` : ""}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-[#269E68]" />
                    Unidades Vendidas
                  </span>
                  <p className="mt-1.5 text-2xl font-bold text-slate-900">
                    {unidadesTotales.toLocaleString("es-PY")}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    En {productosFiltrados.length} artículo(s) distintos
                  </p>
                </div>
              </div>
            )}

            {/* Gráficos: Top 10 Barras Horizontales + Participación Dona */}
            {productosFiltrados.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Top {top10.length}: Facturación vs. Ganancia Neta
                      </h3>
                      <p className="text-xs text-slate-500">
                        Comparativa directa de ingresos y utilidad por artículo
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#003B73] inline-block" />
                        Vendido
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#47B527] inline-block" />
                        Ganancia
                      </span>
                    </div>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={top10}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                        <XAxis
                          type="number"
                          tickFormatter={gsCorto}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="nombre"
                          tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
                          axisLine={false}
                          tickLine={false}
                          width={120}
                        />
                        <Tooltip
                          formatter={(value) => gs(Number(value ?? 0))}
                          labelFormatter={(_, payload) =>
                            payload?.[0]?.payload?.nombreCompleto ?? ""
                          }
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="Vendido" fill="#003B73" radius={[0, 5, 5, 0]} barSize={10} />
                        <Bar dataKey="Ganancia" fill="#47B527" radius={[0, 5, 5, 0]} barSize={10} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
                  <div className="mb-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Participación en Ventas
                    </h3>
                    <p className="text-xs text-slate-500">
                      Top 5 artículos frente al resto
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dataDona}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="48%"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {dataDona.map((_, idx) => (
                            <Cell
                              key={`pie-${idx}`}
                              fill={COLORS_PRODUCTOS[idx % COLORS_PRODUCTOS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => gs(Number(value ?? 0))}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "11px" }}
                          formatter={(value) =>
                            typeof value === "string" && value.length > 22
                              ? `${value.slice(0, 20)}…`
                              : value
                          }
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* Tabla detallada con buscador y barra visual de margen */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    Articulos con Mayor Facturacion y Ganancia
                    <InfoTooltip
                      titulo="Ranking de artículos"
                      texto="Haz clic en cualquier columna para reordenar el ranking por nombre, unidades, total vendido, costo o ganancia neta."
                      align="left"
                    />
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ordena por columna y navega con la paginacion inferior
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filtroProducto}
                    onChange={(e) => {
                      setFiltroProducto(e.target.value);
                      setPaginaActual(1);
                    }}
                    placeholder="Filtrar articulo..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleOrdenarProducto("producto")}
                          className="inline-flex items-center gap-1 hover:text-[#003B73] cursor-pointer"
                        >
                          Producto
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleOrdenarProducto("cantidadVendida")}
                          className="inline-flex items-center gap-1 hover:text-[#003B73] cursor-pointer"
                        >
                          Unidades
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOrdenarProducto("ingresosTotales")}
                          className="inline-flex items-center gap-1 hover:text-[#003B73] cursor-pointer"
                        >
                          Total Vendido
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOrdenarProducto("costoTotal")}
                          className="inline-flex items-center gap-1 hover:text-[#003B73] cursor-pointer"
                        >
                          Costo Total
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOrdenarProducto("gananciaTotal")}
                          className="inline-flex items-center gap-1 hover:text-[#003B73] cursor-pointer"
                        >
                          Ganancia Neta
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {productosPaginados.map((prod, idx) => (
                      <tr key={prod.producto} className="hover:bg-[#D9E4EC]/25">
                        <td className="py-3 px-4 text-xs font-bold text-slate-400">
                          {indiceInicio + idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {prod.producto}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2.5 py-0.5 text-xs font-semibold bg-blue-50 text-[#0058A8] rounded-full">
                            {prod.cantidadVendida}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-medium text-slate-800 whitespace-nowrap">
                          {gs(prod.ingresosTotales)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                          {gs(prod.costoTotal)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="text-xs font-bold text-[#006B3C] block">
                            {gs(prod.gananciaTotal)}
                          </span>
                          <div className="flex items-center justify-end gap-1.5 mt-0.5">
                            <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#47B527]"
                                style={{ width: `${Math.min(100, Math.round((prod.margenPorcentaje / maxMargen) * 100))}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {prod.margenPorcentaje}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Paginación estilo PedidosYa */}
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-end gap-4 text-xs text-slate-600">
                <label className="inline-flex items-center gap-2">
                  <span>Filas por página</span>
                  <select
                    value={filasPorPagina}
                    onChange={(e) => {
                      setFilasPorPagina(Number(e.target.value));
                      setPaginaActual(1);
                    }}
                    className="px-2.5 py-1 rounded-full border border-slate-300 bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-[#0058A8] cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </label>

                <span className="font-medium text-slate-700">
                  {productosFiltrados.length === 0
                    ? "0 / 0"
                    : `${indiceInicio + 1}–${Math.min(
                        indiceInicio + filasPorPagina,
                        productosFiltrados.length
                      )} / ${productosFiltrados.length}`}
                </span>

                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                    disabled={paginaSegura <= 1}
                    className="w-7 h-7 rounded-full border border-slate-300 bg-white inline-flex items-center justify-center hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    aria-label="Página anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPaginaActual((p) =>
                        Math.min(totalPaginasProductos, p + 1)
                      )
                    }
                    disabled={paginaSegura >= totalPaginasProductos}
                    className="w-7 h-7 rounded-full border border-slate-300 bg-white inline-flex items-center justify-center hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    aria-label="Página siguiente"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PESTANA 3: CIERRE DE CAJA (COSTO, VENTA, GANANCIAS Y TOTAL) */}
      {tab === "caja" && (
        <div
          className={`space-y-4 transition-opacity ${
            isPending ? "opacity-60" : "opacity-100"
          }`}
        >
          {/* Barra de Filtros */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-end justify-between gap-4">
            <form onSubmit={handleAplicarFiltro} className="flex flex-wrap items-end gap-3">
              <InputFechaParaguay
                label="Desde"
                name="desde"
                valueIso={desde}
                onChangeIso={setDesde}
              />

              <InputFechaParaguay
                label="Hasta"
                name="hasta"
                valueIso={hasta}
                onChangeIso={setHasta}
              />

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#003B73] text-white rounded-xl hover:bg-[#0058A8] transition-colors disabled:opacity-60"
              >
                <Filter className="w-4 h-4" />
                {isPending ? "Filtrando..." : "Aplicar"}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleRangoRapido(hoyIso, hoyIso)}
                disabled={isPending}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-xl hover:bg-blue-50 hover:text-[#0058A8] disabled:opacity-60"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => handleRangoRapido(primerDiaMesIso, hoyIso)}
                disabled={isPending}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-xl hover:bg-blue-50 hover:text-[#0058A8] disabled:opacity-60"
              >
                Este Mes
              </button>
              <ExportarCsvButton
                cobros={reporte.rango.cobrosDetalle}
                desde={formatearFechaParaguay(reporte.rango.desde).replace(/\//g, "-")}
                hasta={formatearFechaParaguay(reporte.rango.hasta).replace(/\//g, "-")}
              />
              <ExportarPdfButton
                rango={reporte.rango}
                desdeFormateado={formatearFechaParaguay(reporte.rango.desde)}
                hastaFormateado={formatearFechaParaguay(reporte.rango.hasta)}
              />
            </div>
          </div>

          {/* KPIs (Izquierda 2x2) + Grafico Comparativo Ventas vs. Cobros (Derecha) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span className="inline-flex items-center gap-1">
                    Precio Costo
                    <InfoTooltip
                      titulo="Precio Costo"
                      texto="Suma de los costos cargados (mercadería, flete e instalación) de las ventas del período seleccionado."
                      align="left"
                    />
                  </span>
                  <Receipt className="w-4 h-4 text-slate-500" />
                </div>
                <p className="mt-2 text-lg xl:text-xl font-bold text-slate-800">
                  {gs(reporte.rango.totalCostoRango)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {reporte.rango.cantidadVentasSinCostoRango > 0
                    ? `${reporte.rango.cantidadVentasSinCostoRango} venta(s) sin costo`
                    : "Todas las ventas tienen costo"}
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span className="inline-flex items-center gap-1">
                    Precio Venta
                    <InfoTooltip
                      titulo="Precio Venta"
                      texto="Monto total facturado/vendido en el período (incluye ventas al contado y ventas a crédito)."
                      align="center"
                    />
                  </span>
                  <ShoppingBag className="w-4 h-4 text-[#003B73]" />
                </div>
                <p className="mt-2 text-lg xl:text-xl font-bold text-[#003B73]">
                  {gs(reporte.rango.totalVendidoRango)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {reporte.rango.cantidadVentasRango}{" "}
                  {reporte.rango.cantidadVentasRango === 1
                    ? "venta registrada"
                    : "ventas registradas"}
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span className="inline-flex items-center gap-1">
                    Posibles Ganancias
                    <InfoTooltip
                      titulo="Posibles Ganancias"
                      texto="Ganancia estimada (Precio Venta menos Precio Costo) si se cobra el 100% de las ventas del período."
                      align="left"
                    />
                  </span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-lg xl:text-xl font-bold text-emerald-700">
                  {gs(reporte.rango.posiblesGananciasRango)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Venta - Costo (con costo)
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span className="inline-flex items-center gap-1">
                    Total (Cobrado)
                    <InfoTooltip
                      titulo="Total Cobrado"
                      texto="Dinero efectivo real ingresado mediante recibos de cobro en el período (cuotas viejas, entregas nuevas y cargos extra)."
                      align="right"
                    />
                  </span>
                  <Banknote className="w-4 h-4 text-[#128A2A]" />
                </div>
                <p className="mt-2 text-lg xl:text-xl font-bold text-[#006B3C]">
                  {gs(reporte.rango.totalCobradoRango)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {reporte.rango.cantidadPagosRango}{" "}
                  {reporte.rango.cantidadPagosRango === 1 ? "recibo" : "recibos"}{" "}
                  en caja
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-semibold text-slate-900 text-sm">
                    Comparativo Ventas vs. Cobros ({formatearFechaParaguay(reporte.rango.desde)} al{" "}
                    {formatearFechaParaguay(reporte.rango.hasta)})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total colocado en ventas frente al dinero real ingresado en caja
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-3 h-3 rounded bg-[#003B73] inline-block" />
                    Ventas
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-3 h-3 rounded bg-[#47B527] inline-block" />
                    Cobros
                  </span>
                </div>
              </div>

              <div className="h-48 lg:flex-1 lg:min-h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dataComparativaRango}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      tickFormatter={gsCorto}
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="categoria"
                      tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                      width={120}
                    />
                    <Tooltip
                      formatter={(value) => gs(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="Monto" radius={[0, 8, 8, 0]} barSize={32}>
                      {dataComparativaRango.map((entry, idx) => (
                        <Cell key={`comp-${idx}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Tabla Dual: Ventas / Cobros */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setVistaCaja("ventas")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                    vistaCaja === "ventas"
                      ? "bg-white text-[#003B73] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Ventas ({reporte.rango.cantidadVentasRango})
                </button>
                <button
                  type="button"
                  onClick={() => setVistaCaja("cobros")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                    vistaCaja === "cobros"
                      ? "bg-white text-[#006B3C] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Cobros ({reporte.rango.cantidadPagosRango})
                </button>
              </div>

              <span
                className={`text-sm font-bold ${
                  vistaCaja === "ventas" ? "text-[#003B73]" : "text-[#006B3C]"
                }`}
              >
                {vistaCaja === "ventas"
                  ? `Total Vendido: ${gs(reporte.rango.totalVendidoRango)}`
                  : `Total Cobrado: ${gs(reporte.rango.totalCobradoRango)}`}
              </span>
            </div>

            {vistaCaja === "ventas" ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Fecha / Vendedor</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Producto y Plan</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Costo</th>
                      <th className="py-3 px-4 text-right">Total Venta</th>
                      <th className="py-3 px-4 text-right">Ganancia est.</th>
                      <th className="py-3 px-4 text-right">Cobrado / Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {reporte.rango.ventasDetalle.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-500">
                          No hay ventas registradas en estas fechas. Prueba seleccionar otro rango arriba.
                        </td>
                      </tr>
                    ) : (
                      reporte.rango.ventasDetalle.map((venta) => {
                        const esPagado =
                          venta.saldoPendiente === 0 || venta.estado === "PAGADO";
                        const tienePagoParcial =
                          !esPagado && venta.totalPagado > 0;
                        const matchPrefijo = venta.concepto.match(
                          /^(?:Cr[eé]dito|Venta)\s+\d+\s*-\s*\((.+)\)$/i
                        );
                        const nombreLimpio = matchPrefijo
                          ? matchPrefijo[1].trim()
                          : venta.concepto;
                        const esContado =
                          venta.modalidadNombre.toLowerCase().includes("contado");
                        const margenPct =
                          venta.posibleGanancia !== null && venta.precio > 0
                            ? ((venta.posibleGanancia / venta.precio) * 100).toFixed(1)
                            : null;
                        const progresoPct =
                          venta.precio > 0
                            ? Math.min(
                                100,
                                Math.round((venta.totalPagado / venta.precio) * 100)
                              )
                            : 0;

                        return (
                          <tr key={venta.id} className="hover:bg-[#D9E4EC]/25">
                            <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                              <span className="block font-medium text-slate-700">
                                {formatearFechaParaguay(venta.fechaCompra)}
                              </span>
                              {venta.cobrador && (
                                <span className="block text-[11px] text-slate-400">
                                  por {venta.cobrador}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <Link
                                href={`/clientes/${venta.clienteId}`}
                                className="font-medium text-slate-900 hover:text-[#0058A8]"
                              >
                                {venta.clienteNombre}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              <span
                                className="block font-semibold text-slate-800"
                                title={venta.concepto}
                              >
                                {nombreLimpio}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {esContado
                                  ? "Contado"
                                  : `Crédito · ${venta.modalidadNombre}${
                                      venta.cantidadPagos > 1
                                        ? ` · ${venta.cantidadPagos} cuotas`
                                        : ""
                                    }`}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {esPagado ? (
                                <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-[#47B527]/15 text-[#006B3C] rounded-full">
                                  Pagado
                                </span>
                              ) : tienePagoParcial ? (
                                <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#0058A8] rounded-full">
                                  Parcial
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 rounded-full">
                                  Sin pagos
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                              {venta.costo !== null ? gs(venta.costo) : "—"}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-[#003B73] whitespace-nowrap">
                              {gs(venta.precio)}
                            </td>
                            <td className="py-3 px-4 text-right text-xs whitespace-nowrap">
                              {venta.posibleGanancia !== null ? (
                                <>
                                  <span
                                    className={`block font-semibold ${
                                      venta.posibleGanancia >= 0
                                        ? "text-emerald-700"
                                        : "text-rose-600"
                                    }`}
                                  >
                                    {gs(venta.posibleGanancia)}
                                  </span>
                                  {margenPct !== null && (
                                    <span className="block text-[11px] text-slate-400">
                                      {margenPct}% margen
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right text-xs whitespace-nowrap min-w-[155px]">
                              <div className="flex flex-col items-end gap-0.5">
                                <span
                                  className={`font-semibold ${
                                    venta.totalPagado > 0
                                      ? "text-[#006B3C]"
                                      : "text-slate-400"
                                  }`}
                                  title={
                                    venta.pagadoEnRango !== venta.totalPagado
                                      ? `Cobrado en este periodo: ${gs(venta.pagadoEnRango)}`
                                      : "Cobrado en este periodo"
                                  }
                                >
                                  Cobrado: {gs(venta.totalPagado)}
                                </span>
                                {!esPagado && (
                                  <span className="text-[11px] text-amber-700">
                                    Saldo: {gs(venta.saldoPendiente)}
                                  </span>
                                )}
                                <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-0.5">
                                  <div
                                    className={`h-full rounded-full ${
                                      esPagado
                                        ? "bg-[#47B527]"
                                        : tienePagoParcial
                                        ? "bg-[#0058A8]"
                                        : "bg-slate-200"
                                    }`}
                                    style={{ width: `${progresoPct}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Fecha</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Producto</th>
                      <th className="py-3 px-4">Origen</th>
                      <th className="py-3 px-4">Nota</th>
                      <th className="py-3 px-4 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {reporte.rango.cobrosDetalle.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No hay cobros registrados en estas fechas. Prueba seleccionar otro rango arriba.
                        </td>
                      </tr>
                    ) : (
                      reporte.rango.cobrosDetalle.map((cobro) => (
                        <tr key={cobro.id} className="hover:bg-[#D9E4EC]/25">
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {formatearFechaParaguay(cobro.fechaCobro)}
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              href={`/clientes/${cobro.clienteId}`}
                              className="font-medium text-slate-900 hover:text-[#0058A8]"
                            >
                              {cobro.clienteNombre}
                            </Link>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {cobro.concepto}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {cobro.esDeVentaDelRango ? (
                              <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#47B527]/15 text-[#006B3C] rounded-full">
                                Venta del periodo
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#0058A8] rounded-full">
                                Cuota anterior
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400">
                            {cobro.observacion || "-"}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#006B3C] whitespace-nowrap">
                            +{gs(cobro.monto)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <InformeFinalDiaModal
        abierto={modalInformeDia}
        onCerrar={() => setModalInformeDia(false)}
        hoyIso={hoyIso}
        onVerEnCaja={(fechaIso) => {
          setDesde(fechaIso);
          setHasta(fechaIso);
          setTab("caja");
          actualizarQuery(fechaIso, fechaIso, "caja");
        }}
      />
    </div>
  );
}