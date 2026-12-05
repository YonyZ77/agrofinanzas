import Link from "next/link";
import {
  Users,
  Wallet,
  TrendingUp,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Calendar,
  Clock,
  MessageCircle,
  PieChart,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { obtenerResumenFinanciero } from "@/services/resumen.service";
import { formatFecha, formatGuaranies } from "@/lib/formatters";
import { NuevaCobranzaModal } from "@/components/cobranzas/NuevaCobranzaModal";
import { RegistrarCobroModal } from "@/components/cobranzas/RegistrarCobroModal";
import {
  MontoPrivado,
  BotonPrivacidadGlobal,
} from "@/components/ui/MontoPrivado";

function generarLinkWhatsapp(
  telefono: string | null,
  clienteNombre: string,
  concepto: string,
  cuotaSugerida: number
): string | null {
  const limpio = telefono?.split("/")[0]?.replace(/[^\d]/g, "") || "";
  if (!limpio) return null;

  const numeroPy = limpio.startsWith("0") ? `595${limpio.slice(1)}` : limpio;
  const mensaje = `Hola ${clienteNombre}, te recordamos tu cuota de ${formatGuaranies(
    cuotaSugerida
  )} correspondiente a ${concepto}. Muchas gracias.`;

  return `https://wa.me/${numeroPy}?text=${encodeURIComponent(mensaje)}`;
}

export default async function DashboardPage() {
  const [resumen, clientesActivos, modalidades] = await Promise.all([
    obtenerResumenFinanciero(),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, ci: true },
    }),
    prisma.modalidadPago.findMany({
      orderBy: { id: "asc" },
    }),
  ]);

  const {
    kpis,
    cobrosAgenda,
    distribucionModalidades,
    ultimosCobros,
    mayoresDeudores,
  } = resumen;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Panel General</h1>
          <p className="text-sm text-slate-500">
            Resumen financiero en tiempo real de cartera, cobros y rentabilidad
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BotonPrivacidadGlobal />
          <Link
            href="/clientes"
            className="px-4 py-2.5 text-xs font-semibold bg-white text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors"
          >
            Ver Clientes
          </Link>
          <NuevaCobranzaModal
            clientes={clientesActivos}
            modalidades={modalidades}
          />
        </div>
      </div>

      {/* 1. Agenda de Cobros del Dia / Vencidos */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h2 className="font-bold text-slate-900">
                Cobros de Hoy y Cuotas Vencidas
              </h2>
              <span className="px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-800 rounded-full">
                {kpis.cantidadAgendaHoy}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cuotas programadas para hoy o con vencimiento pendiente
            </p>
          </div>

          <Link
            href="/cobranzas"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5"
          >
            Ver todos los creditos <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {cobrosAgenda.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No hay cuotas vencidas ni programadas para hoy.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {cobrosAgenda.map((item) => {
              const waLink = generarLinkWhatsapp(
                item.telefono,
                item.clienteNombre,
                item.concepto,
                item.cuotaSugerida
              );

              return (
                <div
                  key={item.cobranzaId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/clientes/${item.clienteId}`}
                        className="text-sm font-semibold text-slate-900 hover:text-emerald-700 truncate"
                      >
                        {item.clienteNombre}
                      </Link>
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        {item.modalidadNombre}
                      </span>
                      {item.diasAtraso === 0 ? (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-full">
                          Vence hoy
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded-full">
                          Atraso {item.diasAtraso}d
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 truncate">
                      {item.concepto} • Saldo total:{" "}
                      <strong className="text-slate-700">
                        {formatGuaranies(item.pendiente)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right mr-1">
                      <span className="text-[11px] text-slate-400 block">
                        Cuota sugerida
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatGuaranies(item.cuotaSugerida)}
                      </span>
                    </div>

                    {waLink && (
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Enviar recordatorio por WhatsApp"
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Recordar</span>
                      </a>
                    )}

                    <RegistrarCobroModal
                      cobranzaId={item.cobranzaId}
                      clienteNombre={item.clienteNombre}
                      concepto={item.concepto}
                      saldoPendiente={item.pendiente}
                      cuotaSugerida={item.cuotaSugerida}
                      triggerVariant="card"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. KPIs Principales con Privacidad (Asteriscos por defecto) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/cobranzas"
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition-colors block"
        >
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Saldo Pendiente</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            <MontoPrivado valorFormateado={formatGuaranies(kpis.saldoPendiente)} />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            En {kpis.cobranzasActivas.toLocaleString("es-PY")} creditos activos
          </p>
        </Link>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Total Recaudado</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            <MontoPrivado valorFormateado={formatGuaranies(kpis.totalCobrado)} />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.porcentajeRecuperado}% de{" "}
            <MontoPrivado
              valorFormateado={formatGuaranies(kpis.totalVendido)}
              mascara="Gs. ******"
            />
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Recaudado este Mes</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            <MontoPrivado valorFormateado={formatGuaranies(kpis.cobradoMes)} />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hoy:{" "}
            <strong>
              <MontoPrivado
                valorFormateado={formatGuaranies(kpis.cobradoHoy)}
                mascara="Gs. ******"
              />
            </strong>{" "}
            ({kpis.cantidadCobrosHoy} pagos)
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Ganancia Neta Est.</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            <MontoPrivado valorFormateado={formatGuaranies(kpis.gananciaEstimada)} />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Calculada sobre {kpis.operacionesConCosto.toLocaleString("es-PY")} ventas
            con costo
          </p>
        </div>
      </div>

      {/* 3. Recuperacion Historica + Distribucion de Cartera por Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-4 text-sm">
              <Link
                href="/clientes"
                className="flex items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-700"
              >
                <Users className="w-4 h-4 text-slate-400" />
                {kpis.totalClientes.toLocaleString("es-PY")} Clientes
              </Link>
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

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-slate-400" />
              Cartera Activa por Plan de Pago
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {distribucionModalidades.map((mod) => (
              <div
                key={mod.modalidadId}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{mod.nombre}</span>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {mod.porcentaje}%
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-900 mt-1 truncate">
                  <MontoPrivado
                    valorFormateado={formatGuaranies(mod.saldoPendiente)}
                    mascara="Gs. ******"
                  />
                </p>
                <span className="text-[11px] text-slate-500">
                  {mod.cantidadCreditos} creditos
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Ultimos Cobros + Mayores Saldos Pendientes */}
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
                  <Link
                    href={`/clientes/${cobro.cobranza.cliente.id}`}
                    className="text-sm font-medium text-slate-900 hover:text-emerald-700 truncate block"
                  >
                    {cobro.cobranza.cliente.nombre}
                  </Link>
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
                    <MontoPrivado
                      valorFormateado={formatGuaranies(item.pendiente)}
                      mascara="Gs. ******"
                    />
                  </span>
                  <span className="text-[11px] text-slate-400">
                    de{" "}
                    <MontoPrivado
                      valorFormateado={formatGuaranies(item.precio)}
                      mascara="Gs. ******"
                    />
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