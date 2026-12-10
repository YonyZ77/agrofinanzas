"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X, User, CreditCard, Phone, MapPin } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { DocumentosClienteUploader } from "./DocumentosClienteUploader";

export function NuevoClienteModal() {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [ci, setCi] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciFrenteUrl, setCiFrenteUrl] = useState<string | null>(null);
  const [ciDorsoUrl, setCiDorsoUrl] = useState<string | null>(null);
  const [casaFotoUrl, setCasaFotoUrl] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const resetForm = () => {
    setNombre("");
    setCi("");
    setTelefono("");
    setDireccion("");
    setCiFrenteUrl(null);
    setCiDorsoUrl(null);
    setCasaFotoUrl(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.warning("Falta el nombre", "Ingresa el nombre completo del cliente.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          ci: ci.replace(/[^\d]/g, "").trim() || null,
          telefono: telefono.trim() || null,
          direccion: direccion.trim() || null,
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo registrar el cliente",
          data.error || "Verifica los datos ingresados."
        );
        setGuardando(false);
        return;
      }

      toast.success(
        "Cliente registrado",
        `${nombre.trim()} fue agregado a la cartera.`
      );
      setAbierto(false);
      resetForm();
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-sm"
      >
        <UserPlus className="w-4 h-4" />
        Nuevo Cliente
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900">
          <div className="w-full sm:max-w-lg bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-white">Registrar Cliente</h3>
                  <p className="text-xs text-slate-400">
                    Alta en cartera de cobranzas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Nombre Completo *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Juan Carlos Perez"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Cedula (CI)
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={ci}
                      onChange={(e) => setCi(e.target.value)}
                      placeholder="4520190"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Telefono / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      inputMode="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="0985 123 456"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Direccion / Link Google Maps
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Ej: Barrio San Pedro o https://maps.app.goo.gl/..."
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <DocumentosClienteUploader
                ciFrenteUrl={ciFrenteUrl}
                ciDorsoUrl={ciDorsoUrl}
                casaFotoUrl={casaFotoUrl}
                onChangeFrente={setCiFrenteUrl}
                onChangeDorso={setCiDorsoUrl}
                onChangeCasa={setCasaFotoUrl}
                onError={(msg) => toast.error("Error al subir foto", msg)}
              />

              <div className="pt-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-center"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 shadow-sm text-center"
                >
                  {guardando ? "Guardando..." : "Guardar Cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}