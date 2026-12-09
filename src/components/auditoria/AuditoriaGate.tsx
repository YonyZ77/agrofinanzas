"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";

export function AuditoriaGate() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError("Ingresa la contraseña de administrador.");
      return;
    }

    setCargando(true);
    try {
      const res = await fetch("/api/auditoria/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Contraseña incorrecta.");
        setCargando(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Error de conexion con el servidor.");
      setCargando(false);
    }
  };

  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div
          className="p-6 text-white text-center space-y-2"
          style={{
            background:
              "linear-gradient(120deg, #061B49 0%, #09359A 65%, #269E68 100%)",
          }}
        >
          <div className="w-12 h-12 rounded-2xl bg-white/15 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-[#7CE84B]" />
          </div>
          <h1 className="text-lg font-bold">Area Restringida - Auditoria</h1>
          <p className="text-xs text-blue-100/85">
            Ingresa la contraseña de administrador para consultar registros y
            realizar correcciones
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
              Contraseña del Administrador *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={mostrar ? "text" : "password"}
                required
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Contraseña de admin..."
                className="w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
              />
              <button
                type="button"
                onClick={() => setMostrar((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {mostrar ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {error && (
              <p className="mt-1.5 text-xs font-semibold text-red-600">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white rounded-xl hover:opacity-95 disabled:opacity-50 shadow-sm"
            style={{
              background:
                "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
            }}
          >
            <span>{cargando ? "Verificando..." : "Desbloquear Auditoria"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}