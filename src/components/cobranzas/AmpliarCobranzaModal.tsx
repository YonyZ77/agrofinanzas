"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  PlusCircle,
  X,
  Save,
  Loader2,
  Calculator,
  CalendarDays,
  Search,
  Check,
  Package,
  UserCheck,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { InputGuaranies } from "@/components/ui/InputGuaranies";
import {
  hoyIsoParaguay,
  parsearMilesInput,
  parseFechaMediodiaUtc,
} from "@/lib/formatters";
import { sumarCicloParaguay } from "@/lib/fechas-cuotas";

interface ModalidadOption {
  id: number;
  nombre: string;
  diasCiclo?: number;
}

interface ProductoCatalogo {
  id: number;
  codigo: string | null;
  nombre: string;
  categoria: string | null;
  precio: number;
  costo: number | null;
  costoInstalacion: number;
  costoFlete: number;
  stock: number;
}

function formatearFechaCuotaParaguay(
  fechaBaseIso: string,
  indiceCuota0Based: number,
  diasCiclo: number,
  nombreModalidad: string
): string {
  const base = parseFechaMediodiaUtc(fechaBaseIso);
  if (!base) return "-";

  const fecha = sumarCicloParaguay(
    base,
    indiceCuota0Based,
    diasCiclo,
    nombreModalidad
  );

  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "America/Asuncion",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(fecha);
}

function gs(valor: number): string {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

export function AmpliarCobranzaModal({
  cobranzaId,
  clienteNombre,
  conceptoActual,
  saldoActual,
  pagadoActual,
  modalidadActualId,
  modalidades,
}: {
  cobranzaId: number;
  clienteNombre: string;
  conceptoActual: string;
  saldoActual: number;
  pagadoActual: number;
  modalidadActualId: number;
  modalidades: ModalidadOption[];
}) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Catálogo de productos
  const [productos, setProductos] = useState<ProductoCatalogo[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [productoId, setProductoId] = useState<string>("");
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);

  // Formulario
  const [cobrador, setCobrador] = useState("");
  const [productoNuevo, setProductoNuevo] = useState("");
  const [precioAdicional, setPrecioAdicional] = useState("");
  const [costoAdicional, setCostoAdicional] = useState("");
  const [costoInstalacion, setCostoInstalacion] = useState("");
  const [costoFlete, setCostoFlete] = useState("");
  const [entregaAdicional, setEntregaAdicional] = useState("");
  const [nuevasCuotas, setNuevasCuotas] = useState("6");
  const [modalidadPagoId, setModalidadPagoId] = useState(
    String(modalidadActualId)
  );
  const [fechaInicio, setFechaInicio] = useState(hoyIsoParaguay);

  // Modalidades sin "Contado" (no aplica para refinanciar en cuotas)
  const modalidadesFinanciables = useMemo(() => {
    const filtradas = modalidades.filter((m) => m.id !== 0);
    return filtradas.length > 0 ? filtradas : modalidades;
  }, [modalidades]);

  // Bloquear scroll del fondo y cerrar con Escape
  useEffect(() => {
    if (!abierto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !guardando) {
        setAbierto(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [abierto, guardando]);

  // Cargar catálogo al abrir
  useEffect(() => {
    if (!abierto || productos.length > 0) return;
    let cancelado = false;
    const cargar = async () => {
      setCargandoProductos(true);
      try {
        const res = await fetch("/api/productos");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelado && Array.isArray(data)) {
          setProductos(data);
        }
      } catch {
        // Si falla la carga del catálogo igual se puede escribir manualmente
      } finally {
        if (!cancelado) setCargandoProductos(false);
      }
    };
    cargar();
    return () => {
      cancelado = true;
    };
  }, [abierto, productos.length]);

  const productosFiltrados = useMemo(() => {
    const q = productoNuevo.trim().toLowerCase();
    if (!q) return productos.slice(0, 8);
    return productos
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          (p.codigo && p.codigo.toLowerCase().includes(q)) ||
          (p.categoria && p.categoria.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [productos, productoNuevo]);

  const handleSeleccionarProducto = (prod: ProductoCatalogo) => {
    setProductoId(String(prod.id));
    setProductoNuevo(prod.nombre);
    setPrecioAdicional(prod.precio > 0 ? String(prod.precio) : "");
    setCostoAdicional(prod.costo && prod.costo > 0 ? String(prod.costo) : "");
    setCostoInstalacion(
      prod.costoInstalacion > 0 ? String(prod.costoInstalacion) : ""
    );
    setCostoFlete(prod.costoFlete > 0 ? String(prod.costoFlete) : "");
    setMostrarSugerencias(false);
  };

  const precioAddNum = Math.max(
    0,
    Math.round(parsearMilesInput(precioAdicional))
  );
  const costoBaseNum = Math.max(
    0,
    Math.round(parsearMilesInput(costoAdicional))
  );
  const instNum = Math.max(0, Math.round(parsearMilesInput(costoInstalacion)));
  const fleteNum = Math.max(0, Math.round(parsearMilesInput(costoFlete)));
  const entregaAddNum = Math.max(
    0,
    Math.round(parsearMilesInput(entregaAdicional))
  );
  const cuotasNum = Math.min(
    120,
    Math.max(1, Math.round(Number(nuevasCuotas) || 1))
  );

  const hayCostos =
    costoAdicional.trim() !== "" ||
    costoInstalacion.trim() !== "" ||
    costoFlete.trim() !== "";
  const costoTotalCalculado = costoBaseNum + instNum + fleteNum;
  const gananciaEstimada =
    hayCostos && precioAddNum > 0 ? precioAddNum - costoTotalCalculado : null;

  const nuevoSaldoUnificado = Math.max(
    0,
    saldoActual + precioAddNum - entregaAddNum
  );
  const nuevaCuotaEstimada =
    nuevoSaldoUnificado > 0 ? Math.ceil(nuevoSaldoUnificado / cuotasNum) : 0;

  const modalidadSeleccionada = useMemo(() => {
    const found = modalidades.find((m) => String(m.id) === modalidadPagoId);
    return found ?? { id: 4, nombre: "Mensual", diasCiclo: 30 };
  }, [modalidades, modalidadPagoId]);

  const cronogramaCuotas = useMemo(() => {
    if (nuevoSaldoUnificado <= 0) return [];
    const lista: Array<{ numero: number; fecha: string; monto: number }> = [];
    let restante = nuevoSaldoUnificado;

    for (let i = 0; i < cuotasNum; i++) {
      const esUltima = i === cuotasNum - 1;
      const montoCuota = esUltima
        ? restante
        : Math.min(restante, nuevaCuotaEstimada);
      restante = Math.max(0, restante - montoCuota);

      lista.push({
        numero: i + 1,
        fecha: formatearFechaCuotaParaguay(
          fechaInicio,
          i,
          modalidadSeleccionada.diasCiclo || 30,
          modalidadSeleccionada.nombre
        ),
        monto: montoCuota,
      });

      if (restante === 0) break;
    }

    return lista;
  }, [
    nuevoSaldoUnificado,
    cuotasNum,
    nuevaCuotaEstimada,
    fechaInicio,
    modalidadSeleccionada,
  ]);

  const abrirModal = () => {
    setCobrador("");
    setProductoId("");
    setProductoNuevo("");
    setPrecioAdicional("");
    setCostoAdicional("");
    setCostoInstalacion("");
    setCostoFlete("");
    setEntregaAdicional("");
    setNuevasCuotas("6");
    setModalidadPagoId(String(modalidadActualId));
    setFechaInicio(hoyIsoParaguay());
    setMostrarSugerencias(false);
    setAbierto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productoNuevo.trim()) {
      toast.error(
        "Campo requerido",
        "Ingresá el nombre del producto a sumar."
      );
      return;
    }
    if (precioAddNum <= 0) {
      toast.error(
        "Precio inválido",
        "El precio del nuevo producto debe ser mayor a 0."
      );
      return;
    }
    if (entregaAddNum > saldoActual + precioAddNum) {
      toast.error(
        "Entrega inválida",
        "La entrega supera el nuevo saldo total."
      );
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/cobranzas/${cobranzaId}/ampliar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productoNuevo: productoNuevo.trim(),
          precioAdicional: precioAddNum,
          costoAdicional: hayCostos ? costoTotalCalculado : null,
          entregaAdicional: entregaAddNum,
          nuevasCuotasRestantes: cuotasNum,
          modalidadPagoId: Number(modalidadPagoId),
          fechaInicio,
          cobrador: cobrador.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Error al sumar producto",
          data.error || "No se pudo unificar la deuda."
        );
        return;
      }

      toast.success(
        "Deuda unificada",
        `Se agregó "${productoNuevo.trim()}" y se recalcularon las cuotas.`
      );
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  const modalContent =
    abierto && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4">
            <div className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden">
              {/* Cabecera */}
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-[#003B73] text-white flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-base font-bold leading-snug">
                    Sumar Producto a Deuda Activa
                  </h3>
                  <p className="text-xs text-blue-100/90 mt-0.5 line-clamp-2">
                    {clienteNombre} • Cuenta actual: {conceptoActual}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  disabled={guardando}
                  className="p-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex flex-col flex-1 min-h-0"
              >
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain touch-pan-y flex-1">
                  {/* Resumen previo */}
                  <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="p-3 flex flex-col justify-between">
                      <span className="text-slate-500">Pagado anterior</span>
                      <strong className="text-sm text-[#27851B] mt-0.5">
                        {gs(pagadoActual)}
                      </strong>
                    </div>
                    <div className="p-3 flex flex-col justify-between">
                      <span className="text-slate-500">Saldo pendiente</span>
                      <strong className="text-sm text-amber-700 mt-0.5">
                        {gs(saldoActual)}
                      </strong>
                    </div>
                  </div>

                  {/* Vendido por / Cobrador */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Vendido por / Cobrador
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={cobrador}
                        onChange={(e) => setCobrador(e.target.value)}
                        placeholder="Usuario actual si queda vacío"
                        className="w-full h-10 pl-9 pr-3 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

                  {/* Buscador unificado de Producto / Catálogo */}
                  <div className="relative">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase">
                        <Package className="w-3.5 h-3.5 text-[#09359A]" />
                        Nuevo Producto a Agregar *
                      </label>
                      {productoId && (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-[#5FD136]/15 text-[#1E6B14] rounded-full">
                            <Check className="w-3 h-3" />
                            Del catálogo
                          </span>
                          <button
                            type="button"
                            onClick={() => setProductoId("")}
                            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                          >
                            Desvincular
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={productoNuevo}
                        onFocus={() => setMostrarSugerencias(true)}
                        onBlur={() =>
                          setTimeout(() => setMostrarSugerencias(false), 180)
                        }
                        onChange={(e) => {
                          setProductoNuevo(e.target.value);
                          if (productoId) setProductoId("");
                          setMostrarSugerencias(true);
                        }}
                        placeholder="Buscar en catálogo o escribir producto..."
                        className="w-full h-10 pl-9 pr-9 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                      {cargandoProductos && (
                        <Loader2 className="w-4 h-4 animate-spin text-[#09359A] absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>

                    {mostrarSugerencias && productosFiltrados.length > 0 && (
                      <div className="mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-20 max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {productosFiltrados.map((p) => {
                          const sel = String(p.id) === productoId;
                          const meta: string[] = [gs(p.precio)];
                          if (p.codigo) meta.push(`Cód: ${p.codigo}`);
                          if (p.categoria) meta.push(p.categoria);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSeleccionarProducto(p);
                              }}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                sel
                                  ? "bg-blue-50 text-[#003B73]"
                                  : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="block text-xs font-semibold truncate">
                                  {p.nombre}
                                </span>
                                <span className="block text-[11px] text-slate-500 truncate">
                                  {meta.join(" · ")}
                                </span>
                              </div>
                              {sel && (
                                <Check className="w-4 h-4 text-[#09359A] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Precios y costos (mismo orden que Nueva Venta) */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Precio Producto (Gs.) *
                      </label>
                      <InputGuaranies
                        required
                        placeholder="300.000"
                        value={precioAdicional}
                        onValueChange={(val) => setPrecioAdicional(val)}
                        className="w-full px-3 py-2 text-sm font-semibold bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Costo Base (Gs.)
                      </label>
                      <InputGuaranies
                        placeholder="200.000"
                        value={costoAdicional}
                        onValueChange={(val) => setCostoAdicional(val)}
                        className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Instalación (Gs.)
                      </label>
                      <InputGuaranies
                        placeholder="0"
                        value={costoInstalacion}
                        onValueChange={(val) => setCostoInstalacion(val)}
                        className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Flete (Gs.)
                      </label>
                      <InputGuaranies
                        placeholder="0"
                        value={costoFlete}
                        onValueChange={(val) => setCostoFlete(val)}
                        className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

                  {(hayCostos || precioAddNum > 0) && (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        Costo Total:{" "}
                        <strong className="text-slate-900">
                          {gs(costoTotalCalculado)}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Suma Venta:{" "}
                        <strong className="text-[#003B73]">
                          {gs(precioAddNum)}
                        </strong>
                      </span>
                      {gananciaEstimada !== null && (
                        <span
                          className={`font-semibold ${
                            gananciaEstimada >= 0
                              ? "text-[#27851B]"
                              : "text-rose-600"
                          }`}
                        >
                          Ganancia: {gs(gananciaEstimada)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Plan de Pago (después de producto y costos) */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                        Plan de Pago / Frecuencia *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {modalidadesFinanciables.map((m) => {
                          const sel = String(m.id) === modalidadPagoId;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setModalidadPagoId(String(m.id))}
                              className={`px-2 py-2 rounded-lg text-xs font-semibold border transition-colors text-center ${
                                sel
                                  ? "bg-[#003B73] text-white border-[#003B73] shadow-sm"
                                  : "bg-white text-slate-700 border-slate-300 hover:bg-blue-50/40"
                              }`}
                            >
                              {m.nombre}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                          Cuotas Restantes *
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          required
                          min={1}
                          max={120}
                          value={nuevasCuotas}
                          onChange={(e) => setNuevasCuotas(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                          Entrega Hoy (Gs.)
                        </label>
                        <InputGuaranies
                          placeholder="0"
                          value={entregaAdicional}
                          onValueChange={(val) => setEntregaAdicional(val)}
                          className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        1ra Cuota Nueva *
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaInicio}
                        onChange={(e) => setFechaInicio(e.target.value)}
                        className="w-full px-3 py-2 text-sm sm:text-xs bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

                  {/* Resumen de cálculo */}
                  <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 grid grid-cols-2 items-center gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Calculator className="w-5 h-5 text-[#09359A] shrink-0" />
                      <div className="text-xs min-w-0">
                        <span className="text-slate-600 block">
                          Nuevo Saldo Total:
                        </span>
                        <strong className="text-sm text-[#003B73] block truncate">
                          {gs(nuevoSaldoUnificado)}
                        </strong>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <span className="text-slate-600 block">Nueva Cuota:</span>
                      <strong className="text-sm text-[#27851B] whitespace-nowrap">
                        {cronogramaCuotas.length} x {gs(nuevaCuotaEstimada)}
                      </strong>
                    </div>
                  </div>

                  {/* Cronograma */}
                  {cronogramaCuotas.length > 0 && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-[#09359A]" />
                          Cronograma de Cuotas Nuevas ({cronogramaCuotas.length})
                        </span>
                        <span className="text-[11px] font-normal text-slate-500">
                          Plan {modalidadSeleccionada.nombre}
                        </span>
                      </div>

                      <div className="max-h-44 overflow-y-auto overscroll-contain divide-y divide-slate-100 text-xs">
                        {cronogramaCuotas.map((cuota) => (
                          <div
                            key={cuota.numero}
                            className="px-3 py-2 flex items-center justify-between hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-[#09359A] font-bold text-[11px]">
                                #{cuota.numero}
                              </span>
                              <span className="text-slate-700 capitalize">
                                {cuota.fecha}
                              </span>
                            </div>
                            <span className="font-semibold text-slate-900">
                              {gs(cuota.monto)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer fijo */}
                <div className="px-4 sm:px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    disabled={guardando}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white rounded-xl transition-opacity shadow-sm disabled:opacity-60 hover:opacity-95"
                    style={{
                      background:
                        "linear-gradient(90deg, #0058A8 0%, #00A37E 55%, #47B527 100%)",
                    }}
                  >
                    {guardando ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {guardando
                        ? "Unificando..."
                        : "Sumar y Recalcular Cuotas"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#09359A] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
        title="Agregar otro producto a esta misma deuda y recalcular cuotas"
      >
        <PlusCircle className="w-3.5 h-3.5" />
        <span>Sumar Producto</span>
      </button>

      {modalContent}
    </>
  );
}
