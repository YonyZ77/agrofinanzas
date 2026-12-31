import Link from "next/link";
import { cookies } from "next/headers";
import {
  ShieldCheck,
  Search,
  Clock,
  User,
  ArrowLeft,
  Filter,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AUDITORIA_COOKIE_NAME } from "@/lib/auditoria";
import { verificarTokenAuditoria } from "@/lib/auth";
import { AuditoriaGate } from "@/components/auditoria/AuditoriaGate";
import { RevertirMovimientoModal } from "@/components/auditoria/RevertirMovimientoModal";
import { RevertirAmpliacionButton } from "@/components/auditoria/RevertirAmpliacionButton";
import { AuditoriaAutoLock } from "@/components/auditoria/AuditoriaAutoLock";
import { DescargarBackupButton } from "@/components/auditoria/DescargarBackupButton";
import { AparienciaAuditoriaCard } from "@/components/auditoria/AparienciaAuditoriaCard";

export const dynamic = "force-dynamic";

const ETIQUETAS_ACCION: Record<
  string,
  { label: string; badgeClass: string }
> = {
  REGISTRAR_COBRO: {
    label: "Cobro Registrado",
    badgeClass: "bg-[#5FD136]/20 text-[#27851B] border-[#5FD136]/40",
  },
  EDITAR_COBRO: {
    label: "Cobro Editado",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
  },
  CREAR_VENTA: {
    label: "Nueva Venta / Credito",
    badgeClass: "bg-blue-50 text-[#09359A] border-blue-200",
  },
  EDITAR_COBRANZA: {
    label: "Venta / Credito Editado",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  AMPLIAR_COBRANZA: {
    label: "Ampliacion de Credito",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200",
  },
  REVERTIR_AMPLIACION: {
    label: "Ampliacion Revertida",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  APLICAR_DESCUENTO: {
    label: "Descuento Aplicado",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  REVERTIR_COBRO: {
    label: "Cobro Anulado",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  REVERTIR_DESCUENTO: {
    label: "Descuento Revertido",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
  },
  MARCAR_INFORCONF: {
    label: "Marcado en Inforconf",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
  },
  QUITAR_INFORCONF: {
    label: "Quitado de Inforconf",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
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

interface CambioAuditoria {
  campo: string;
  antes: string;
  despues: string;
}

function extraerCambios(detalle: Record<string, any>): CambioAuditoria[] {
  if (Array.isArray(detalle.cambios)) {
    return detalle.cambios.filter(
      (c): c is CambioAuditoria =>
        c &&
        typeof c.campo === "string" &&
        c.antes !== undefined &&
        c.despues !== undefined
    );
  }

  // Fallback para registros viejos que solo guardaron antes/despues sueltos
  const fallback: CambioAuditoria[] = [];
  if (
    detalle.antes &&
    detalle.despues &&
    typeof detalle.antes === "object" &&
    typeof detalle.despues === "object"
  ) {
    if (detalle.antes.enInforconf !== detalle.despues.enInforconf) {
      fallback.push({
        campo: "Inforconf",
        antes: detalle.antes.enInforconf ? "En Inforconf" : "Sin marca",
        despues: detalle.despues.enInforconf ? "En Inforconf" : "Sin marca",
      });
    }
  }
  return fallback;
}

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; accion?: string }>;
}) {
  const cookieStore = await cookies();
  const tokenAuditoria = cookieStore.get(AUDITORIA_COOKIE_NAME)?.value;
  const desbloqueado = await verificarTokenAuditoria(tokenAuditoria);

  if (!desbloqueado) {
    return <AuditoriaGate />;
  }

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
              Historial de movimientos y correccion de cobros, descuentos o ampliaciones
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <DescargarBackupButton />

          <AuditoriaAutoLock />

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver al Inicio
          </Link>
        </div>
      </div>

      {/* Selector global de tema (Claro / Oscuro) */}
      <AparienciaAuditoriaCard />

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
            className="w-full pl-9 pr-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
          <select
            name="accion"
            defaultValue={accionFiltro}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          >
            <option value="TODAS">Todas las acciones</option>
            <option value="MARCAR_INFORCONF">Marcado en Inforconf</option>
            <option value="QUITAR_INFORCONF">Quitado de Inforconf</option>
            <option value="REGISTRAR_COBRO">Cobros</option>
            <option value="EDITAR_COBRO">Edicion de Cobros</option>
            <option value="CREAR_VENTA">Nuevas Ventas</option>
            <option value="EDITAR_COBRANZA">Edicion de Ventas</option>
            <option value="AMPLIAR_COBRANZA">Ampliaciones de Credito</option>
            <option value="REVERTIR_AMPLIACION">Ampliaciones Revertidas</option>
            <option value="APLICAR_DESCUENTO">Descuentos</option>
            <option value="REVERTIR_COBRO">Cobros Anulados</option>
            <option value="REVERTIR_DESCUENTO">Descuentos Revertidos</option>
            <option value="CAMBIAR_MODALIDAD">Cambio de Plan</option>
            <option value="CREAR_CLIENTE">Creacion de Clientes</option>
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

              const detalle =
                reg.detalleJson && typeof reg.detalleJson === "object"
                  ? (reg.detalleJson as Record<string, any>)
                  : {};

              const cambios = extraerCambios(detalle);
              const yaRevertido = Boolean(detalle.revertido);
              const esRevertible =
                (reg.accion === "REGISTRAR_COBRO" ||
                  reg.accion === "APLICAR_DESCUENTO") &&
                !yaRevertido;
              const esAmpliacionRevertible =
                reg.accion === "AMPLIAR_COBRANZA" && !yaRevertido;

              return (
                <div
                  key={reg.id}
                  className={`p-4 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                    yaRevertido
                      ? "bg-slate-50/80 opacity-75"
                      : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>

                      {yaRevertido && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-slate-200 text-slate-700 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                          Revertido
                        </span>
                      )}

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

                    <p
                      className={`text-sm leading-relaxed ${
                        yaRevertido
                          ? "line-through text-slate-500"
                          : "text-slate-800"
                      }`}
                    >
                      {reg.descripcion}
                    </p>

                    {cambios.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {cambios.map((c, i) => (
                          <span
                            key={`${reg.id}-${i}`}
                            className="inline-flex flex-wrap items-center gap-1 px-2 py-1 text-[11px] rounded-lg bg-slate-100 border border-slate-200 text-slate-700"
                          >
                            <span className="font-semibold text-slate-900">
                              {c.campo}:
                            </span>
                            <span className="text-slate-500 line-through">
                              {String(c.antes)}
                            </span>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="font-semibold text-[#09359A]">
                              {String(c.despues)}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:pt-0.5">
                    {esRevertible && (
                      <RevertirMovimientoModal
                        auditoriaId={reg.id}
                        accion={reg.accion}
                        descripcion={reg.descripcion}
                      />
                    )}

                    {esAmpliacionRevertible && (
                      <RevertirAmpliacionButton
                        auditoriaId={reg.id}
                        productoAgregado={detalle.productoAgregado}
                        conceptoAnterior={detalle.conceptoAnterior}
                      />
                    )}

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatearFechaHoraPy(reg.creadoEn)}</span>
                    </div>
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