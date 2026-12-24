"use client";

import { useState } from "react";
import { Lock, User, AlertCircle } from "lucide-react";
import { FinanpyBrand } from "@/components/ui/FinanpyBrand";

export default function LoginPage() {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ usuario, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Credenciales invalidas");
        setCargando(false);
        return;
      }

      window.location.href = "/";
    } catch {
      setError("No se pudo conectar con el servidor");
      setCargando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        background:
          "radial-gradient(circle at top right, #0058A8 0%, #003B73 55%, #02203F 100%)",
      }}
    >
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-white/15 overflow-hidden">
        <div
          className="p-6 text-center flex flex-col items-center"
          style={{
            background:
              "linear-gradient(125deg, #003B73 0%, #0058A8 50%, #006B3C 85%, #128A2A 100%)",
          }}
        >
          <FinanpyBrand size="lg" showSubtitle darkBg />
          <p className="text-xs text-blue-100/90 mt-3 font-medium">
            Acceso Autorizado al Sistema
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Usuario
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="Ingresa tu usuario"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Contrasena
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full py-2.5 px-4 disabled:opacity-50 text-white font-semibold text-sm rounded-xl transition-opacity hover:opacity-95 shadow-md"
            style={{
              background:
                "linear-gradient(90deg, #0058A8 0%, #00A37E 55%, #47B527 100%)",
            }}
          >
            {cargando ? "Verificando..." : "Ingresar al Sistema"}
          </button>
        </form>
      </div>
    </div>
  );
}