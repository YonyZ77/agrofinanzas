"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Pencil,
  X,
  MapPin,
  AlertTriangle,
  Plus,
  Trash2,
  ScanText,
  Loader2,
  ShieldCheck,
  Phone,
  Briefcase,
  IdCard,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  DocumentosClienteUploader,
  DocumentosGaranteUploader,
} from "./DocumentosClienteUploader";

interface GaranteItem {
  id?: number;
  nombre: string;
  ci: string;
  fechaNacimiento: string;
  telefono: string;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
}

interface ClienteEditable {
  id: number;
  nombre: string;
  ci: string | null;
  fechaNacimiento?: string | Date | null;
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
    fechaNacimiento?: string | Date | null;
    telefono: string | null;
    ciFrenteUrl?: string | null;
    ciDorsoUrl?: string | null;
  }>;
  enInforconf?: boolean;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
  casaFotoUrl: string | null;
  activo: boolean;
}

function formatearFechaInput(val?: string | Date | null): string {
  if (!val) return "";
  if (typeof val === "string") {
    const match = val.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function crearGaranteVacio(): GaranteItem {
  return {
    nombre: "",
    ci: "",
    fechaNacimiento: "",
    telefono: "",
    ciFrenteUrl: null,
    ciDorsoUrl: null,
  };
}

function inicializarGarantes(cliente: ClienteEditable): GaranteItem[] {
  if (cliente.garantes && cliente.garantes.length > 0) {
    return cliente.garantes.map((g) => ({
      id: g.id,
      nombre: g.nombre || "",
      ci: g.ci || "",
      fechaNacimiento: formatearFechaInput(g.fechaNacimiento),
      telefono: g.telefono || "",
      ciFrenteUrl: g.ciFrenteUrl ?? null,
      ciDorsoUrl: g.ciDorsoUrl ?? null,
    }));
  }
  if (cliente.garanteNombre || cliente.garanteCi || cliente.garanteTelefono) {
    return [
      {
        nombre: cliente.garanteNombre || "",
        ci: cliente.garanteCi || "",
        fechaNacimiento: "",
        telefono: cliente.garanteTelefono || "",
        ciFrenteUrl: null,
        ciDorsoUrl: null,
      },
    ];
  }
  return [crearGaranteVacio()];
}

export function EditarClienteModal({ cliente }: { cliente: ClienteEditable }) {
  const router = useRouter();
  const { toast } = useUI();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState(cliente.nombre);
  const [ci, setCi] = useState(cliente.ci || "");
  const [fechaNacimiento, setFechaNacimiento] = useState(() =>
    formatearFechaInput(cliente.fechaNacimiento)
  );
  const [codigoFacturacion, setCodigoFacturacion] = useState(
    cliente.codigoFacturacion || ""
  );
  const [telefono, setTelefono] = useState(cliente.telefono || "");
  const [email, setEmail] = useState(cliente.email || "");
  const [departamento, setDepartamento] = useState(cliente.departamento || "");
  const [ciudad, setCiudad] = useState(cliente.ciudad || "");
  const [barrio, setBarrio] = useState(cliente.barrio || "");
  const [direccion, setDireccion] = useState(cliente.direccion || "");
  const [mapsUrl, setMapsUrl] = useState(cliente.mapsUrl || "");
  const [lugarTrabajo, setLugarTrabajo] = useState(cliente.lugarTrabajo || "");
  const [referencias, setReferencias] = useState(cliente.referencias || "");
  const [garantes, setGarantes] = useState<GaranteItem[]>(() =>
    inicializarGarantes(cliente)
  );
  const [enInforconf, setEnInforconf] = useState(Boolean(cliente.enInforconf));
  const [ciFrenteUrl, setCiFrenteUrl] = useState<string | null>(
    cliente.ciFrenteUrl
  );
  const [ciDorsoUrl, setCiDorsoUrl] = useState<string | null>(
    cliente.ciDorsoUrl
  );
  const [casaFotoUrl, setCasaFotoUrl] = useState<string | null>(
    cliente.casaFotoUrl
  );
  const [estadoActivo, setEstadoActivo] = useState(
    cliente.activo ? "true" : "false"
  );
  const [guardando, setGuardando] = useState(false);
  const [leyendoCedula, setLeyendoCedula] = useState(false);
  const [leyendoGaranteIdx, setLeyendoGaranteIdx] = useState<number | null>(
    null
  );

  // Bloquea completamente el scroll de la página de atrás en móvil y PC
  useEffect(() => {
    if (!abierto) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.overflow = prevBodyOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [abierto]);

  const abrir = () => {
    setNombre(cliente.nombre);
    setCi(cliente.ci || "");
    setFechaNacimiento(formatearFechaInput(cliente.fechaNacimiento));
    setCodigoFacturacion(cliente.codigoFacturacion || "");
    setTelefono(cliente.telefono || "");
    setEmail(cliente.email || "");
    setDepartamento(cliente.departamento || "");
    setCiudad(cliente.ciudad || "");
    setBarrio(cliente.barrio || "");
    setDireccion(cliente.direccion || "");
    setMapsUrl(cliente.mapsUrl || "");
    setLugarTrabajo(cliente.lugarTrabajo || "");
    setReferencias(cliente.referencias || "");
    setGarantes(inicializarGarantes(cliente));
    setEnInforconf(Boolean(cliente.enInforconf));
    setCiFrenteUrl(cliente.ciFrenteUrl);
    setCiDorsoUrl(cliente.ciDorsoUrl);
    setCasaFotoUrl(cliente.casaFotoUrl);
    setEstadoActivo(cliente.activo ? "true" : "false");
    setAbierto(true);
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
      if (data.fechaNacimiento) {
        setFechaNacimiento(data.fechaNacimiento);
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

  const handleLeerCedulaGarante = async (idx: number) => {
    const garante = garantes[idx];
    if (!garante?.ciFrenteUrl && !garante?.ciDorsoUrl) {
      toast.warning(
        "Falta la foto",
        "Sube primero la foto del frente de la cédula del garante."
      );
      return;
    }

    setLeyendoGaranteIdx(idx);
    try {
      const res = await fetch("/api/clientes/leer-cedula", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ciFrenteUrl: garante.ciFrenteUrl,
          ciDorsoUrl: garante.ciDorsoUrl,
        }),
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
      if (data.nombre) camposCompletados++;
      if (data.ci) camposCompletados++;
      if (data.fechaNacimiento) camposCompletados++;

      setGarantes((prev) =>
        prev.map((g, i) => {
          if (i !== idx) return g;
          return {
            ...g,
            nombre: data.nombre || g.nombre,
            ci: data.ci || g.ci,
            fechaNacimiento: data.fechaNacimiento || g.fechaNacimiento,
          };
        })
      );

      if (camposCompletados > 0) {
        toast.success(
          `Garante #${idx + 1} completado`,
          "Revisa los datos extraídos antes de guardar."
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
      setLeyendoGaranteIdx(null);
    }
  };

  const actualizarGarante = <K extends keyof Omit<GaranteItem, "id">>(
    idx: number,
    campo: K,
    valor: GaranteItem[K]
  ) => {
    setGarantes((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [campo]: valor } : g))
    );
  };

  const agregarGarante = () => {
    setGarantes((prev) => [...prev, crearGaranteVacio()]);
  };

  const quitarGarante = (idx: number) => {
    setGarantes((prev) => {
      if (prev.length === 1) return [crearGaranteVacio()];
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.warning(
        "Nombre requerido",
        "El nombre del cliente no puede estar vacío."
      );
      return;
    }

    const ciLimpio = ci.replace(/[^\d]/g, "").trim() || null;
    const garantesLimpios = garantes
      .map((g) => ({
        nombre: g.nombre.trim(),
        ci: g.ci.replace(/[^\d]/g, "").trim() || null,
        fechaNacimiento: g.fechaNacimiento || null,
        telefono: g.telefono.trim() || null,
        ciFrenteUrl: g.ciFrenteUrl,
        ciDorsoUrl: g.ciDorsoUrl,
      }))
      .filter((g) => g.nombre.length > 0);

    setGuardando(true);
    try {
      const res = await fetch(`/api/clientes/${cliente.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          ci: ciLimpio,
          fechaNacimiento: fechaNacimiento || null,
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
        toast.error(
          "No se pudo actualizar",
          data.error || "Ocurrió un error al guardar los cambios."
        );
        setGuardando(false);
        return;
      }

      toast.success(
        "Datos actualizados",
        `Ficha de ${nombre.trim()} guardada.`
      );
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("Error de conexión", "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]/35 focus:border-[#0058A8] transition-colors";
  const labelClass =
    "block text-[11px] font-bold text-[#003B73]/80 uppercase tracking-wide mb-1";
  const cardClass =
    "p-3.5 sm:p-4 rounded-2xl bg-[#F4F8FB] border border-[#003B73]/10 space-y-3";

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
        <div className="fixed inset-0 z-50 bg-[#001F3F]/75 flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900 overflow-hidden touch-none">
          <div className="w-full sm:max-w-2xl bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            {/* Encabezado Agrofinanzas */}
            <div
              className="px-4 sm:px-5 py-3.5 sm:py-4 text-white flex items-center justify-between shrink-0 touch-none"
              style={{
                background:
                  "linear-gradient(120deg, #003B73 0%, #0058A8 58%, #006B3C 100%)",
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-sm shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/agrofinanzasicon.jpeg?v=1"
                    alt="Agrofinanzas"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white leading-tight">
                    Editar Datos del Cliente
                  </h3>
                  <p className="text-[11px] text-blue-100/90">
                    Actualización de ficha en Agrofinanzas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar modal"
                className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 flex flex-col min-h-0"
            >
              {/* Cuerpo scrollable aislado */}
              <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
                {/* 1. Identidad + Fotos de cédula juntas */}
                <div className={cardClass}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                      <IdCard className="w-4 h-4 text-[#0058A8]" />
                      1. Identidad y Cédula
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#47B527]/15 text-[#006B3C]">
                      Escaneo IA
                    </span>
                  </div>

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
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#003B73] bg-white border border-[#0058A8]/35 rounded-xl hover:bg-blue-50 transition-colors shadow-xs disabled:opacity-60"
                      >
                        {leyendoCedula ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#0058A8]" />
                            <span>Leyendo datos de la cédula...</span>
                          </>
                        ) : (
                          <>
                            <ScanText className="w-4 h-4 text-[#0058A8]" />
                            <span>Autocompletar datos desde la foto</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#003B73]/10 space-y-3">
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

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                        <label className={labelClass}>
                          Fecha de Nacimiento
                        </label>
                        <input
                          type="date"
                          value={fechaNacimiento}
                          onChange={(e) => setFechaNacimiento(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Código de Facturación
                        </label>
                        <input
                          type="text"
                          value={codigoFacturacion}
                          onChange={(e) => setCodigoFacturacion(e.target.value)}
                          placeholder="Se autocompleta con CI"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Contacto */}
                <div className={cardClass}>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    <Phone className="w-4 h-4 text-[#128A2A]" />
                    2. Contacto
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                {/* 3. Ubicación */}
                <div className={cardClass}>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    <MapPin className="w-4 h-4 text-[#0058A8]" />
                    3. Ubicación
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
                      <label className="block text-[11px] font-bold text-[#003B73]/80 uppercase tracking-wide">
                        Ubicación Google Maps
                      </label>
                      {mapsUrl.trim().startsWith("http") && (
                        <a
                          href={mapsUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#006B3C] hover:underline"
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

                {/* 4. Trabajo y referencias */}
                <div className={cardClass}>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    <Briefcase className="w-4 h-4 text-[#0058A8]" />
                    4. Trabajo y Referencias
                  </span>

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
                </div>

                {/* 5. Múltiples Garantes con fotos y Escaneo IA */}
                <div className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                      <ShieldCheck className="w-4 h-4 text-[#128A2A]" />
                      5. Garantes (Opcional)
                    </span>
                    <button
                      type="button"
                      onClick={agregarGarante}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#006B3C] bg-[#47B527]/15 border border-[#47B527]/35 rounded-lg hover:bg-[#47B527]/25 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar otro garante
                    </button>
                  </div>

                  <div className="space-y-3">
                    {garantes.map((g, idx) => {
                      const escaneandoEste = leyendoGaranteIdx === idx;
                      return (
                        <div
                          key={idx}
                          className="p-3 bg-white rounded-xl border border-slate-200 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#003B73]/70 uppercase">
                              Garante #{idx + 1}
                            </span>

                            {(garantes.length > 1 ||
                              g.nombre ||
                              g.ci ||
                              g.fechaNacimiento ||
                              g.telefono ||
                              g.ciFrenteUrl ||
                              g.ciDorsoUrl) && (
                              <button
                                type="button"
                                onClick={() => quitarGarante(idx)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Quitar
                              </button>
                            )}
                          </div>

                          <DocumentosGaranteUploader
                            ciFrenteUrl={g.ciFrenteUrl}
                            ciDorsoUrl={g.ciDorsoUrl}
                            onChangeFrente={(url) =>
                              actualizarGarante(idx, "ciFrenteUrl", url)
                            }
                            onChangeDorso={(url) =>
                              actualizarGarante(idx, "ciDorsoUrl", url)
                            }
                            onError={(msg) =>
                              toast.error("Error al subir foto", msg)
                            }
                          />

                          {(g.ciFrenteUrl || g.ciDorsoUrl) && (
                            <button
                              type="button"
                              onClick={() => handleLeerCedulaGarante(idx)}
                              disabled={escaneandoEste}
                              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-[#003B73] bg-[#F4F8FB] border border-[#0058A8]/35 rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-60"
                            >
                              {escaneandoEste ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0058A8]" />
                                  <span>Leyendo cédula del garante...</span>
                                </>
                              ) : (
                                <>
                                  <ScanText className="w-3.5 h-3.5 text-[#0058A8]" />
                                  <span>Autocompletar datos desde la foto</span>
                                </>
                              )}
                            </button>
                          )}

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

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                              <label className={labelClass}>
                                Fecha de Nacimiento
                              </label>
                              <input
                                type="date"
                                value={g.fechaNacimiento}
                                onChange={(e) =>
                                  actualizarGarante(
                                    idx,
                                    "fechaNacimiento",
                                    e.target.value
                                  )
                                }
                                className={inputClass}
                              />
                            </div>

                            <div>
                              <label className={labelClass}>
                                Teléfono Garante
                              </label>
                              <input
                                type="tel"
                                inputMode="tel"
                                value={g.telefono}
                                onChange={(e) =>
                                  actualizarGarante(
                                    idx,
                                    "telefono",
                                    e.target.value
                                  )
                                }
                                placeholder="Ej: 0981 123 456"
                                className={inputClass}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6. Estado en Cartera e Inforconf */}
                <div className={cardClass}>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    6. Estado y Seguimiento
                  </span>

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
                </div>
              </div>

              {/* Footer fijo para guardar siempre a mano */}
              <div className="px-4 sm:px-5 py-3 bg-white border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0 touch-none">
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
                  className="px-5 py-2.5 text-xs font-bold bg-[#003B73] text-white rounded-xl hover:bg-[#0058A8] disabled:opacity-50 shadow-sm text-center transition-colors"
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