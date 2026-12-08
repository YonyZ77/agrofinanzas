import Link from "next/link";
import { Search, Filter, CheckCircle2, Clock, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatFecha, formatGuaranies } from "@/lib/formatters";
import { NuevaCobranzaModal } from "@/components/cobranzas/NuevaCobranzaModal";
import { RegistrarCobroModal } from "@/components/cobranzas/RegistrarCobroModal";
import { CustomSelect } from "@/components/ui/CustomSelect";

export default async function CobranzasPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; clienteId?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || "").trim();
  const estadoFiltro = params.estado || "ACTIVO";
  const clienteIdFiltro = params.clienteId ? Number(params.clienteId) : undefined;

  const whereClause: any = {};

  if (estadoFiltro === "ACTIVO" || estadoFiltro === "PAGADO") {
    whereClause.estado = estadoFiltro;
  }

  if (clienteIdFiltro && Number.isInteger(clienteIdFiltro)) {
    whereClause.clienteId = clienteIdFiltro;
  }

  if (query) {
    whereClause.OR = [
      { concepto: { contains: query, mode: "insensitive" } },
      { cliente: { nombre: { contains: query, mode: "insensitive" } } },
      { cliente: { ci: { contains: query, mode: "insensitive" } } },
    ];
  }

  const [cobranzas, clientes, modalidades] = await Promise.all([
    prisma.cobranza.findMany({
      where: whereClause,
      orderBy: [{ estado: "asc" }, { fechaCompra: "desc" }, { id: "desc" }],
      take: 100,
      include: {
        cliente: {
          select: { id: true, nombre: true, ci: true, telefono: true },
        },
        modalidadPago: true,
        cobros: {
          select: { monto: true },
        },
      },
    }),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, ci: true },
    }),
    prisma.modalidadPago.findMany({
      orderBy: { id: "asc" },
    }),
  ]);

  const filas = cobranzas.map((cob) => {
    const totalPagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const saldoPendiente = Math.max(0, cob.precio - totalPagado);
    const cuotaSugerida =
      cob.cantidadPagos > 0
        ? Math.ceil(cob.precio / cob.cantidadPagos)
        : saldoPendiente;

    return {
      ...cob,
      totalPagado,
      saldoPendiente,
      cuotaSugerida,
    };
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Encabezado con Paleta Oficial FinanPy */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          background:
            "linear-gradient(120deg, #061B49 0%, #093B9E 65%, #3EB844 100%)",
        }}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Gestion de Cobranzas
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90">
            Creditos activos, registro rapido de cuotas y nuevas ventas
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <NuevaCobranzaModal
            clientes={clientes}
            modalidades={modalidades}
            clienteIdPreseleccionado={clienteIdFiltro}
          />
        </div>
      </div>

      {/* Buscador y Filtro */}
      <form
        action="/cobranzas"
        method="GET"
        className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Buscar cliente, CI o producto..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          />
        </div>

        <div className="flex gap-2">
          <CustomSelect
            name="estado"
            defaultValue={estadoFiltro}
            className="flex-1 sm:w-44"
            options={[
              { value: "ACTIVO", label: "Activos" },
              { value: "PAGADO", label: "Liquidados" },
              { value: "TODOS", label: "Todos" },
            ]}
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#061B49] text-white rounded-xl hover:bg-[#09359A] transition-colors shrink-0"
          >
            <Filter className="w-4 h-4" />
            <span>Filtrar</span>
          </button>
        </div>
      </form>

      {/* Contador */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
          <Wallet className="w-4 h-4 text-[#09359A]" />
          <span>{filas.length} operaciones encontradas</span>
        </div>
        {query && (
          <Link
            href="/cobranzas"
            className="text-xs font-semibold text-[#09359A] hover:underline"
          >
            Limpiar filtros
          </Link>
        )}
      </div>

      {/* VISTA MOVIL: Tarjetas Tactiles */}
      <div className="md:hidden space-y-3">
        {filas.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            No se encontraron cobranzas con estos filtros.
          </div>
        ) : (
          filas.map((cob) => {
            const estaPagado = cob.estado === "PAGADO" || cob.saldoPendiente === 0;
            return (
              <div
                key={cob.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/clientes/${cob.cliente.id}`}
                      className="font-bold text-slate-900 text-sm hover:text-[#09359A] block truncate"
                    >
                      {cob.cliente.nombre}
                    </Link>
                    <p className="text-xs font-medium text-slate-700 truncate mt-0.5">
                      {cob.concepto}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {cob.modalidadPago.nombre} ({cob.cantidadPagos} cuotas) •{" "}
                      {formatFecha(cob.fechaCompra)}
                    </p>
                  </div>

                  {estaPagado ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-[#5FD136]/20 text-[#27851B] rounded-full shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Liquidado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded-full shrink-0">
                      <Clock className="w-3 h-3" />
                      Activo
                    </span>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Saldo pendiente (de {formatGuaranies(cob.precio)})
                    </span>
                    <span
                      className={`text-base font-bold ${
                        cob.saldoPendiente > 0 ? "text-amber-700" : "text-[#27851B]"
                      }`}
                    >
                      {formatGuaranies(cob.saldoPendiente)}
                    </span>
                  </div>

                  {!estaPagado && cob.saldoPendiente > 0 && (
                    <RegistrarCobroModal
                      cobranzaId={cob.id}
                      clienteNombre={cob.cliente.nombre}
                      concepto={cob.concepto}
                      saldoPendiente={cob.saldoPendiente}
                      cuotaSugerida={cob.cuotaSugerida}
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* VISTA ESCRITORIO: Tabla Completa */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Producto / Plan</th>
                <th className="py-3 px-4 text-right">Total / Pagado</th>
                <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Cobro Rapido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No se encontraron cobranzas con los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                filas.map((cob) => {
                  const estaPagado =
                    cob.estado === "PAGADO" || cob.saldoPendiente === 0;

                  return (
                    <tr key={cob.id} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4">
                        <Link
                          href={`/clientes/${cob.cliente.id}`}
                          className="font-semibold text-slate-900 hover:text-[#09359A] block"
                        >
                          {cob.cliente.nombre}
                        </Link>
                        <span className="text-xs text-slate-400">
                          {cob.cliente.ci ? `CI: ${cob.cliente.ci}` : "Sin CI"}{" "}
                          {cob.cliente.telefono ? `• ${cob.cliente.telefono}` : ""}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800 block">
                          {cob.concepto}
                        </span>
                        <span className="text-xs text-slate-500">
                          {cob.modalidadPago.nombre} ({cob.cantidadPagos} cuotas) •{" "}
                          {formatFecha(cob.fechaCompra)}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-800 block">
                          {formatGuaranies(cob.precio)}
                        </span>
                        <span className="text-[11px] text-[#27851B] font-medium">
                          Pagado: {formatGuaranies(cob.totalPagado)}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`text-sm font-bold ${
                            cob.saldoPendiente > 0
                              ? "text-amber-700"
                              : "text-slate-400"
                          }`}
                        >
                          {formatGuaranies(cob.saldoPendiente)}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {estaPagado ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-[#5FD136]/20 text-[#27851B] rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            Liquidado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded-full">
                            <Clock className="w-3 h-3" />
                            Activo
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!estaPagado && cob.saldoPendiente > 0 ? (
                          <RegistrarCobroModal
                            cobranzaId={cob.id}
                            clienteNombre={cob.cliente.nombre}
                            concepto={cob.concepto}
                            saldoPendiente={cob.saldoPendiente}
                            cuotaSugerida={cob.cuotaSugerida}
                          />
                        ) : (
                          <span className="text-xs text-slate-400">Completado</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}