import Link from "next/link";
import {
  Search,
  Users,
  Phone,
  CreditCard,
  MapPin,
  ChevronRight,
  MessageCircle,
  Filter,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatGuaranies } from "@/lib/formatters";
import { NuevoClienteModal } from "@/components/clientes/NuevoClienteModal";
import { CustomSelect } from "@/components/ui/CustomSelect";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || "").trim();
  const estadoFiltro = params.estado || "ACTIVOS";

  const whereClause: any = {};

  if (estadoFiltro === "ACTIVOS") {
    whereClause.activo = true;
  } else if (estadoFiltro === "INACTIVOS") {
    whereClause.activo = false;
  }

  if (query) {
    whereClause.OR = [
      { nombre: { contains: query, mode: "insensitive" } },
      { ci: { contains: query, mode: "insensitive" } },
      { telefono: { contains: query, mode: "insensitive" } },
      { direccion: { contains: query, mode: "insensitive" } },
    ];
  }

  const clientes = await prisma.cliente.findMany({
    where: whereClause,
    orderBy: [{ nombre: "asc" }],
    take: 120,
    include: {
      cobranzas: {
        select: {
          precio: true,
          estado: true,
          cobros: {
            select: { monto: true },
          },
        },
      },
    },
  });

  const filas = clientes.map((c) => {
    let totalComprado = 0;
    let totalPagado = 0;
    let creditosActivos = 0;

    for (const cob of c.cobranzas) {
      totalComprado += cob.precio;
      const pagadoCob = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
      totalPagado += pagadoCob;
      if (cob.estado === "ACTIVO" && cob.precio - pagadoCob > 0) {
        creditosActivos++;
      }
    }

    const saldoPendiente = Math.max(0, totalComprado - totalPagado);

    const primerTelefono =
      c.telefono?.split("/")[0]?.replace(/[^\d]/g, "") || "";
    const whatsappUrl = primerTelefono
      ? `https://wa.me/${
          primerTelefono.startsWith("0")
            ? `595${primerTelefono.slice(1)}`
            : primerTelefono
        }`
      : null;

    return {
      id: c.id,
      nombre: c.nombre,
      ci: c.ci,
      telefono: c.telefono,
      direccion: c.direccion,
      activo: c.activo,
      creditosActivos,
      totalCreditos: c.cobranzas.length,
      saldoPendiente,
      whatsappUrl,
    };
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Cartera de Clientes
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Consulta fichas, saldos pendientes y contacto rapido por WhatsApp
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <NuevoClienteModal />
        </div>
      </div>

      {/* Buscador y Filtro */}
      <form
        action="/clientes"
        method="GET"
        className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Buscar por nombre, CI, telefono o barrio..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex gap-2">
          <CustomSelect
            name="estado"
            defaultValue={estadoFiltro}
            className="flex-1 sm:w-44"
            options={[
              { value: "ACTIVOS", label: "Activos" },
              { value: "INACTIVOS", label: "Inactivos" },
              { value: "TODOS", label: "Todos" },
            ]}
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors shrink-0"
          >
            <Filter className="w-4 h-4" />
            <span>Buscar</span>
          </button>
        </div>
      </form>

      {/* Contador */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
          <Users className="w-4 h-4 text-emerald-600" />
          <span>Mostrando {filas.length} clientes</span>
        </div>
        {query && (
          <Link
            href="/clientes"
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Limpiar busqueda
          </Link>
        )}
      </div>

      {/* VISTA MOVIL: Tarjetas Táctiles */}
      <div className="md:hidden space-y-3">
        {filas.length === 0 ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
            No se encontraron clientes con estos criterios.
          </div>
        ) : (
          filas.map((c) => (
            <div
              key={c.id}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/clientes/${c.id}`}
                    className="font-bold text-slate-900 text-sm hover:text-emerald-700 block truncate"
                  >
                    {c.nombre}
                  </Link>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                    {c.ci && (
                      <span className="inline-flex items-center gap-1">
                        <CreditCard className="w-3 h-3 text-slate-400" />
                        CI: {c.ci}
                      </span>
                    )}
                    {c.telefono && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {c.telefono}
                      </span>
                    )}
                  </div>

                  {c.direccion && (
                    <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{c.direccion}</span>
                    </p>
                  )}
                </div>

                {c.creditosActivos > 0 ? (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded-full shrink-0">
                    {c.creditosActivos} activo{c.creditosActivos > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-full shrink-0">
                    Al dia
                  </span>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-slate-400 block">
                    Saldo pendiente
                  </span>
                  <span
                    className={`text-sm font-bold ${
                      c.saldoPendiente > 0 ? "text-amber-700" : "text-emerald-700"
                    }`}
                  >
                    {formatGuaranies(c.saldoPendiente)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {c.whatsappUrl && (
                    <a
                      href={c.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp de ${c.nombre}`}
                      className="p-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}

                  <Link
                    href={`/clientes/${c.id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                  >
                    Ver Ficha
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* VISTA ESCRITORIO: Tabla Completa */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">CI / Contacto</th>
                <th className="py-3 px-4">Direccion</th>
                <th className="py-3 px-4 text-center">Creditos</th>
                <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No se encontraron clientes con los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                filas.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <Link
                        href={`/clientes/${c.id}`}
                        className="font-semibold text-slate-900 hover:text-emerald-700 block"
                      >
                        {c.nombre}
                      </Link>
                      {!c.activo && (
                        <span className="text-[11px] text-slate-400">
                          Inactivo
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span className="block font-medium text-slate-800">
                        {c.ci ? `CI: ${c.ci}` : "Sin CI"}
                      </span>
                      <span className="text-slate-500">
                        {c.telefono || "Sin telefono"}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                      {c.direccion || "-"}
                    </td>

                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {c.creditosActivos > 0 ? (
                        <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded-full">
                          {c.creditosActivos} activo{c.creditosActivos > 1 ? "s" : ""}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {c.totalCreditos > 0 ? "Al dia" : "Sin compras"}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span
                        className={`text-sm font-bold ${
                          c.saldoPendiente > 0
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatGuaranies(c.saldoPendiente)}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {c.whatsappUrl && (
                          <a
                            href={c.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir WhatsApp"
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <Link
                          href={`/clientes/${c.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          Ficha
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}