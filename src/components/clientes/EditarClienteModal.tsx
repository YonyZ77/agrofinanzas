"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DocumentosClienteUploader } from "./DocumentosClienteUploader";

interface ClienteEditable {
  id: number;
  nombre: string;
  ci: string | null;
  telefono: string | null;
  direccion: string | null;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
  casaFotoUrl: string | null;
  activo: boolean;
}

export function EditarClienteModal({ cliente }: { cliente: ClienteEditable }) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState(cliente.nombre);
  const [ci, setCi] = useState(cliente.ci || "");
  const [telefono, setTelefono] = useState(cliente.telefono || "");
  const [direccion, setDireccion] = useState(cliente.direccion || "");
  const [ciFrenteUrl, setCiFrenteUrl] = useState<string | null>(cliente.ciFrenteUrl);
  const [ciDorsoUrl, setCiDorsoUrl] = useState<string | null>(cliente.ciDorsoUrl);
  const [casaFotoUrl, setCasaFotoUrl] = useState<string | null>(cliente.casaFotoUrl);
  const [estadoActivo, setEstadoActivo] = useState(
    cliente.activo ? "true" : "false"
  );
  const [guardando, setGuardando] = useState(false);

  const abrir = () => {
    setNombre(cliente.nombre);
    setCi(cliente.ci || "");
    setTelefono(cliente.telefono || "");
    setDireccion(cliente.direccion || "");
    setCiFrenteUrl(cliente.ciFrenteUrl);
    setCiDorsoUrl(cliente.ciDorsoUrl);
    setCasaFotoUrl(cliente.casaFotoUrl);
    setEstadoActivo(cliente.activo ? "true" : "false");
    setAbierto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.warning("Nombre requerido", "El nombre del cliente no puede estar vacio.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`/api/clientes/${cliente.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          ci: ci.replace(/[^\d]/g, "").trim() || null,
          telefono: telefono.trim() || null,
          direccion: direccion.trim() || null,
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
          activo: estadoActivo === "true",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo actualizar",
          data.error || "Ocurrio un error al guardar los cambios."
        );
        setGuardando(false);
        return;
      }

      toast.success("Datos actualizados", `Ficha de ${nombre.trim()} guardada.`);
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        Editar Ficha
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900">
          <div className="w-full sm:max-w-lg bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-white">Editar Datos del Cliente</h3>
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
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Cedula (CI)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ci}
                    onChange={(e) => setCi(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Telefono
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Direccion / Link Google Maps
                </label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Ej: Barrio San Pedro o https://maps.app.goo.gl/..."
                  className="w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Estado en Cartera
                </label>
                <CustomSelect
                  value={estadoActivo}
                  onChange={setEstadoActivo}
                  options={[
                    {
                      value: "true",
                      label: "Activo",
                      sublabel: "Visible en listados y nuevas ventas",
                    },
                    {
                      value: "false",
                      label: "Inactivo / Archivado",
                      sublabel: "Oculto en selecciones rapidas",
                    },
                  ]}
                />
              </div>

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
                  {guardando ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}