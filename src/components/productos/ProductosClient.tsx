"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Power,
  Trash2,
  Package,
  Tag,
  Truck,
  Barcode,
  Loader2,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { formatGuaranies } from "@/lib/formatters";
import {
  ProductoFormModal,
  type ProductoItem,
} from "@/components/productos/ProductoFormModal";

interface ProductosClientProps {
  productosIniciales: ProductoItem[];
  categorias: string[];
}

export function ProductosClient({
  productosIniciales,
  categorias,
}: ProductosClientProps) {
  const router = useRouter();
  const { toast, confirm } = useUI();

  const [busqueda, setBusqueda] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("TODAS");
  const [estadoFiltro, setEstadoFiltro] = useState<
    "TODOS" | "ACTIVOS" | "INACTIVOS"
  >("TODOS");
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productosIniciales.filter((p) => {
      if (estadoFiltro === "ACTIVOS" && !p.activo) return false;
      if (estadoFiltro === "INACTIVOS" && p.activo) return false;
      if (
        categoriaFiltro !== "TODAS" &&
        (p.categoria || "Sin categoría") !== categoriaFiltro
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.codigo?.toLowerCase().includes(q) ?? false) ||
        (p.proveedor?.toLowerCase().includes(q) ?? false) ||
        (p.categoria?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [productosIniciales, busqueda, categoriaFiltro, estadoFiltro]);

  const handleToggleActivo = async (producto: ProductoItem) => {
    const nuevoEstado = !producto.activo;
    setProcesandoId(producto.id);
    try {
      const res = await fetch(`/api/productos/${producto.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo: nuevoEstado }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo cambiar el estado",
          data.error || "Intenta nuevamente."
        );
        return;
      }

      toast.success(
        nuevoEstado ? "Producto activado" : "Producto desactivado",
        `"${producto.nombre}" ahora está ${nuevoEstado ? "activo" : "inactivo"}.`
      );
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setProcesandoId(null);
    }
  };

  const handleEliminar = async (producto: ProductoItem) => {
    const ventasVinculadas = producto._count?.cobranzas ?? 0;
    const ok = await confirm({
      title: `¿Eliminar "${producto.nombre}"?`,
      message:
        ventasVinculadas > 0
          ? `Este producto tiene ${ventasVinculadas} venta(s) asociada(s). Las ventas no se borrarán, pero quedarán sin vínculo al catálogo. Si solo quieres ocultarlo, mejor desactívalo.`
          : "Esta acción eliminará el producto del catálogo de forma permanente.",
      confirmText: "Sí, eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    });
    if (!ok) return;

    setProcesandoId(producto.id);
    try {
      const res = await fetch(`/api/productos/${producto.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo eliminar",
          data.error || "Intenta nuevamente."
        );
        return;
      }

      toast.success(
        "Producto eliminado",
        `"${producto.nombre}" fue eliminado del catálogo.`
      );
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de búsqueda y filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, código, categoría o proveedor..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          >
            <option value="TODAS">Todas las categorías</option>
            {categorias.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={estadoFiltro}
            onChange={(e) =>
              setEstadoFiltro(
                e.target.value as "TODOS" | "ACTIVOS" | "INACTIVOS"
              )
            }
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#09359A]"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVOS">Solo activos</option>
            <option value="INACTIVOS">Solo inactivos</option>
          </select>

          <ProductoFormModal modo="crear" categoriasSugeridas={categorias} />
        </div>
      </div>

      {/* Tabla de productos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              No se encontraron productos
            </p>
            <p className="text-xs text-slate-400">
              {productosIniciales.length === 0
                ? "Crea tu primer producto usando el botón \"Nuevo Producto\"."
                : "Prueba ajustando la búsqueda o los filtros."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-4">Categoría / Proveedor</th>
                  <th className="py-3 px-4 text-right">Costo Total</th>
                  <th className="py-3 px-4 text-right">Precio Venta</th>
                  <th className="py-3 px-4 text-center">Stock</th>
                  <th className="py-3 px-4 text-center">Ventas</th>
                  <th className="py-3 px-4 text-center">Estado</th>
                  <th className="py-3 px-4 text-center w-32">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((p) => {
                  const costoTotal =
                    p.costo !== null
                      ? p.costo + p.costoInstalacion + p.costoFlete
                      : null;
                  const cargando = procesandoId === p.id;

                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-blue-50/30 transition-colors ${
                        !p.activo ? "opacity-65 bg-slate-50/60" : ""
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {p.nombre}
                        </div>
                        {p.codigo && (
                          <div className="inline-flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                            <Barcode className="w-3 h-3" />
                            {p.codigo}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 space-y-1">
                        {p.categoria ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                            <Tag className="w-3 h-3 text-slate-400" />
                            {p.categoria}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                        {p.proveedor && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <Truck className="w-3 h-3 text-slate-400" />
                            {p.proveedor}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right text-slate-600 whitespace-nowrap">
                        {costoTotal !== null
                          ? formatGuaranies(costoTotal)
                          : "-"}
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-[#09359A] whitespace-nowrap">
                        {formatGuaranies(p.precio)}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2.25rem] px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            p.stock > 0
                              ? "bg-blue-50 text-[#09359A]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center text-slate-600">
                        {p._count?.cobranzas ?? 0}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            p.activo
                              ? "bg-[#5FD136]/20 text-[#27851B]"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {p.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <ProductoFormModal
                            modo="editar"
                            producto={p}
                            categoriasSugeridas={categorias}
                          />

                          <button
                            type="button"
                            disabled={cargando}
                            onClick={() => handleToggleActivo(p)}
                            className={`inline-flex items-center justify-center p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                              p.activo
                                ? "text-amber-600 hover:bg-amber-50"
                                : "text-[#27851B] hover:bg-[#5FD136]/15"
                            }`}
                            title={
                              p.activo
                                ? "Desactivar producto"
                                : "Reactivar producto"
                            }
                          >
                            {cargando ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Power className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={cargando}
                            onClick={() => handleEliminar(p)}
                            className="inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Eliminar producto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}   