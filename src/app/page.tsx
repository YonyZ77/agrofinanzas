import Link from "next/link";
import {
  Users,
  Wallet,
  TrendingUp,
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
import { TarjetaSaldoDeudores } from "@/components/dashboard/TarjetaSaldoDeudores";
import { FinanpyBrand } from "@/components/ui/FinanpyBrand";

export const dynamic = "force-dynamic";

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
    rankingDeudoresCliente,
  } = resumen;

  return (
    <div className="space-y-6">
      {/* Banner de Presentacion con Paleta Oficial Agrofinanzas */}
      <div
        className="rounded-2xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden"
        style={{
          background:
            "linear-gradient(120deg, #003B73 0%, #0058A8 48%, #006B3C 82%, #128A2A 100%)",
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="hidden md:block mb-2">
              <FinanpyBrand size="sm" darkBg />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Panel General de Cobranzas
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90">
              Control operativo en tiempo real de cartera, vencimientos y rentabilidad
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BotonPrivacidadGlobal />
            <Link
              href="/clientes"
              className="px-4 py-2 text-xs font-semibold bg-white text-[#003B73] rounded-xl hover:bg-blue-50 transition-colors shadow-sm"
            >
              Ver Clientes
            </Link>
            <NuevaCobranzaModal
              clientes={clientesActivos}
              modalidades={modalidades}
            />
          </div>
        </div>
      </div>

      {/* 1. Agenda de Cobros del Dia / Vencidos */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0058A8]" />
              <h2 className="font-bold text-slate-900">
                Cobros de Hoy y Cuotas Vencidas
              </h2>
              <span className="px-2.5 py-0.5 text-xs font-bold bg-[#0058A8]/10 text-[#0058A8] rounded-full">
                {kpis.cantidadAgendaHoy}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cuotas programadas para hoy o con vencimiento pendiente
            </p>
          </div>

          <Link
            href="/cobranzas"
            className="text-xs font-semibold text-[#0058A8] hover:text-[#128A2A] flex items-center gap-0.5 transition-colors"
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
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#D9E4EC]/25 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/clientes/${item.clienteId}`}
                        className="text-sm font-semibold text-slate-900 hover:text-[#0058A8] truncate"
                      >
                        {item.clienteNombre}
                      </Link>
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        {item.modalidadNombre}
                      </span>
                      {item.diasAtraso === 0 ? (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#0058A8] border border-blue-200 rounded-full">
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
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg bg-[#47B527]/15 text-[#006B3C] border border-[#47B527]/40 hover:bg-[#47B527]/25 transition-colors"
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

      {/* 2. KPIs Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <TarjetaSaldoDeudores
          saldoPendiente={kpis.saldoPendiente}
          cobranzasActivas={kpis.cobranzasActivas}
          deudores={rankingDeudoresCliente}
        />

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Total Recaudado</span>
            <CheckCircle2 className="w-4 h-4 text-[#128A2A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#006B3C]">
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

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Recaudado este Mes</span>
            <Calendar className="w-4 h-4 text-[#0058A8]" />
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

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Ganancia Neta Est.</span>
            <TrendingUp className="w-4 h-4 text-[#00A37E]" />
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
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-4 text-sm">
              <Link
                href="/clientes"
                className="flex items-center gap-1.5 font-medium text-slate-700 hover:text-[#0058A8]"
              >
                <Users className="w-4 h-4 text-[#0058A8]" />
                {kpis.totalClientes.toLocaleString("es-PY")} Clientes
              </Link>
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Wallet className="w-4 h-4 text-[#128A2A]" />
                {kpis.cobranzasPagadas.toLocaleString("es-PY")} Creditos liquidados
              </span>
            </div>
            <span className="text-xs font-semibold text-[#0058A8] bg-blue-50 px-2.5 py-1 rounded-full">
              Recuperacion historica: {kpis.porcentajeRecuperado}%
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-2.5 rounded-full transition-all"
              style={{
                width: `${kpis.porcentajeRecuperado}%`,
                background:
                  "linear-gradient(90deg, #003B73 0%, #0058A8 40%, #00A37E 72%, #47B527 100%)",
              }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-[#0058A8]" />
              Cartera Activa por Plan de Pago
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {distribucionModalidades.map((mod) => (
              <div
                key={mod.modalidadId}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{mod.nombre}</span>
                  <span className="text-[11px] font-bold text-[#0058A8]">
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
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Ultimos Cobros Registrados</h2>
            <Link
              href="/cobranzas"
              className="text-xs font-semibold text-[#0058A8] hover:text-[#128A2A] flex items-center gap-0.5"
            >
              Ver todos <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {ultimosCobros.map((cobro) => (
              <div
                key={cobro.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-[#D9E4EC]/25"
              >
                <div className="min-w-0">
                  <Link
                    href={`/clientes/${cobro.cobranza.cliente.id}`}
                    className="text-sm font-medium text-slate-900 hover:text-[#0058A8] truncate block"
                  >
                    {cobro.cobranza.cliente.nombre}
                  </Link>
                  <p className="text-xs text-slate-500 truncate">
                    {cobro.cobranza.concepto} • {formatFecha(cobro.fechaCobro)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#006B3C] whitespace-nowrap">
                  +{formatGuaranies(cobro.monto)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Mayores Saldos Pendientes</h2>
            <Link
              href="/clientes"
              className="text-xs font-semibold text-[#0058A8] hover:text-[#128A2A] flex items-center gap-0.5"
            >
              Ir a cartera <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {mayoresDeudores.map((item) => (
              <div
                key={item.cobranzaId}
                className="p-4 flex items-center justify-between gap-3 hover:bg-[#D9E4EC]/25"
              >
                <div className="min-w-0">
                  <Link
                    href={`/clientes/${item.clienteId}`}
                    className="text-sm font-medium text-slate-900 hover:text-[#0058A8] truncate block"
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