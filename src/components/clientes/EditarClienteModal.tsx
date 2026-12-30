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
  CheckCircle2,
  Archive,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import {
  DocumentosClienteUploader,
  DocumentosGaranteUploader,
} from "./DocumentosClienteUploader";

type TipoDocumento = "CI" | "RUC" | "DNI";

interface GaranteItem {
  id?: number;
  nombre: string;
  ci: string;
  fechaNacimiento: string;
  telefono: string;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
}

interface TrabajoItem {
  lugar: string;
  mapsUrl: string;
}

interface ClienteEditable {
  id: number;
  nombre: string;
  tipoDocumento?: string | null;
  ci: string | null;
  ruc?: string | null;
  fechaNacimiento?: string | Date | null;
  codigoFacturacion?: string | null;
  telefono: string | null;
  telefonosExtra?: string[];
  email?: string | null;
  departamento?: string | null;
  ciudad?: string | null;
  barrio?: string | null;
  direccion: string | null;
  mapsUrl?: string | null;
  lugarTrabajo?: string | null;
  lugarTrabajoMapsUrl?: string | null;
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

function normalizarTipoDocumento(val?: string | null): TipoDocumento {
  if (val === "RUC" || val === "DNI") return val;
  return "CI";
}

function formatearDocumento(valor: string, tipo: TipoDocumento): string {
  const digitos = valor.replace(/[^\d]/g, "");
  if (!digitos) return "";

  if (tipo === "RUC") {
    // Hasta 8 dígitos + guion + 1 dígito verificador: 4567890-1
    const limitado = digitos.slice(0, 9);
    if (limitado.length <= 1) return limitado;
    return `${limitado.slice(0, -1)}-${limitado.slice(-1)}`;
  }

  if (tipo === "DNI") {
    // Formato argentino con puntos: 35.123.456
    const limitado = digitos.slice(0, 8);
    return limitado.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  // CI paraguaya con puntos: 5.061.299
  const limitado = digitos.slice(0, 7);
  return limitado.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function getLabelDocumento(tipo: TipoDocumento): string {
  if (tipo === "RUC") return "Número de RUC";
  if (tipo === "DNI") return "Número de DNI";
  return "Cédula (CI)";
}

function getPlaceholderDocumento(tipo: TipoDocumento): string {
  if (tipo === "RUC") return "Ej: 5061299-4";
  if (tipo === "DNI") return "Ej: 35.123.456";
  return "Ej: 5.061.299";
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

function crearTrabajoVacio(): TrabajoItem {
  return {
    lugar: "",
    mapsUrl: "",
  };
}

function inicializarTrabajos(cliente: ClienteEditable): TrabajoItem[] {
  const lugares = (cliente.lugarTrabajo || "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const urls = (cliente.lugarTrabajoMapsUrl || "")
    .split("\n")
    .map((u) => u.trim())
    .filter((u) => u.length > 0);

  const total = Math.max(lugares.length, urls.length);
  if (total === 0) return [crearTrabajoVacio()];

  return Array.from({ length: total }, (_, idx) => ({
    lugar: lugares[idx] || "",
    mapsUrl: urls[idx] || "",
  }));
}

function inicializarReferencias(cliente: ClienteEditable): string[] {
  const refs = (cliente.referencias || "")
    .split("\n")
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  return refs.length > 0 ? refs : [""];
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

  const tipoInicial = normalizarTipoDocumento(cliente.tipoDocumento);

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState(cliente.nombre);
  const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>(tipoInicial);
  const [ci, setCi] = useState(() =>
    formatearDocumento(cliente.ci || "", tipoInicial)
  );
  const [ruc, setRuc] = useState(() =>
    formatearDocumento(cliente.ruc || "", "RUC")
  );
  const [fechaNacimiento, setFechaNacimiento] = useState(() =>
    formatearFechaInput(cliente.fechaNacimiento)
  );
  const [codigoFacturacion, setCodigoFacturacion] = useState(
    cliente.codigoFacturacion || ""
  );
  const [telefono, setTelefono] = useState(cliente.telefono || "");
  const [telefonosExtra, setTelefonosExtra] = useState<string[]>(
    cliente.telefonosExtra ? [...cliente.telefonosExtra] : []
  );
  const [email, setEmail] = useState(cliente.email || "");
  const [departamento, setDepartamento] = useState(cliente.departamento || "");
  const [ciudad, setCiudad] = useState(cliente.ciudad || "");
  const [barrio, setBarrio] = useState(cliente.barrio || "");
  const [direccion, setDireccion] = useState(cliente.direccion || "");
  const [mapsUrl, setMapsUrl] = useState(cliente.mapsUrl || "");
  const [trabajos, setTrabajos] = useState<TrabajoItem[]>(() =>
    inicializarTrabajos(cliente)
  );
  const [referencias, setReferencias] = useState<string[]>(() =>
    inicializarReferencias(cliente)
  );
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
    const tipo = normalizarTipoDocumento(cliente.tipoDocumento);
    setNombre(cliente.nombre);
    setTipoDocumento(tipo);
    setCi(formatearDocumento(cliente.ci || "", tipo));
    setRuc(formatearDocumento(cliente.ruc || "", "RUC"));
    setFechaNacimiento(formatearFechaInput(cliente.fechaNacimiento));
    setCodigoFacturacion(cliente.codigoFacturacion || "");
    setTelefono(cliente.telefono || "");
    setTelefonosExtra(
      cliente.telefonosExtra ? [...cliente.telefonosExtra] : []
    );
    setEmail(cliente.email || "");
    setDepartamento(cliente.departamento || "");
    setCiudad(cliente.ciudad || "");
    setBarrio(cliente.barrio || "");
    setDireccion(cliente.direccion || "");
    setMapsUrl(cliente.mapsUrl || "");
    setTrabajos(inicializarTrabajos(cliente));
    setReferencias(inicializarReferencias(cliente));
    setGarantes(inicializarGarantes(cliente));
    setEnInforconf(Boolean(cliente.enInforconf));
    setCiFrenteUrl(cliente.ciFrenteUrl);
    setCiDorsoUrl(cliente.ciDorsoUrl);
    setCasaFotoUrl(cliente.casaFotoUrl);
    setEstadoActivo(cliente.activo ? "true" : "false");
    setAbierto(true);
  };

  const handleTipoDocumentoChange = (nuevoTipo: TipoDocumento) => {
    setTipoDocumento(nuevoTipo);
    setCi((prev) => formatearDocumento(prev, nuevoTipo));
  };

  const agregarTelefonoExtra = () => {
    setTelefonosExtra((prev) => [...prev, ""]);
  };

  const actualizarTelefonoExtra = (idx: number, valor: string) => {
    setTelefonosExtra((prev) =>
      prev.map((tel, i) => (i === idx ? valor : tel))
    );
  };

  const quitarTelefonoExtra = (idx: number) => {
    setTelefonosExtra((prev) => prev.filter((_, i) => i !== idx));
  };

  const agregarTrabajo = () => {
    setTrabajos((prev) => [...prev, crearTrabajoVacio()]);
  };

  const actualizarTrabajo = <K extends keyof TrabajoItem>(
    idx: number,
    campo: K,
    valor: TrabajoItem[K]
  ) => {
    setTrabajos((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, [campo]: valor } : t))
    );
  };

  const quitarTrabajo = (idx: number) => {
    setTrabajos((prev) => {
      if (prev.length === 1) return [crearTrabajoVacio()];
      return prev.filter((_, i) => i !== idx);
    });
  };

  const agregarReferencia = () => {
    setReferencias((prev) => [...prev, ""]);
  };

  const actualizarReferencia = (idx: number, valor: string) => {
    setReferencias((prev) => prev.map((r, i) => (i === idx ? valor : r)));
  };

  const quitarReferencia = (idx: number) => {
    setReferencias((prev) => {
      if (prev.length === 1) return [""];
      return prev.filter((_, i) => i !== idx);
    });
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
        setCi(formatearDocumento(data.ci, tipoDocumento));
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

    const ciLimpio =
      tipoDocumento === "RUC"
        ? ci.replace(/[^\d-]/g, "").trim() || null
        : ci.replace(/[^\d]/g, "").trim() || null;

    const rucLimpio =
      ruc.replace(/[^\d-]/g, "").trim() ||
      (tipoDocumento === "RUC" ? ciLimpio : null);

    const telefonosExtraLimpios = telefonosExtra
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const trabajosLimpios = trabajos
      .map((t) => ({
        lugar: t.lugar.trim(),
        mapsUrl: t.mapsUrl.trim(),
      }))
      .filter((t) => t.lugar.length > 0 || t.mapsUrl.length > 0);

    const lugarTrabajoStr =
      trabajosLimpios
        .map((t) => t.lugar)
        .filter((l) => l.length > 0)
        .join("\n") || null;

    const lugarTrabajoMapsUrlStr =
      trabajosLimpios
        .map((t) => t.mapsUrl)
        .filter((u) => u.length > 0)
        .join("\n") || null;

    const referenciasStr =
      referencias
        .map((r) => r.trim())
        .filter((r) => r.length > 0)
        .join("\n") || null;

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
          tipoDocumento,
          ci: ciLimpio,
          ruc: rucLimpio,
          fechaNacimiento: fechaNacimiento || null,
          codigoFacturacion: codigoFacturacion.trim() || rucLimpio || ciLimpio,
          telefono: telefono.trim() || null,
          telefonosExtra: telefonosExtraLimpios,
          email: email.trim() || null,
          departamento: departamento.trim() || null,
          ciudad: ciudad.trim() || null,
          barrio: barrio.trim() || null,
          direccion: direccion.trim() || null,
          mapsUrl: mapsUrl.trim() || null,
          lugarTrabajo: lugarTrabajoStr,
          lugarTrabajoMapsUrl: lugarTrabajoMapsUrlStr,
          referencias: referenciasStr,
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
                        <label className={labelClass}>Tipo Documento</label>
                        <select
                          value={tipoDocumento}
                          onChange={(e) =>
                            handleTipoDocumentoChange(
                              e.target.value as TipoDocumento
                            )
                          }
                          className={inputClass}
                        >
                          <option value="CI">CI (Paraguay)</option>
                          <option value="RUC">RUC</option>
                          <option value="DNI">DNI (Extranjero)</option>
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>
                          {getLabelDocumento(tipoDocumento)}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={ci}
                          onChange={(e) =>
                            setCi(
                              formatearDocumento(e.target.value, tipoDocumento)
                            )
                          }
                          placeholder={getPlaceholderDocumento(tipoDocumento)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>RUC (Opcional)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={ruc}
                          onChange={(e) =>
                            setRuc(formatearDocumento(e.target.value, "RUC"))
                          }
                          placeholder="Ej: 5061299-4"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          placeholder="Se autocompleta con RUC o CI"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Contacto (con múltiples teléfonos opcionales) */}
                <div className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                      <Phone className="w-4 h-4 text-[#128A2A]" />
                      2. Contacto
                    </span>
                    <button
                      type="button"
                      onClick={agregarTelefonoExtra}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#006B3C] bg-[#47B527]/15 border border-[#47B527]/35 rounded-lg hover:bg-[#47B527]/25 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar teléfono
                    </button>
                  </div>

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

                  {telefonosExtra.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <label className={labelClass}>
                        Teléfonos adicionales (Opcional)
                      </label>
                      {telefonosExtra.map((telExtra, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="tel"
                            inputMode="tel"
                            value={telExtra}
                            onChange={(e) =>
                              actualizarTelefonoExtra(idx, e.target.value)
                            }
                            placeholder={`Teléfono adicional #${idx + 1}`}
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() => quitarTelefonoExtra(idx)}
                            aria-label={`Quitar teléfono adicional ${idx + 1}`}
                            className="p-2.5 text-rose-600 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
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

                {/* 4. Trabajo y referencias (múltiples campos como Garantes) */}
                <div className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                      <Briefcase className="w-4 h-4 text-[#0058A8]" />
                      4. Trabajo y Referencias
                    </span>
                    <button
                      type="button"
                      onClick={agregarTrabajo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#006B3C] bg-[#47B527]/15 border border-[#47B527]/35 rounded-lg hover:bg-[#47B527]/25 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar trabajo
                    </button>
                  </div>

                  <div className="space-y-3">
                    {trabajos.map((t, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-white rounded-xl border border-slate-200 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#003B73]/70 uppercase">
                            Trabajo #{idx + 1}
                          </span>
                          {(trabajos.length > 1 || t.lugar || t.mapsUrl) && (
                            <button
                              type="button"
                              onClick={() => quitarTrabajo(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Quitar
                            </button>
                          )}
                        </div>

                        <div>
                          <label className={labelClass}>Lugar de Trabajo</label>
                          <input
                            type="text"
                            value={t.lugar}
                            onChange={(e) =>
                              actualizarTrabajo(idx, "lugar", e.target.value)
                            }
                            placeholder="Ej: Comedor Mirian (Placita)"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] font-bold text-[#003B73]/80 uppercase tracking-wide">
                              Google Maps del Trabajo (Opcional)
                            </label>
                            {t.mapsUrl.trim().startsWith("http") && (
                              <a
                                href={t.mapsUrl.trim()}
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
                            value={t.mapsUrl}
                            onChange={(e) =>
                              actualizarTrabajo(idx, "mapsUrl", e.target.value)
                            }
                            placeholder="https://maps.app.goo.gl/... o coordenadas del trabajo"
                            className={inputClass}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Referencias múltiples debajo */}
                  <div className="pt-2 border-t border-[#003B73]/10 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-bold text-[#003B73]/80 uppercase tracking-wide">
                        Referencias
                      </label>
                      <button
                        type="button"
                        onClick={agregarReferencia}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#006B3C] bg-[#47B527]/15 border border-[#47B527]/35 rounded-lg hover:bg-[#47B527]/25 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar referencia
                      </button>
                    </div>

                    <div className="space-y-2">
                      {referencias.map((ref, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={ref}
                            onChange={(e) =>
                              actualizarReferencia(idx, e.target.value)
                            }
                            placeholder={
                              idx === 0
                                ? "Ej: Verónica González (0981...)"
                                : `Referencia #${idx + 1}`
                            }
                            className={inputClass}
                          />
                          {(referencias.length > 1 || ref) && (
                            <button
                              type="button"
                              onClick={() => quitarReferencia(idx)}
                              aria-label={`Quitar referencia ${idx + 1}`}
                              className="p-2.5 text-rose-600 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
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

                {/* 6. Estado en Cartera e Inforconf (sin dropdown flotante) */}
                <div className={cardClass}>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    6. Estado y Seguimiento
                  </span>

                  <div className="space-y-3">
                    <div>
                      <label className={labelClass}>Estado en Cartera</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setEstadoActivo("true")}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            estadoActivo === "true"
                              ? "bg-[#47B527]/10 border-[#47B527] ring-2 ring-[#47B527]/20"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              estadoActivo === "true"
                                ? "text-[#128A2A]"
                                : "text-slate-400"
                            }`}
                          />
                          <div>
                            <span className="block text-xs font-bold text-slate-900">
                              Activo
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              Visible en listados y nuevas ventas
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEstadoActivo("false")}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            estadoActivo === "false"
                              ? "bg-slate-200/70 border-slate-500 ring-2 ring-slate-400/25"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <Archive
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              estadoActivo === "false"
                                ? "text-slate-700"
                                : "text-slate-400"
                            }`}
                          />
                          <div>
                            <span className="block text-xs font-bold text-slate-900">
                              Inactivo / Archivado
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              Oculto en selecciones rápidas
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/70 cursor-pointer">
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