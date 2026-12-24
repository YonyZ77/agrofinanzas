"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, X, Search, ArrowUpRight, Users } from "lucide-react";
import { formatGuaranies } from "@/lib/formatters";
import { MontoPrivado } from "@/components/ui/MontoPrivado";
import type { DeudorAgrupado } from "@/services/resumen.service";

export function TarjetaSaldoDeudores({
  saldoPendiente,
  cobranzasActivas,
  deudores,
}: {
  saldoPendiente: number;
  cobranzasActivas: number;
  deudores: DeudorAgrupado[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const filtrados = deudores.filter(
    (d) =>
      d.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      (d.ci && d.ci.includes(busqueda))
  );

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setAbierto(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setAbierto(true);
          }
        }}
        title="Clic para ver ranking de clientes por deuda"
        className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:border-[#0058A8] hover:shadow transition-all cursor-pointer text-left"
      >
        <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
          <span>Saldo Pendiente</span>
          <AlertCircle className="w-4 h-4 text-amber-500" />
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          <MontoPrivado valorFormateado={formatGuaranies(saldoPendiente)} />
        </p>
        <p className="mt-1 text-xs text-slate-500 flex items-center justify-between">
          <span>
            En {cobranzasActivas.toLocaleString("es-PY")} creditos activos
          </span>
          <span className="text-[#0058A8] font-semibold">Ver ranking &rarr;</span>
        </p>
      </div>

      {abierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAbierto(false)}
        >
          <div
            className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Modal */}
            <div
              className="px-5 py-4 text-white flex items-center justify-between shrink-0"
              style={{
                background:
                  "linear-gradient(90deg, #003B73 0%, #0058A8 62%, #128A2A 100%)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[#47B527]" />
                <div>
                  <h3 className="text-base font-bold">
                    Ranking de Clientes por Saldo Pendiente
                  </h3>
                  <p className="text-xs text-blue-100/80">
                    {deudores.length} clientes con saldo activo • Ordenados de mayor a menor deuda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="text-blue-100 hover:text-white p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Buscador */}
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar cliente por nombre o CI..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
                />
              </div>
            </div>

            {/* Listado Ordenado */}
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {filtrados.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No se encontraron clientes con ese criterio.
                </div>
              ) : (
                filtrados.map((item, idx) => {
                  const porcentajePagado =
                    item.totalComprado > 0
                      ? Math.min(
                          100,
                          Math.round((item.totalPagado / item.totalComprado) * 100)
                        )
                      : 0;

                  return (
                    <Link
                      key={item.clienteId}
                      href={`/clientes/${item.clienteId}`}
                      onClick={() => setAbierto(false)}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-[#D9E4EC]/30 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            idx === 0
                              ? "bg-[#0058A8] text-white"
                              : idx === 1
                              ? "bg-[#128A2A] text-white"
                              : idx === 2
                              ? "bg-blue-100 text-[#0058A8]"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {idx + 1}
                        </span>

                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-[#0058A8] truncate flex items-center gap-1">
                            {item.clienteNombre}
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {item.creditosActivos}{" "}
                            {item.creditosActivos === 1
                              ? "credito activo"
                              : "creditos activos"}{" "}
                            - Pagado {porcentajePagado}% (
                            {formatGuaranies(item.totalPagado)})
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-bold text-amber-700 block">
                          {formatGuaranies(item.saldoTotal)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          de {formatGuaranies(item.totalComprado)}
                        </span>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}