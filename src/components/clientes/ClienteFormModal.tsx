"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  UserPlus,
  Pencil,
  MapPin,
  AlertTriangle,
  Plus,
  Trash2,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DocumentosClienteUploader } from "./DocumentosClienteUploader";

interface GaranteItem {
  id?: number;
  nombre: string;
  ci: string;
  telefono: string;
}

interface ClienteData {
  id?: number;
  nombre: string;
  ci: string | null;
  codigoFacturacion?: string | null;
  telefono: string | null;
  email?: string | null;
  departamento?: string | null;
  ciudad?: string | null;
  barrio?: string | null;
  direccion: string | null;
  mapsUrl?: string | null;
  lugarTrabajo?: string | null;
  referencias?: string | null;
  garanteNombre?: string | null;
  garanteCi?: string | null;
  garanteTelefono?: string | null;
  garantes?: Array<{
    id?: number;
    nombre: string;
    ci: string | null;
    telefono: string | null;
  }>;
  enInforconf?: boolean;
  ciFrenteUrl?: string | null;
  ciDorsoUrl?: string | null;
  casaFotoUrl?: string | null;
  activo?: boolean;
}

interface ClienteFormModalProps {
  cliente?: ClienteData;
}

function inicializarGarantes(cliente?: ClienteData): GaranteItem[] {
  if (cliente?.garantes && cliente.garantes.length > 0) {
    return cliente.garantes.map((g) => ({
      id: g.id,
      nombre: g.nombre || "",
      ci: g.ci || "",
      telefono: g.telefono || "",
    }));
  }
  if (cliente?.garanteNombre || cliente?.garanteCi || cliente?.garanteTelefono) {
    return [
      {
        nombre: cliente.garanteNombre || "",
        ci: cliente.garanteCi || "",
        telefono: cliente.garanteTelefono || "",
      },
    ];
  }
  return [{ nombre: "", ci: "", telefono: "" }];
}

export function ClienteFormModal({ cliente }: ClienteFormModalProps) {
  const router = useRouter();
  const { toast } = useUI();
  const isEditing = Boolean(cliente?.id);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [nombre, setNombre] = useState(cliente?.nombre ?? "");
  const [ci, setCi] = useState(cliente?.ci ?? "");
  const [codigoFacturacion, setCodigoFacturacion] = useState(
    cliente?.codigoFacturacion ?? ""
  );
  const [telefono, setTelefono] = useState(cliente?.telefono ?? "");
  const [email, setEmail] = useState(cliente?.email ?? "");
  const [departamento, setDepartamento] = useState(cliente?.departamento ?? "");
  const [ciudad, setCiudad] = useState(cliente?.ciudad ?? "");
  const [barrio, setBarrio] = useState(cliente?.barrio ?? "");
  const [direccion, setDireccion] = useState(cliente?.direccion ?? "");
  const [mapsUrl, setMapsUrl] = useState(cliente?.mapsUrl ?? "");
  const [lugarTrabajo, setLugarTrabajo] = useState(cliente?.lugarTrabajo ?? "");
  const [referencias, setReferencias] = useState(cliente?.referencias ?? "");
  const [garantes, setGarantes] = useState<GaranteItem[]>(() =>
    inicializarGarantes(cliente)
  );
  const [enInforconf, setEnInforconf] = useState(Boolean(cliente?.enInforconf));
  const [ciFrenteUrl, setCiFrenteUrl] = useState<string | null>(
    cliente?.ciFrenteUrl ?? null
  );
  const [ciDorsoUrl, setCiDorsoUrl] = useState<string | null>(
    cliente?.ciDorsoUrl ?? null
  );
  const [casaFotoUrl, setCasaFotoUrl] = useState<string | null>(
    cliente?.casaFotoUrl ?? null
  );
  const [estadoActivo, setEstadoActivo] = useState(
    cliente?.activo === false ? "false" : "true"
  );

  function abrirModal() {
    setNombre(cliente?.nombre ?? "");
    setCi(cliente?.ci ?? "");
    setCodigoFacturacion(cliente?.codigoFacturacion ?? "");
    setTelefono(cliente?.telefono ?? "");
    setEmail(cliente?.email ?? "");
    setDepartamento(cliente?.departamento ?? "");
    setCiudad(cliente?.ciudad ?? "");
    setBarrio(cliente?.barrio ?? "");
    setDireccion(cliente?.direccion ?? "");
    setMapsUrl(cliente?.mapsUrl ?? "");
    setLugarTrabajo(cliente?.lugarTrabajo ?? "");
    setReferencias(cliente?.referencias ?? "");
    setGarantes(inicializarGarantes(cliente));
    setEnInforconf(Boolean(cliente?.enInforconf));
    setCiFrenteUrl(cliente?.ciFrenteUrl ?? null);
    setCiDorsoUrl(cliente?.ciDorsoUrl ?? null);
    setCasaFotoUrl(cliente?.casaFotoUrl ?? null);
    setEstadoActivo(cliente?.activo === false ? "false" : "true");
    setError(null);
    setOpen(true);
  }

  function actualizarGarante(
    idx: number,
    campo: keyof Omit<GaranteItem, "id">,
    valor: string
  ) {
    setGarantes((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [campo]: valor } : g))
    );
  }

  function agregarGarante() {
    setGarantes((prev) => [...prev, { nombre: "", ci: "", telefono: "" }]);
  }

  function quitarGarante(idx: number) {
    setGarantes((prev) => {
      if (prev.length === 1) return [{ nombre: "", ci: "", telefono: "" }];
      return prev.filter((_, i) => i !== idx);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("El nombre completo del cliente es obligatorio.");
      return;
    }

    setLoading(true);
    setError(null);

    const ciLimpio = ci.replace(/[^\d]/g, "").trim() || null;
    const garantesLimpios = garantes
      .map((g) => ({
        nombre: g.nombre.trim(),
        ci: g.ci.replace(/[^\d]/g, "").trim() || null,
        telefono: g.telefono.trim() || null,
      }))
      .filter((g) => g.nombre.length > 0);

    try {
      const url = isEditing ? `/api/clientes/${cliente!.id}` : "/api/clientes";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          ci: ciLimpio,
          codigoFacturacion: codigoFacturacion.trim() || ciLimpio,
          telefono: telefono.trim() || null,
          email: email.trim() || null,
          departamento: departamento.trim() || null,
          ciudad: ciudad.trim() || null,
          barrio: barrio.trim() || null,
          direccion: direccion.trim() || null,
          mapsUrl: mapsUrl.trim() || null,
          lugarTrabajo: lugarTrabajo.trim() || null,
          referencias: referencias.trim() || null,
          garantes: garantesLimpios,
          garanteNombre: garantesLimpios[0]?.nombre ?? null,
          garanteCi: garantesLimpios[0]?.ci ?? null,
          garanteTelefono: garantesLimpios[0]?.telefono ?? null,
          enInforconf,
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
          activo: estadoActivo === "true",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el cliente");
        return;
      }

      toast.success(
        isEditing ? "Datos actualizados" : "Cliente registrado",
        `Ficha de ${nombre.trim()} guardada.`
      );
      setOpen(false);
      router.refresh();
    } catch {
      setError("Error de conexion al guardar");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500";
  const labelClass =
    "block text-xs font-semibold text-slate-700 uppercase mb-1";

  return (
    <>
      {isEditing ? (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
        >
          <Pencil className="w-4 h-4" />
          Editar Datos
        </button>
      ) : (
        <button
          type="button"
          onClick={abrirModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900">
          <div className="w-full sm:max-w-2xl bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isEditing ? "Editar Datos del Cliente" : "Registrar Cliente"}
                </h3>
                {!isEditing && (
                  <p className="text-xs text-slate-300">
                    Alta en cartera de cobranzas
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 space-y-5 overflow-y-auto"
            >
              {error && (
                <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              {/* Datos personales y contacto */}
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Quintana, Mirian Rosana"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Cédula (CI)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={ci}
                      onChange={(e) => setCi(e.target.value)}
                      placeholder="Ej: 5061299"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Código de Facturación</label>
                    <input
                      type="text"
                      value={codigoFacturacion}
                      onChange={(e) => setCodigoFacturacion(e.target.value)}
                      placeholder="Se autocompleta con CI"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Teléfono / WhatsApp</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="Ej: +595983966701"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="cliente@correo.com"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Ubicación */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 block">
                  Ubicación
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>Departamento</label>
                    <input
                      type="text"
                      value={departamento}
                      onChange={(e) => setDepartamento(e.target.value)}
                      placeholder="Ej: Itapúa"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Ciudad</label>
                    <input
                      type="text"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      placeholder="Ej: Encarnación"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Barrio</label>
                    <input
                      type="text"
                      value={barrio}
                      onChange={(e) => setBarrio(e.target.value)}
                      placeholder="Ej: Buena Vista"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Dirección</label>
                  <input
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Calle, N° de casa o referencia de domicilio"
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">
                      Ubicación Google Maps
                    </label>
                    {mapsUrl.trim().startsWith("http") && (
                      <a
                        href={mapsUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Abrir mapa
                      </a>
                    )}
                  </div>
                  <input
                    type="text"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/... o coordenadas"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Trabajo y referencias */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Lugar de Trabajo</label>
                  <input
                    type="text"
                    value={lugarTrabajo}
                    onChange={(e) => setLugarTrabajo(e.target.value)}
                    placeholder="Ej: Comedor Mirian (Placita)"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Referencias</label>
                  <input
                    type="text"
                    value={referencias}
                    onChange={(e) => setReferencias(e.target.value)}
                    placeholder="Ej: Verónica González / Celeste González"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Múltiples Garantes */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Garantes (Opcional)
                  </span>
                  <button
                    type="button"
                    onClick={agregarGarante}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar otro garante
                  </button>
                </div>

                <div className="space-y-3">
                  {garantes.map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-white rounded-lg border border-slate-200 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500 uppercase">
                          Garante #{idx + 1}
                        </span>
                        {(garantes.length > 1 || g.nombre || g.ci || g.telefono) && (
                          <button
                            type="button"
                            onClick={() => quitarGarante(idx)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Quitar
                          </button>
                        )}
                      </div>

                      <div>
                        <label className={labelClass}>
                          Nombre Completo del Garante
                        </label>
                        <input
                          type="text"
                          value={g.nombre}
                          onChange={(e) =>
                            actualizarGarante(idx, "nombre", e.target.value)
                          }
                          placeholder="Nombre y apellido"
                          className={inputClass}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelClass}>CI Garante</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={g.ci}
                            onChange={(e) =>
                              actualizarGarante(idx, "ci", e.target.value)
                            }
                            placeholder="Ej: 4123456"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label className={labelClass}>Teléfono Garante</label>
                          <input
                            type="tel"
                            inputMode="tel"
                            value={g.telefono}
                            onChange={(e) =>
                              actualizarGarante(idx, "telefono", e.target.value)
                            }
                            placeholder="Ej: 0981 123 456"
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fotos de cédula y casa */}
              <DocumentosClienteUploader
                ciFrenteUrl={ciFrenteUrl}
                ciDorsoUrl={ciDorsoUrl}
                casaFotoUrl={casaFotoUrl}
                onChangeFrente={setCiFrenteUrl}
                onChangeDorso={setCiDorsoUrl}
                onChangeCasa={setCasaFotoUrl}
                onError={(msg) => toast.error("Error al subir foto", msg)}
              />

              {/* Estado e Inforconf */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div>
                  <label className={labelClass}>Estado en Cartera</label>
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

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/70 cursor-pointer sm:mt-5">
                  <input
                    type="checkbox"
                    checked={enInforconf}
                    onChange={(e) => setEnInforconf(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-600 rounded"
                  />
                  <div className="text-xs leading-tight">
                    <span className="font-semibold text-amber-900 inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Marcado en Inforconf
                    </span>
                    <p className="text-[11px] text-amber-800/80 mt-0.5">
                      Seguimiento manual para clientes en mora (+90 días).
                    </p>
                  </div>
                </label>
              </div>

              <div className="pt-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-center"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 shadow-sm text-center"
                >
                  {loading
                    ? "Guardando..."
                    : isEditing
                    ? "Guardar Cambios"
                    : "Guardar Cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}