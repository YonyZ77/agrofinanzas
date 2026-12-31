"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  X,
  Save,
  Loader2,
  Package,
  Tag,
  Truck,
  Barcode,
  Percent,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { InputGuaranies } from "@/components/ui/InputGuaranies";
import { formatGuaranies, parsearMilesInput } from "@/lib/formatters";

export interface ProductoItem {
  id: number;
  codigo: string | null;
  nombre: string;
  categoria: string | null;
  proveedor: string | null;
  descripcion: string | null;
  costo: number | null;
  costoInstalacion: number;
  costoFlete: number;
  precio: number;
  stock: number;
  activo: boolean;
  _count?: {
    cobranzas: number;
  };
}

interface ProductoFormModalProps {
  modo: "crear" | "editar";
  producto?: ProductoItem;
  categoriasSugeridas?: string[];
  onSuccess?: (producto: ProductoItem) => void;
}

function calcularPrecioConMargen(costoVal: number, pctVal: number): string {
  if (!Number.isFinite(costoVal) || costoVal <= 0) return "";
  const pct = Number.isFinite(pctVal) ? pctVal : 0;
  const sugerido = Math.round(costoVal * (1 + pct / 100));
  return sugerido > 0 ? String(sugerido) : "";
}

function calcularPorcentajeDesdePrecios(
  costoVal: number | null,
  precioVal: number
): string {
  if (!costoVal || costoVal <= 0 || precioVal <= 0) return "20";
  const pct = ((precioVal - costoVal) / costoVal) * 100;
  if (!Number.isFinite(pct)) return "20";
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}

export function ProductoFormModal({
  modo,
  producto,
  categoriasSugeridas = [],
  onSuccess,
}: ProductoFormModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [costo, setCosto] = useState("");
  const [costoInstalacion, setCostoInstalacion] = useState("");
  const [costoFlete, setCostoFlete] = useState("");
  const [porcentajeGanancia, setPorcentajeGanancia] = useState("20");
  const [precio, setPrecio] = useState("");
  const [stock, setStock] = useState("0");
  const [activo, setActivo] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const cargarEstadoInicial = () => {
    if (modo === "editar" && producto) {
      setCodigo(producto.codigo ?? "");
      setNombre(producto.nombre);
      setCategoria(producto.categoria ?? "");
      setProveedor(producto.proveedor ?? "");
      setDescripcion(producto.descripcion ?? "");
      setCosto(producto.costo !== null ? String(producto.costo) : "");
      setCostoInstalacion(
        producto.costoInstalacion > 0 ? String(producto.costoInstalacion) : ""
      );
      setCostoFlete(producto.costoFlete > 0 ? String(producto.costoFlete) : "");
      const costoTotalInit =
        producto.costo !== null ||
        producto.costoInstalacion > 0 ||
        producto.costoFlete > 0
          ? (producto.costo ?? 0) +
            (producto.costoInstalacion ?? 0) +
            (producto.costoFlete ?? 0)
          : null;
      setPorcentajeGanancia(
        calcularPorcentajeDesdePrecios(costoTotalInit, producto.precio)
      );
      setPrecio(String(producto.precio));
      setStock(String(producto.stock ?? 0));
      setActivo(producto.activo);
    } else {
      setCodigo("");
      setNombre("");
      setCategoria("");
      setProveedor("");
      setDescripcion("");
      setCosto("");
      setCostoInstalacion("");
      setCostoFlete("");
      setPorcentajeGanancia("20");
      setPrecio("");
      setStock("0");
      setActivo(true);
    }
  };

  const abrirModal = () => {
    cargarEstadoInicial();
    setAbierto(true);
  };

  const recalcularPrecioDesdeCostos = (
    cVal: string,
    iVal: string,
    fVal: string,
    pctStr: string
  ) => {
    const base = cVal.trim() !== "" ? parsearMilesInput(cVal) : 0;
    const inst = iVal.trim() !== "" ? parsearMilesInput(iVal) : 0;
    const flete = fVal.trim() !== "" ? parsearMilesInput(fVal) : 0;
    const total = base + inst + flete;
    const pctActual = Number(pctStr.replace(",", "."));
    if (total > 0 && Number.isFinite(pctActual)) {
      setPrecio(calcularPrecioConMargen(total, pctActual));
    } else if (cVal.trim() === "" && iVal.trim() === "" && fVal.trim() === "") {
      setPrecio("");
    }
  };

  const handleCostoChange = (val: string) => {
    setCosto(val);
    recalcularPrecioDesdeCostos(
      val,
      costoInstalacion,
      costoFlete,
      porcentajeGanancia
    );
  };

  const handleCostoInstalacionChange = (val: string) => {
    setCostoInstalacion(val);
    recalcularPrecioDesdeCostos(costo, val, costoFlete, porcentajeGanancia);
  };

  const handleCostoFleteChange = (val: string) => {
    setCostoFlete(val);
    recalcularPrecioDesdeCostos(
      costo,
      costoInstalacion,
      val,
      porcentajeGanancia
    );
  };

  const handlePorcentajeChange = (val: string) => {
    // Permitir números, punto o coma
    if (val !== "" && !/^-?\d*[.,]?\d*$/.test(val)) return;
    setPorcentajeGanancia(val);
    recalcularPrecioDesdeCostos(costo, costoInstalacion, costoFlete, val);
  };

  const handlePrecioChange = (val: string) => {
    setPrecio(val);
    const totalActual =
      (costo.trim() !== "" ? parsearMilesInput(costo) : 0) +
      (costoInstalacion.trim() !== "" ? parsearMilesInput(costoInstalacion) : 0) +
      (costoFlete.trim() !== "" ? parsearMilesInput(costoFlete) : 0);
    const precioActual = val.trim() !== "" ? parsearMilesInput(val) : 0;
    if (totalActual > 0 && precioActual > 0) {
      setPorcentajeGanancia(
        calcularPorcentajeDesdePrecios(totalActual, precioActual)
      );
    }
  };

  const costoNum = costo.trim() !== "" ? parsearMilesInput(costo) : null;
  const instalacionNum =
    costoInstalacion.trim() !== "" ? parsearMilesInput(costoInstalacion) : 0;
  const fleteNum =
    costoFlete.trim() !== "" ? parsearMilesInput(costoFlete) : 0;
  const hayCostos =
    costoNum !== null || instalacionNum > 0 || fleteNum > 0;
  const costoTotalNum = hayCostos
    ? (costoNum ?? 0) + instalacionNum + fleteNum
    : null;
  const precioNum = parsearMilesInput(precio);
  const gananciaEstimada =
    costoTotalNum !== null && costoTotalNum > 0 && precioNum > 0
      ? precioNum - costoTotalNum
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (nombre.trim().length < 2) {
      toast.warning(
        "Nombre requerido",
        "Ingresa un nombre de al menos 2 caracteres."
      );
      return;
    }

    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      toast.warning(
        "Precio inválido",
        "El precio de venta debe ser mayor a Gs. 0."
      );
      return;
    }

    const stockNum = Math.max(0, Math.round(Number(stock) || 0));

    const payload = {
      codigo: codigo.trim() || null,
      nombre: nombre.trim(),
      categoria: categoria.trim() || null,
      proveedor: proveedor.trim() || null,
      descripcion: descripcion.trim() || null,
      costo: costoNum,
      costoInstalacion: instalacionNum,
      costoFlete: fleteNum,
      precio: precioNum,
      stock: stockNum,
      activo,
    };

    setGuardando(true);
    try {
      const url =
        modo === "editar" && producto
          ? `/api/productos/${producto.id}`
          : "/api/productos";
      const method = modo === "editar" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          modo === "editar"
            ? "No se pudo actualizar"
            : "No se pudo crear el producto",
          data.error || "Verifica los datos e intenta nuevamente."
        );
        return;
      }

      toast.success(
        modo === "editar" ? "Producto actualizado" : "Producto creado",
        `"${data.nombre}" quedó guardado en el catálogo.`
      );

      setAbierto(false);
      onSuccess?.(data);
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      {modo === "crear" ? (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#5FD136] hover:bg-[#52ba2d] text-[#061B49] rounded-xl transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo Producto
        </button>
      ) : (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-[#09359A] hover:bg-blue-50 rounded-lg transition-colors"
          title="Editar producto"
        >
          <Pencil className="w-4 h-4" />
        </button>
      )}

      {mounted &&
        abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
              {/* Cabecera */}
              <div className="px-5 py-4 bg-[#061B49] text-white flex items-center justify-between shrink-0">
                <div className="min-w-0 pr-2">
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#5FD136]" />
                    {modo === "editar" ? "Editar Producto" : "Nuevo Producto"}
                  </h3>
                  <p className="text-xs text-blue-200 truncate">
                    {modo === "editar" && producto
                      ? producto.nombre
                      : "Agrega un artículo al catálogo de ventas"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/15 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="p-5 space-y-4 overflow-y-auto"
              >
                {/* Nombre y Código */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nombre del Producto *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej: Lavarropas Midas 8kg"
                      className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Código / SKU
                    </label>
                    <div className="relative">
                      <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                        placeholder="Opcional"
                        className="w-full pl-8 pr-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Categoría y Proveedor */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Categoría
                    </label>
                    <div className="relative">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        list="categorias-productos-list"
                        value={categoria}
                        onChange={(e) => setCategoria(e.target.value)}
                        placeholder="Ej: Electrodomésticos, Muebles..."
                        className="w-full pl-8 pr-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                      <datalist id="categorias-productos-list">
                        {categoriasSugeridas.map((cat) => (
                          <option key={cat} value={cat} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Proveedor
                    </label>
                    <div className="relative">
                      <Truck className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={proveedor}
                        onChange={(e) => setProveedor(e.target.value)}
                        placeholder="Ej: Laser Import"
                        className="w-full pl-8 pr-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Costo Base + % Ganancia + Precio de Venta Sugerido */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Costo Base (Gs.)
                    </label>
                    <InputGuaranies
                      placeholder="Ej: 1.000.000"
                      value={costo}
                      onValueChange={handleCostoChange}
                      className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Margen %
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={porcentajeGanancia}
                        onChange={(e) => handlePorcentajeChange(e.target.value)}
                        placeholder="20"
                        className="w-full pl-2.5 pr-6 py-2 text-sm font-semibold text-center bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                      <Percent className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Precio Venta Sugerido (Gs.) *
                    </label>
                    <InputGuaranies
                      required
                      placeholder="0"
                      value={precio}
                      onValueChange={handlePrecioChange}
                      className="w-full px-3 py-2 text-sm font-bold bg-white text-[#09359A] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>
                </div>

                {/* Costos adicionales: Instalación y Flete */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Costo Instalación (Gs.)
                    </label>
                    <InputGuaranies
                      placeholder="0"
                      value={costoInstalacion}
                      onValueChange={handleCostoInstalacionChange}
                      className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Costo Flete (Gs.)
                    </label>
                    <InputGuaranies
                      placeholder="0"
                      value={costoFlete}
                      onValueChange={handleCostoFleteChange}
                      className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>
                </div>

                {/* Resumen de ganancia + Stock */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="sm:col-span-2">
                    {costoTotalNum !== null &&
                    costoTotalNum > 0 &&
                    gananciaEstimada !== null ? (
                      <div className="p-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600">
                          Ganancia estimada (sobre costo total{" "}
                          {formatGuaranies(costoTotalNum)}):
                        </span>
                        <span
                          className={`font-bold shrink-0 ${
                            gananciaEstimada >= 0
                              ? "text-[#27851B]"
                              : "text-red-600"
                          }`}
                        >
                          {formatGuaranies(gananciaEstimada)}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 py-2">
                        Al escribir el costo se calcula el precio con el{" "}
                        {porcentajeGanancia || "20"}% automáticamente.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Stock
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>
                </div>

                {/* Descripción */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Descripción / Detalles (Opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Modelo, garantía, observaciones..."
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                {/* Estado activo */}
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={activo}
                    onChange={(e) => setActivo(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#09359A] focus:ring-[#09359A]"
                  />
                  Producto activo (disponible para nuevas ventas)
                </label>

                {/* Botones */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    disabled={guardando}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#5FD136] hover:bg-[#52ba2d] text-[#061B49] rounded-xl transition-colors shadow-sm disabled:opacity-60"
                  >
                    {guardando ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {guardando
                        ? "Guardando..."
                        : modo === "editar"
                        ? "Guardar Cambios"
                        : "Crear Producto"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}