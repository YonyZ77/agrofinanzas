"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ShieldAlert,
  Search,
  CheckCircle2,
  ArrowUpRight,
  Clock,
  Wallet,
} from "lucide-react";
import { formatGuaranies } from "@/lib/formatters";
import { useUI } from "@/components/ui/UIProvider";
import type {
  ClienteAlertaInforconf,
  ResumenInforconf,
} from "@/services/inforconf.service";

function formatearFecha(fecha: Date | string) {
  return new Date(fecha).toLocaleDateString("es-PY", {
    timeZone: "America/Asuncion",
  });
}

export function ListaInforconfClient({
  resumen,
}: {
  resumen: ResumenInforconf;
}) {
  const router = useRouter();
  const { toast } = useUI();

  const [filtro, setFiltro] = useState<"todos" | "posibles" | "marcados">(
    "posibles"
  );
  const [busqueda, setBusqueda] = useState("");
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const filtrados = resumen.clientes.filter((c) => {
    const coincideTexto =
      c.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      (c.ci && c.ci.includes(busqueda));
    if (!coincideTexto) return false;
    if (filtro === "posibles") return !c.enInforconf;
    if (filtro === "marcados") return c.enInforconf;
    return true;
  });

  const handleToggleInforconf = async (cliente: ClienteAlertaInforconf) => {
    setProcesandoId(cliente.clienteId);
    const nuevoEstado = !cliente.enInforconf;

    try {
      const res = await fetch(`/api/clientes/${cliente.clienteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: cliente.clienteNombre,
          enInforconf: nuevoEstado,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo actualizar",
          data.error || "Ocurrio un error al cambiar el estado."
        );
        return;
      }

      toast.success(
        nuevoEstado ? "Marcado en Inforconf" : "Quitado de Inforconf",
        `${cliente.clienteNombre} fue actualizado.`
      );
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo conectar con el servidor.");
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera Agrofinanzas */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        style={{
          background:
            "linear-gradient(120deg, #003B73 0%, #0058A8 55%, #006B3C 100%)",
        }}
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-amber-400/20 border border-amber-300/30 shrink-0">
            <ShieldAlert className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Alertas Inforconf (+90 días)
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90">
              Clientes con 90 o más días sin registrar pagos y seguimiento manual de Inforconf
            </p>
          </div>
        </div>
      </div>

      {/* Tarjetas Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm">
          <div className="flex items-center justify-between text-amber-700 text-xs font-semibold uppercase">
            <span>Posibles a Ingresar (+90d)</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {resumen.posiblesInforconf}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Aún no marcados en Inforconf
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-red-200 shadow-sm">
          <div className="flex items-center justify-between text-red-700 text-xs font-semibold uppercase">
            <span>Ya Marcados en Inforconf</span>
            <ShieldAlert className="w-4 h-4 text-red-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-700">
            {resumen.yaMarcados}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Seguimiento activo manual
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Saldo Total en Riesgo</span>
            <Wallet className="w-4 h-4 text-[#003B73]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#003B73]">
            {formatGuaranies(resumen.saldoTotalEnRiesgo)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Suma de créditos activos listados
          </p>
        </div>
      </div>

      {/* Tabla y Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80 self-start">
            <button
              type="button"
              onClick={() => setFiltro("posibles")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filtro === "posibles"
                  ? "bg-white text-amber-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Posibles (+90d) ({resumen.posiblesInforconf})
            </button>
            <button
              type="button"
              onClick={() => setFiltro("marcados")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filtro === "marcados"
                  ? "bg-white text-red-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              En Inforconf ({resumen.yaMarcados})
            </button>
            <button
              type="button"
              onClick={() => setFiltro("todos")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filtro === "todos"
                  ? "bg-white text-[#003B73] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Todos ({resumen.clientes.length})
            </button>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o CI..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Último Pago / Ref.</th>
                <th className="py-3 px-4 text-center">Días sin pago</th>
                <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No hay clientes en esta categoría.
                  </td>
                </tr>
              ) : (
                filtrados.map((c) => (
                  <tr key={c.clienteId} className="hover:bg-[#D9E4EC]/25">
                    <td className="py-3 px-4">
                      <Link
                        href={`/clientes/${c.clienteId}`}
                        className="font-semibold text-slate-900 hover:text-[#0058A8] inline-flex items-center gap-1"
                      >
                        {c.clienteNombre}
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </Link>
                      <p className="text-xs text-slate-500">
                        CI: {c.ci || "Sin CI"} • {c.creditosActivos}{" "}
                        {c.creditosActivos === 1
                          ? "crédito activo"
                          : "créditos activos"}
                      </p>
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {c.ultimoPagoFecha ? (
                        <span>{formatearFecha(c.ultimoPagoFecha)}</span>
                      ) : (
                        <span className="text-amber-700 font-medium">
                          Sin pagos (Ref: {formatearFecha(c.fechaReferencia)})
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full ${
                          c.diasSinPago >= 120
                            ? "bg-red-50 text-red-700"
                            : c.diasSinPago >= 90
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {c.diasSinPago} días
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-bold text-[#003B73] whitespace-nowrap">
                      {formatGuaranies(c.saldoPendiente)}
                    </td>

                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {c.enInforconf ? (
                        <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded-full">
                          En Inforconf
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-full">
                          Posible ingreso
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={procesandoId === c.clienteId}
                        onClick={() => handleToggleInforconf(c)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 ${
                          c.enInforconf
                            ? "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                            : "bg-amber-600 text-white hover:bg-amber-700"
                        }`}
                      >
                        {c.enInforconf ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#128A2A]" />
                            Quitar marca
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Marcar Inforconf
                          </>
                        )}
                      </button>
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