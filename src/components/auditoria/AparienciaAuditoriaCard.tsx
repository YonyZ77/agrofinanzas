"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ui/ThemeProvider";

export function AparienciaAuditoriaCard() {
  const { tema, setTema } = useTheme();
  const esOscuro = tema === "dark";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-0.5">
        <h2 className="text-sm font-bold text-slate-900">
          Apariencia del sistema
        </h2>
        <p className="text-xs text-slate-500">
          Cambia entre modo claro y modo oscuro en todos los módulos y formularios.
        </p>
      </div>

      <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-xl self-start sm:self-auto">
        <button
          type="button"
          onClick={() => setTema("light")}
          aria-pressed={!esOscuro}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            !esOscuro
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Sun className="w-3.5 h-3.5 text-amber-500" />
          Claro
        </button>

        <button
          type="button"
          onClick={() => setTema("dark")}
          aria-pressed={esOscuro}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            esOscuro
              ? "bg-[#061B49] text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Moon className="w-3.5 h-3.5 text-[#7CE84B]" />
          Oscuro
        </button>
      </div>
    </div>
  );
}