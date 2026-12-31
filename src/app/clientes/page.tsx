import Link from "next/link";
import {
  Users,
  Phone,
  CreditCard,
  MapPin,
  ChevronRight,
  ChevronLeft,
  MessageCircle,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatGuaranies } from "@/lib/formatters";
import { NuevoClienteModal } from "@/components/clientes/NuevoClienteModal";
import { BuscadorClientes } from "@/components/clientes/BuscadorClientes";
import { CumpleanosBotonModal } from "@/components/clientes/CumpleanosBotonModal";

const POR_PAGINA = 100;

type FiltroEstado = "TODOS" | "ACTIVOS" | "AL_DIA";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; page?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || "").trim();
  const estadoRaw = (params.estado || "ACTIVOS").toUpperCase();
  const estadoFiltro: FiltroEstado =
    estadoRaw === "TODOS" || estadoRaw === "AL_DIA" ? estadoRaw : "ACTIVOS";

  const pageParsed = parseInt(params.page || "1", 10);
  const paginaActual =
    Number.isFinite(pageParsed) && pageParsed > 0 ? pageParsed : 1;

  // Filtrar directamente en PostgreSQL para reducir el egress en Supabase
  const whereClause: Prisma.ClienteWhereInput | undefined = query
    ? {
        OR: [
          { nombre: { contains: query, mode: "insensitive" } },
          { ci: { contains: query, mode: "insensitive" } },
          { ruc: { contains: query, mode: "insensitive" } },
          { codigoFacturacion: { contains: query, mode: "insensitive" } },
          { telefono: { contains: query, mode: "insensitive" } },
          { direccion: { contains: query, mode: "insensitive" } },
          { barrio: { contains: query, mode: "insensitive" } },
        ],
      }
    : undefined;

  const clientesDb = await prisma.cliente.findMany({
    where: whereClause,
    orderBy: [{ nombre: "asc" }],
    select: {
      id: true,
      nombre: true,
      ci: true,
      telefono: true,
      direccion: true,
      barrio: true,
      activo: true,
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

  const clientesClasificados = clientesDb.map((c) => {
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
    const tieneDeuda = saldoPendiente > 0 || creditosActivos > 0;

    const primerTelefono =
      c.telefono?.split("/")[0]?.replace(/[^\d]/g, "") || "";
    const whatsappUrl = primerTelefono
      ? `https://wa.me/${
          primerTelefono.startsWith("0")
            ? `595${primerTelefono.slice(1)}`
            : primerTelefono
        }`
      : null;

    const direccionMostrar = [c.direccion, c.barrio]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(" - ");

    return {
      id: c.id,
      nombre: c.nombre,
      ci: c.ci,
      telefono: c.telefono,
      direccion: direccionMostrar || null,
      activo: c.activo,
      creditosActivos,
      totalCreditos: c.cobranzas.length,
      saldoPendiente,
      tieneDeuda,
      whatsappUrl,
    };
  });

  const totalCount = clientesClasificados.length;
  const activosCount = clientesClasificados.filter((c) => c.tieneDeuda).length;
  const alDiaCount = clientesClasificados.filter((c) => !c.tieneDeuda).length;

  const filtrados = clientesClasificados.filter((c) => {
    if (estadoFiltro === "ACTIVOS") return c.tieneDeuda;
    if (estadoFiltro === "AL_DIA") return !c.tieneDeuda;
    return true;
  });

  const totalFiltrados = filtrados.length;
  const totalPaginas = Math.max(1, Math.ceil(totalFiltrados / POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicio = (paginaSegura - 1) * POR_PAGINA;
  const fin = inicio + POR_PAGINA;
  const filas = filtrados.slice(inicio, fin);

  const buildUrl = (
    nuevaPagina: number,
    nuevoEstado: FiltroEstado = estadoFiltro,
    nuevaQuery: string = query
  ) => {
    const sp = new URLSearchParams();
    if (nuevaQuery) sp.set("q", nuevaQuery);
    sp.set("estado", nuevoEstado);
    if (nuevaPagina > 1) sp.set("page", String(nuevaPagina));
    return `/clientes?${sp.toString()}`;
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Encabezado con Paleta FinanPy */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          background:
            "linear-gradient(120deg, #061B49 0%, #093B9E 65%, #3EB844 100%)",
        }}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Cartera de Clientes
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90">
            Consulta fichas, saldos pendientes y contacto rapido por WhatsApp
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <NuevoClienteModal />
        </div>
      </div>

      {/* Pestanas de Resumen: Con saldo / Sin deuda / Todos */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Link
          href={buildUrl(1, "ACTIVOS")}
          className={`p-3 sm:p-4 rounded-2xl border transition-all ${
            estadoFiltro === "ACTIVOS"
              ? "bg-amber-50/90 border-amber-400 ring-2 ring-amber-400/30 shadow-sm"
              : "bg-white border-slate-200 hover:border-[#09359A]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-semibold text-slate-700">
              Con saldo pendiente
            </span>
            <Clock className="w-4 h-4 text-amber-600 hidden sm:block" />
          </div>
          <p className="text-lg sm:text-2xl font-bold text-amber-700 mt-1">
            {activosCount}
          </p>
          <span className="text-[11px] text-amber-700/80 hidden sm:block mt-0.5">
            Con cuotas por cobrar
          </span>
        </Link>

        <Link
          href={buildUrl(1, "AL_DIA")}
          className={`p-3 sm:p-4 rounded-2xl border transition-all ${
            estadoFiltro === "AL_DIA"
              ? "bg-[#5FD136]/15 border-[#35A839] ring-2 ring-[#5FD136]/30 shadow-sm"
              : "bg-white border-slate-200 hover:border-[#09359A]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-semibold text-slate-700">
              Sin deuda / Al día
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#27851B] hidden sm:block" />
          </div>
          <p className="text-lg sm:text-2xl font-bold text-[#27851B] mt-1">
            {alDiaCount}
          </p>
          <span className="text-[11px] text-[#27851B]/80 hidden sm:block mt-0.5">
            Sin cuotas pendientes
          </span>
        </Link>

        <Link
          href={buildUrl(1, "TODOS")}
          className={`p-3 sm:p-4 rounded-2xl border transition-all ${
            estadoFiltro === "TODOS"
              ? "bg-[#061B49] text-white border-[#061B49] shadow-sm"
              : "bg-white border-slate-200 hover:border-[#09359A]/40 text-slate-900"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs sm:text-sm font-semibold ${
                estadoFiltro === "TODOS" ? "text-blue-100" : "text-slate-700"
              }`}
            >
              Todos los clientes
            </span>
            <Users
              className={`w-4 h-4 hidden sm:block ${
                estadoFiltro === "TODOS" ? "text-[#5FD136]" : "text-[#09359A]"
              }`}
            />
          </div>
          <p className="text-lg sm:text-2xl font-bold mt-1">{totalCount}</p>
          <span
            className={`text-[11px] hidden sm:block mt-0.5 ${
              estadoFiltro === "TODOS" ? "text-blue-200/80" : "text-slate-500"
            }`}
          >
            Total registrados
          </span>
        </Link>
      </div>

      {/* Buscador con debounce */}
      <BuscadorClientes queryInicial={query} estadoFiltro={estadoFiltro} />

      {/* Contador de rango, acceso discreto a Inforconf, cumpleanos y paginacion */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
          <Users className="w-4 h-4 text-[#09359A]" />
          <span>
            {totalFiltrados === 0
              ? "Mostrando 0 clientes"
              : `Mostrando ${inicio + 1}–${Math.min(
                  fin,
                  totalFiltrados
                )} de ${totalFiltrados} clientes`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inforconf"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-amber-700 bg-amber-50/80 border border-amber-200/80 rounded-lg hover:bg-amber-100 transition-colors"
          >
            <ShieldAlert className="w-3 h-3 text-amber-600" />
            Posibles Inforconf (+90d)
          </Link>

          <CumpleanosBotonModal />

          {totalPaginas > 1 && (
            <span className="text-xs text-slate-500 font-medium">
              Pagina {paginaSegura} de {totalPaginas}
            </span>
          )}
          {query && (
            <Link
              href={buildUrl(1, estadoFiltro, "")}
              className="text-xs font-semibold text-[#09359A] hover:underline"
            >
              Limpiar busqueda
            </Link>
          )}
        </div>
      </div>

      {/* VISTA MOVIL: Tarjetas Tactiles */}
      <div className="md:hidden space-y-3">
        {filas.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            No se encontraron clientes con estos criterios.
          </div>
        ) : (
          filas.map((c) => (
            <div
              key={c.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/clientes/${c.id}`}
                    className="font-bold text-slate-900 text-sm hover:text-[#09359A] block truncate"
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
                    Con saldo ({c.creditosActivos})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#5FD136]/20 text-[#27851B] rounded-full shrink-0">
                    {c.totalCreditos > 0 ? "Al día" : "Sin compras"}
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
                      c.saldoPendiente > 0 ? "text-amber-700" : "text-[#27851B]"
                    }`}
                  >
                    {formatGuaranies(c.saldoPendiente)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {c.whatsappUrl && (
                    <a
                      href={c.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp de ${c.nombre}`}
                      className="p-2 rounded-xl bg-[#5FD136]/15 text-[#27851B] border border-[#5FD136]/40 hover:bg-[#5FD136]/25"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}

                  <Link
                    href={`/clientes/${c.id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#061B49] text-white rounded-xl hover:bg-[#09359A]"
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
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">CI / Contacto</th>
                <th className="py-3 px-4">Direccion</th>
                <th className="py-3 px-4 text-center">Estado / Creditos</th>
                <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No se encontraron clientes con los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                filas.map((c, idx) => (
                  <tr key={c.id} className="hover:bg-blue-50/30">
                    <td className="py-3 px-4 text-xs text-slate-400 font-mono">
                      {inicio + idx + 1}
                    </td>

                    <td className="py-3 px-4">
                      <Link
                        href={`/clientes/${c.id}`}
                        className="font-semibold text-slate-900 hover:text-[#09359A] block"
                      >
                        {c.nombre}
                      </Link>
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
                          Con saldo ({c.creditosActivos})
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-xs font-semibold bg-[#5FD136]/20 text-[#27851B] rounded-full">
                          {c.totalCreditos > 0 ? "Al día" : "Sin compras"}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span
                        className={`text-sm font-bold ${
                          c.saldoPendiente > 0
                            ? "text-amber-700"
                            : "text-[#27851B]"
                        }`}
                      >
                        {formatGuaranies(c.saldoPendiente)}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {c.whatsappUrl && (
                          <a
                            href={c.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir WhatsApp"
                            className="p-1.5 rounded-lg bg-[#5FD136]/15 text-[#27851B] border border-[#5FD136]/40 hover:bg-[#5FD136]/25"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <Link
                          href={`/clientes/${c.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#061B49] bg-white border border-slate-300 rounded-lg hover:bg-blue-50/50 hover:border-[#09359A]"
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

      {/* Controles de Paginacion (Bloques de 100) */}
      {totalPaginas > 1 && (
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Bloque{" "}
            <span className="font-semibold text-slate-800">{paginaSegura}</span>{" "}
            de{" "}
            <span className="font-semibold text-slate-800">{totalPaginas}</span>{" "}
            ({POR_PAGINA} por pagina)
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {paginaSegura > 1 ? (
              <Link
                href={buildUrl(paginaSegura - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed">
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </span>
            )}

            {Array.from({ length: totalPaginas }, (_, i) => i + 1).map(
              (numPag) => (
                <Link
                  key={numPag}
                  href={buildUrl(numPag)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    numPag === paginaSegura
                      ? "bg-[#061B49] text-white border-[#061B49]"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {numPag}
                </Link>
              )
            )}

            {paginaSegura < totalPaginas ? (
              <Link
                href={buildUrl(paginaSegura + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed">
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}