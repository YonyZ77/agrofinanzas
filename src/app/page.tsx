import Link from "next/link";
import {
  Users,
  Wallet,
  TrendingUp,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { obtenerResumenFinanciero } from "@/services/resumen.service";
import { formatFecha, formatGuaranies } from "@/lib/formatters";

export default async function DashboardPage() {
  const { kpis, ultimosCobros, mayoresDeudores } = await obtenerResumenFinanciero();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Panel General</h1>
          <p className="text-sm text-slate-500">
            Resumen financiero en tiempo real de cartera, cobros y rentabilidad
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/clientes"
            className="px-4 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Ver Clientes
          </Link>
          <Link
            href="/cobranzas"
            className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
          >
            + Nueva Cobranza
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Saldo Pendiente</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatGuaranies(kpis.saldoPendiente)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            En {kpis.cobranzasActivas.toLocaleString("es-PY")} creditos activos
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Total Recaudado</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatGuaranies(kpis.totalCobrado)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.porcentajeRecuperado}% de {formatGuaranies(kpis.totalVendido)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Recaudado este Mes</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatGuaranies(kpis.cobradoMes)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hoy: {formatGuaranies(kpis.cobradoHoy)} ({kpis.cantidadCobrosHoy} pagos)
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Ganancia Neta Est.</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatGuaranies(kpis.gananciaEstimada)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Calculada sobre {kpis.operacionesConCosto} ventas con costo
          </p>
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <Users className="w-4 h-4 text-slate-400" />
              {kpis.totalClientes} Clientes
            </span>
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <Wallet className="w-4 h-4 text-slate-400" />
              {kpis.cobranzasPagadas.toLocaleString("es-PY")} Creditos liquidados
            </span>
          </div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            Recuperacion historica: {kpis.porcentajeRecuperado}%
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-emerald-600 h-2.5 rounded-full transition-all"
            style={{ width: `${kpis.porcentajeRecuperado}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Ultimos Cobros Registrados</h2>
            <Link
              href="/cobranzas"
              className="text-xs font-medium text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5"
            >
              Ver todos <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {ultimosCobros.map((cobro) => (
              <div
                key={cobro.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {cobro.cobranza.cliente.nombre}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {cobro.cobranza.concepto} • {formatFecha(cobro.fechaCobro)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-emerald-700 whitespace-nowrap">
                  +{formatGuaranies(cobro.monto)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Mayores Saldos Pendientes</h2>
            <Link
              href="/clientes"
              className="text-xs font-medium text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5"
            >
              Ir a cartera <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {mayoresDeudores.map((item) => (
              <div
                key={item.cobranzaId}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <Link
                    href={`/clientes/${item.clienteId}`}
                    className="text-sm font-medium text-slate-900 hover:text-emerald-700 truncate block"
                  >
                    {item.clienteNombre}
                  </Link>
                  <p className="text-xs text-slate-500 truncate">
                    {item.concepto} (Pagado: {formatGuaranies(item.pagado)})
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-sm font-semibold text-amber-700 block">
                    {formatGuaranies(item.pendiente)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    de {formatGuaranies(item.precio)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}