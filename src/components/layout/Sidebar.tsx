"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CalendarClock,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import { LogoutButton } from "./LogoutButton";
import { FinanpyBrand } from "@/components/ui/FinanpyBrand";

const navItems = [
  {
    href: "/",
    label: "Inicio",
    icon: LayoutDashboard,
  },
  {
    href: "/clientes",
    label: "Clientes",
    icon: Users,
  },
  {
    href: "/cobranzas",
    label: "Cobranzas",
    icon: Wallet,
  },
  {
    href: "/calendario",
    label: "Agenda",
    icon: CalendarClock,
  },
  {
    href: "/reportes",
    label: "Reportes",
    icon: BarChart3,
  },
  {
    href: "/auditoria",
    label: "Auditoria",
    icon: ShieldCheck,
  },
];

const mobileBottomItems = navItems.slice(0, 5);

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const navRef = useRef<HTMLElement | null>(null);
  const draggingRef = useRef(false);
  const activeIdxRef = useRef<number | null>(null);

  const [dragX, setDragX] = useState<number | null>(null);
  const [navWidth, setNavWidth] = useState(0);
  const [activeDragIdx, setActiveDragIdx] = useState<number | null>(null);

  if (pathname.startsWith("/login")) {
    return null;
  }

  const auditoriaActiva = pathname.startsWith("/auditoria");

  const manejarSalidaAuditoria = (destinoHref: string) => {
    if (
      pathname.startsWith("/auditoria") &&
      !destinoHref.startsWith("/auditoria")
    ) {
      fetch("/api/auditoria/acceso", {
        method: "DELETE",
        keepalive: true,
      }).catch(() => {});
    }
  };

  const calcularIndice = (clientX: number) => {
    const rect = navRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 0, width: 0, idx: 0 };

    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const idx = Math.min(
      mobileBottomItems.length - 1,
      Math.max(0, Math.floor((x / rect.width) * mobileBottomItems.length))
    );

    return { x, width: rect.width, idx };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const { x, width, idx } = calcularIndice(e.clientX);
    draggingRef.current = true;
    activeIdxRef.current = idx;
    setNavWidth(width);
    setDragX(x);
    setActiveDragIdx(idx);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    const { x, width, idx } = calcularIndice(e.clientX);
    setNavWidth(width);
    setDragX(x);

    if (idx !== activeIdxRef.current) {
      activeIdxRef.current = idx;
      setActiveDragIdx(idx);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(8);
      }
    }
  };

  const finalizarGesto = (
    navegar: boolean,
    e?: React.PointerEvent<HTMLElement>
  ) => {
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }

    const idxFinal =
      e && navegar ? calcularIndice(e.clientX).idx : activeIdxRef.current;

    draggingRef.current = false;
    activeIdxRef.current = null;
    setDragX(null);
    setActiveDragIdx(null);

    if (navegar && idxFinal !== null) {
      const destino = mobileBottomItems[idxFinal];
      if (destino && destino.href !== pathname) {
        manejarSalidaAuditoria(destino.href);
        router.push(destino.href);
      }
    }
  };

  const getMagnification = (idx: number) => {
    if (dragX === null || navWidth === 0) {
      return { scale: 1, lift: 0 };
    }

    const itemWidth = navWidth / mobileBottomItems.length;
    const itemCenter = itemWidth * idx + itemWidth / 2;
    const distance = Math.abs(dragX - itemCenter);
    const maxDistance = itemWidth * 1.35;

    if (distance >= maxDistance) {
      return { scale: 1, lift: 0 };
    }

    const ratio = 1 - distance / maxDistance;
    const eased = ratio * ratio;

    return {
      scale: 1 + eased * 0.35,
      lift: eased * 10,
    };
  };

  return (
    <>
      {/* Sidebar fijo para Escritorio */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#003B73] text-slate-100 border-r border-[#002D59] z-30">
        <div className="flex items-center px-5 h-18 py-4 border-b border-white/10">
          <Link
            href="/"
            onClick={() => manejarSalidaAuditoria("/")}
            className="block"
          >
            <FinanpyBrand size="md" darkBg />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const activo =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => manejarSalidaAuditoria(item.href)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  activo
                    ? "text-white shadow-md"
                    : "text-blue-100/80 hover:bg-white/10 hover:text-white"
                }`}
                style={
                  activo
                    ? {
                        background:
                          "linear-gradient(90deg, #0058A8 0%, #00A37E 62%, #47B527 100%)",
                      }
                    : undefined
                }
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    activo ? "text-white" : "text-[#47B527]"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-2">
            <p className="text-xs font-medium text-blue-100">Encarnacion, PY</p>
            <p className="text-[11px] text-[#47B527] flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#47B527] inline-block" />
              Sincronizado con Supabase
            </p>
          </div>

          <LogoutButton />
        </div>
      </aside>

      {/* Barra superior limpia en Movil */}
      <header className="md:hidden sticky top-0 z-30 bg-[#003B73] text-white px-4 h-14 flex items-center justify-between gap-3 border-b border-white/10 shadow-sm">
        <Link
          href="/"
          onClick={() => manejarSalidaAuditoria("/")}
          className="shrink-0"
        >
          <FinanpyBrand size="sm" showSubtitle={false} darkBg />
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/auditoria"
            aria-label="Registro de Auditoria"
            title="Auditoria"
            className={`p-2 rounded-xl border transition-colors ${
              auditoriaActiva
                ? "bg-[#47B527] text-[#003B73] border-[#47B527]"
                : "bg-white/10 text-[#47B527] border-white/15 hover:bg-white/20"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
          </Link>

          <div className="shrink-0">
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Navegacion inferior scrubbable (efecto Dock) en Movil */}
      <nav
        ref={navRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finalizarGesto(true, e)}
        onPointerCancel={(e) => finalizarGesto(false, e)}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 shadow-lg touch-none select-none overflow-visible"
      >
        {mobileBottomItems.map((item, idx) => {
          const Icon = item.icon;
          const esRutaActual =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const resaltado =
            activeDragIdx !== null ? activeDragIdx === idx : esRutaActual;
          const { scale, lift } = getMagnification(idx);

          return (
            <button
              key={item.href}
              type="button"
              aria-label={item.label}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold outline-none ${
                resaltado ? "text-[#0058A8]" : "text-slate-500"
              }`}
            >
              <div
                className="flex flex-col items-center justify-center gap-0.5 will-change-transform"
                style={{
                  transform: `translateY(-${lift}px) scale(${scale})`,
                  transition:
                    dragX === null
                      ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
                      : "transform 60ms linear",
                }}
              >
                <div
                  className={`p-1.5 rounded-xl ${
                    resaltado ? "text-white shadow-md" : ""
                  }`}
                  style={
                    resaltado
                      ? {
                          background:
                            "linear-gradient(45deg, #0058A8 0%, #47B527 100%)",
                        }
                      : undefined
                  }
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={resaltado ? "font-bold" : ""}>
                  {item.label}
                </span>
              </div>
            </button>
          );
        })}
      </nav>
    </>
  );
}