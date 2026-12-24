"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

const NOMBRES_MODULO: Record<string, string> = {
  "/": "Inicio",
  "/clientes": "Cartera de Clientes",
  "/cobranzas": "Cobranzas",
  "/calendario": "Agenda",
  "/reportes": "Reportes",
  "/inforconf": "Alertas Inforconf",
  "/auditoria": "Auditoría",
  "/login": "Iniciar Sesión",
};

function obtenerNombreModulo(pathname: string): string {
  if (NOMBRES_MODULO[pathname]) return NOMBRES_MODULO[pathname];
  if (pathname.startsWith("/clientes/")) return "Ficha del Cliente";
  if (pathname.startsWith("/cobranzas/")) return "Detalle de Cobranza";
  if (pathname.startsWith("/inforconf")) return "Alertas Inforconf";
  if (pathname.startsWith("/auditoria")) return "Auditoría";
  return "Módulo";
}

export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cargando, setCargando] = useState(false);
  const [destino, setDestino] = useState<string | null>(null);
  const [progreso, setProgreso] = useState(0);

  // Cuando cambia la ruta o query params, termina la carga
  useEffect(() => {
    if (!cargando) return;
    setProgreso(100);
    const timer = setTimeout(() => {
      setCargando(false);
      setDestino(null);
      setProgreso(0);
    }, 180);
    return () => clearTimeout(timer);
  }, [pathname, searchParams]);

  // Escucha clics en enlaces internos <a>
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      const targetAttr = anchor.getAttribute("target");
      if (
        !href ||
        targetAttr === "_blank" ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("#") ||
        anchor.hasAttribute("download")
      ) {
        return;
      }

      const urlDestino = new URL(href, window.location.origin);
      const rutaActual = window.location.pathname + window.location.search;
      const rutaNueva = urlDestino.pathname + urlDestino.search;

      if (rutaActual === rutaNueva) return;

      setDestino(obtenerNombreModulo(urlDestino.pathname));
      setCargando(true);
      setProgreso(25);
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // Avance simulado fluido mientras responde el servidor
  useEffect(() => {
    if (!cargando) return;
    const interval = setInterval(() => {
      setProgreso((prev) => (prev < 88 ? prev + Math.max(2, (88 - prev) * 0.15) : prev));
    }, 140);

    // Seguro por si una navegacion se cancela
    const timeout = setTimeout(() => {
      setCargando(false);
      setDestino(null);
      setProgreso(0);
    }, 10000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [cargando]);

  if (!cargando) return null;

  return (
    <>
      {/* Barra superior de progreso */}
      <div className="fixed top-0 inset-x-0 z-[100] h-1 bg-transparent pointer-events-none">
        <div
          className="h-full transition-all duration-150 ease-out shadow-sm"
          style={{
            width: `${progreso}%`,
            background:
              "linear-gradient(90deg, #0058A8 0%, #00A37E 55%, #5FD136 100%)",
          }}
        />
      </div>

      {/* Tarjeta sutil de carga (no bloquea visualmente todo en negro) */}
      <div className="fixed inset-0 z-[90] bg-[#F4F8FB]/60 backdrop-blur-[2px] flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white/95 border border-slate-200 shadow-xl rounded-2xl px-5 py-4 flex items-center gap-3.5 max-w-xs w-full">
          <div className="w-10 h-10 rounded-xl bg-[#003B73]/5 border border-[#003B73]/10 flex items-center justify-center shrink-0">
            <Loader2 className="w-5 h-5 text-[#0058A8] animate-spin" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#003B73] truncate">
              {destino ? `Abriendo ${destino}` : "Cargando..."}
            </p>
            <p className="text-[11px] text-slate-500">
              Un momento por favor...
            </p>
          </div>
        </div>
      </div>
    </>
  );
}