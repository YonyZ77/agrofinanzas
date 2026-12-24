"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  X,
  MapPin,
  Plus,
  Trash2,
  ScanText,
  Loader2,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DocumentosClienteUploader } from "./DocumentosClienteUploader";

interface GaranteItem {
  nombre: string;
  ci: string;
  telefono: string;
}

export function NuevoClienteModal() {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [ci, setCi] = useState("");
  const [codigoFacturacion, setCodigoFacturacion] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [barrio, setBarrio] = useState("");
  const [direccion, setDireccion] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [lugarTrabajo, setLugarTrabajo] = useState("");
  const [referencias, setReferencias] = useState("");
  const [garantes, setGarantes] = useState<GaranteItem[]>([
    { nombre: "", ci: "", telefono: "" },
  ]);
  const [ciFrenteUrl, setCiFrenteUrl] = useState<string | null>(null);
  const [ciDorsoUrl, setCiDorsoUrl] = useState<string | null>(null);
  const [casaFotoUrl, setCasaFotoUrl] = useState<string | null>(null);
  const [estadoActivo, setEstadoActivo] = useState("true");
  const [guardando, setGuardando] = useState(false);
  const [leyendoCedula, setLeyendoCedula] = useState(false);

  // Bloquea el scroll de la página de atrás mientras el modal está abierto
  useEffect(() => {
    if (!abierto) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflowAnterior;
    };
  }, [abierto]);

  const resetForm = () => {
    setNombre("");
    setCi("");
    setCodigoFacturacion("");
    setTelefono("");
    setEmail("");
    setDepartamento("");
    setCiudad("");
    setBarrio("");
    setDireccion("");
    setMapsUrl("");
    setLugarTrabajo("");
    setReferencias("");
    setGarantes([{ nombre: "", ci: "", telefono: "" }]);
    setCiFrenteUrl(null);
    setCiDorsoUrl(null);
    setCasaFotoUrl(null);
    setEstadoActivo("true");
  };

  const handleLeerCedula = async () => {
    if (!ciFrenteUrl && !ciDorsoUrl) {
      toast.warning(
        "Falta la foto",
        "Sube primero la foto del frente de la cédula."
      );
      return;
    }

    setLeyendoCedula(true);
    try {
      const res = await fetch("/api/clientes/leer-cedula", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ciFrenteUrl, ciDorsoUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo leer la cédula",
          data.error || "Intenta con una foto más nítida."
        );
        return;
      }

      let camposCompletados = 0;
      if (data.nombre) {
        setNombre(data.nombre);
        camposCompletados++;
      }
      if (data.ci) {
        setCi(data.ci);
        if (!codigoFacturacion.trim()) setCodigoFacturacion(data.ci);
        camposCompletados++;
      }
      if (data.direccion && !direccion.trim()) {
        setDireccion(data.direccion);
        camposCompletados++;
      }

      if (camposCompletados > 0) {
        toast.success(
          "Datos extraídos",
          "Revisa los campos autocompletados antes de guardar."
        );
      } else {
        toast.warning(
          "Sin datos legibles",
          "No se encontraron datos claros en la foto."
        );
      }
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setLeyendoCedula(false);
    }
  };

  const actualizarGarante = (
    idx: number,
    campo: keyof GaranteItem,
    valor: string
  ) => {
    setGarantes((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [campo]: valor } : g))
    );
  };

  const agregarGarante = () => {
    setGarantes((prev) => [...prev, { nombre: "", ci: "", telefono: "" }]);
  };

  const quitarGarante = (idx: number) => {
    setGarantes((prev) => {
      if (prev.length === 1) return [{ nombre: "", ci: "", telefono: "" }];
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.warning(
        "Falta el nombre",
        "Ingresa el nombre completo del cliente."
      );
      return;
    }

    const ciLimpio = ci.replace(/[^\d]/g, "").trim() || null;
    const garantesLimpios = garantes
      .map((g) => ({
        nombre: g.nombre.trim(),
        ci: g.ci.replace(/[^\d]/g, "").trim() || null,
        telefono: g.telefono.trim() || null,
      }))
      .filter((g) => g.nombre.length > 0);

    setGuardando(true);
    try {
      const res = await fetch("/api/clientes", {
        method: "POST",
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
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
          activo: estadoActivo === "true",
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

  const inputClass =
    "w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500";
  const labelClass =
    "block text-xs font-semibold text-slate-700 uppercase mb-1";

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
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900 overflow-hidden">
          <div className="w-full sm:max-w-2xl bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Registrar Cliente
                  </h3>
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
              className="flex-1 p-4 sm:p-5 space-y-5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]"
            >
              {/* Fotos de cédula y casa + lectura automática */}
              <div className="space-y-2.5">
                <DocumentosClienteUploader
                  ciFrenteUrl={ciFrenteUrl}
                  ciDorsoUrl={ciDorsoUrl}
                  casaFotoUrl={casaFotoUrl}
                  onChangeFrente={setCiFrenteUrl}
                  onChangeDorso={setCiDorsoUrl}
                  onChangeCasa={setCasaFotoUrl}
                  onError={(msg) => toast.error("Error al subir foto", msg)}
                />

                {(ciFrenteUrl || ciDorsoUrl) && (
                  <button
                    type="button"
                    onClick={handleLeerCedula}
                    disabled={leyendoCedula}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#003B73] bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors disabled:opacity-60"
                  >
                    {leyendoCedula ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Leyendo datos de la cédula...</span>
                      </>
                    ) : (
                      <>
                        <ScanText className="w-4 h-4" />
                        <span>Autocompletar datos desde la cédula</span>
                      </>
                    )}
                  </button>
                )}
              </div>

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
                        {(garantes.length > 1 ||
                          g.nombre ||
                          g.ci ||
                          g.telefono) && (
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

              {/* Estado en Cartera */}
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