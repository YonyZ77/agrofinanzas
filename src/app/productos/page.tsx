import { Package, CheckCircle2, Ban, Boxes } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductosClient } from "@/components/productos/ProductosClient";

export const dynamic = "force-dynamic";

export default async function ProductosPage() {
  const productos = await prisma.producto.findMany({
    include: {
      _count: { select: { cobranzas: true } },
    },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
  });

  const categoriasSet = new Set<string>();
  let activosCount = 0;
  let inactivosCount = 0;
  let stockTotal = 0;

  for (const p of productos) {
    if (p.categoria && p.categoria.trim()) {
      categoriasSet.add(p.categoria.trim());
    }
    if (p.activo) activosCount++;
    else inactivosCount++;
    stockTotal += p.stock;
  }

  const categorias = Array.from(categoriasSet).sort((a, b) =>
    a.localeCompare(b, "es")
  );

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div
          className="h-2 w-full"
          style={{
            background:
              "linear-gradient(90deg, #061B49 0%, #09359A 55%, #5FD136 100%)",
          }}
        />
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-6 h-6 text-[#09359A]" />
              Catálogo de Productos
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Administra tus artículos, precios sugeridos, costos y stock para
              agilizar nuevas ventas.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80 shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#27851B]" />
              <div>
                <span className="text-[10px] font-semibold text-slate-500 uppercase block">
                  Activos
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {activosCount}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Ban className="w-4 h-4 text-slate-400" />
              <div>
                <span className="text-[10px] font-semibold text-slate-500 uppercase block">
                  Inactivos
                </span>
                <span className="text-sm font-bold text-slate-700">
                  {inactivosCount}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[#09359A]" />
              <div>
                <span className="text-[10px] font-semibold text-slate-500 uppercase block">
                  Stock
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {stockTotal}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Buscador, Filtros y Tabla */}
      <ProductosClient
        productosIniciales={productos}
        categorias={categorias}
      />
    </div>
  );
}