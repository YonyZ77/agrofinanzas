import Link from "next/link";
import {
  ShieldCheck,
  Search,
  Clock,
  User,
  ArrowLeft,
  Filter,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ETIQUETAS_ACCION: Record<
  string,
  { label: string; badgeClass: string }
> = {
  REGISTRAR_COBRO: {
    label: "Cobro Registrado",
    badgeClass: "bg-[#5FD136]/20 text-[#27851B] border-[#5FD136]/40",
  },
  CREAR_VENTA: {
    label: "Nueva Venta / Credito",
    badgeClass: "bg-blue-50 text-[#09359A] border-blue-200",
  },
  APLICAR_DESCUENTO: {
    label: "Descuento Aplicado",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  EDITAR_CLIENTE: {
    label: "Cliente Editado",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  ELIMINAR_CLIENTE: {
    label: "Cliente Eliminado",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
  },
  CREAR_CLIENTE: {
    label: "Cliente Creado",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CAMBIAR_MODALIDAD: {
    label: "Cambio de Plan",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
  },
};

function formatearFechaHoraPy(fecha: Date): string {
  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "America/Asuncion",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(fecha);
}

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; accion?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || "").trim();
  const accionFiltro = (params.accion || "TODAS").toUpperCase();

  const where: any = {};
  if (accionFiltro !== "TODAS") {
    where.accion = accionFiltro;
  }
  if (query) {
    where.OR = [
      { descripcion: { contains: query, mode: "insensitive" } },
      { usuario: { contains: query, mode: "insensitive" } },
    ];
  }

  const registros = await prisma.auditoria.findMany({
    where,
    orderBy: { creadoEn: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          background:
            "linear-gradient(120deg, #061B49 0%, #093B9E 65%, #3EB844 100%)",
        }}
      >
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-[#7CE84B] shrink-0" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">
              Registro de Auditoria
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90">
              Historial completo de movimientos, cobros, descuentos y cambios
              del sistema
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded-xl transition-colors self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al Inicio
        </Link>
      </div>

      {/* Filtros y Busqueda */}
      <form
        action="/auditoria"
        method="GET"
        className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Buscar por cliente, producto, monto o usuario..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
          <select
            name="accion"
            defaultValue={accionFiltro}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          >
            <option value="TODAS">Todas las acciones</option>
            <option value="REGISTRAR_COBRO">Cobros</option>
            <option value="CREAR_VENTA">Nuevas Ventas</option>
            <option value="APLICAR_DESCUENTO">Descuentos</option>
            <option value="EDITAR_CLIENTE">Edicion de Clientes</option>
            <option value="ELIMINAR_CLIENTE">Eliminacion de Clientes</option>
          </select>

          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold bg-[#061B49] text-white rounded-xl hover:bg-[#09359A] transition-colors"
          >
            Filtrar
          </button>
        </div>
      </form>

      {/* Listado de Eventos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {registros.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Aun no hay registros de auditoria con estos filtros.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {registros.map((reg) => {
              const meta = ETIQUETAS_ACCION[reg.accion] || {
                label: reg.accion,
                badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
              };

              return (
                <div
                  key={reg.id}
                  className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <User className="w-3.5 h-3.5 text-[#09359A]" />
                        {reg.usuario}
                      </span>

                      {reg.ip && (
                        <span className="text-[11px] text-slate-400 font-mono">
                          IP: {reg.ip}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed">
                      {reg.descripcion}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatearFechaHoraPy(reg.creadoEn)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}