import Link from "next/link";
import { SearchX, Home, Users } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#09359A] flex items-center justify-center mx-auto">
          <SearchX className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900">
            Página o registro no encontrado
          </h1>
          <p className="text-sm text-slate-500">
            El recurso que buscás no existe o fue eliminado.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#061B49] text-white rounded-xl hover:bg-[#09359A] transition-colors"
          >
            <Home className="w-4 h-4" />
            Inicio
          </Link>

          <Link
            href="/clientes"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <Users className="w-4 h-4" />
            Clientes
          </Link>
        </div>
      </div>
    </div>
  );
}