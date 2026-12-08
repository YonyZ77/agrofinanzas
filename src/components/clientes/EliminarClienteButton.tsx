"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, X, Lock, Eye, EyeOff, AlertTriangle } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface EliminarClienteButtonProps {
  clienteId: number;
  clienteNombre: string;
  redirectAfter?: boolean;
  variant?: "default" | "icon";
}

export function EliminarClienteButton({
  clienteId,
  clienteNombre,
  redirectAfter = false,
  variant = "default",
}: EliminarClienteButtonProps) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [password, setPassword] = useState("");
  const [mostrarPass, setMostrarPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const abrirModal = () => {
    setPassword("");
    setMostrarPass(false);
    setErrorMsg(null);
    setAbierto(true);
  };

  const handleConfirmarEliminacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!password.trim()) {
      setErrorMsg("Ingresa la contraseña del administrador.");
      return;
    }

    setEliminando(true);
    try {
      const res = await fetch(`/api/clientes/${clienteId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Contraseña incorrecta.");
        setEliminando(false);
        return;
      }

      toast.success(
        "Cliente eliminado",
        `${clienteNombre} y todos sus registros fueron eliminados.`
      );
      setAbierto(false);

      if (redirectAfter) {
        router.push("/clientes");
      }
      router.refresh();
    } catch {
      setErrorMsg("Error de conexion con el servidor.");
    } finally {
      setEliminando(false);
    }
  };

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={abrirModal}
          title={`Eliminar a ${clienteNombre}`}
          aria-label={`Eliminar a ${clienteNombre}`}
          className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Eliminar</span>
        </button>
      )}

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left">
            <div className="px-5 py-4 bg-red-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-100 shrink-0" />
                <div>
                  <h3 className="text-base font-bold">Eliminar Cliente</h3>
                  <p className="text-xs text-red-100">
                    Validacion de administrador requerida
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="text-red-100 hover:text-white p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmarEliminacion} className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-red-50/80 border border-red-200 text-xs text-red-900 space-y-1">
                <p>
                  Vas a eliminar permanentemente a{" "}
                  <strong className="font-bold">{clienteNombre}</strong>.
                </p>
                <p className="text-red-700">
                  Se borraran todas sus ventas, creditos y cobros asociados.
                  Esta accion no se puede deshacer.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                  Contraseña del Administrador *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={mostrarPass ? "text" : "password"}
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Ingresa la contraseña de admin..."
                    className="w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPass((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {mostrarPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {errorMsg && (
                  <p className="mt-1.5 text-xs font-semibold text-red-600">
                    {errorMsg}
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-center"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={eliminando}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-50 shadow-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {eliminando ? "Verificando..." : "Confirmar Eliminacion"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}