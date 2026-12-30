"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wallet,
  Package,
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
    href: "/productos",
    label: "Productos",
    icon: Package,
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

// En la barra inferior móvil dejamos las 5 pestañas principales
const mobileBottomItems = [
  navItems[0], // Inicio
  navItems[1], // Clientes
  navItems[2], // Cobranzas
  navItems[4], // Agenda
  navItems[5], // Reportes
];

export function Sidebar() {
  const pathname = usePathname();

  if (pathname.startsWith("/login")) {
    return null;
  }

  const productosActivo = pathname.startsWith("/productos");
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
            href="/productos"
            onClick={() => manejarSalidaAuditoria("/productos")}
            aria-label="Catálogo de Productos"
            title="Productos"
            className={`p-2 rounded-xl border transition-colors ${
              productosActivo
                ? "bg-[#47B527] text-[#003B73] border-[#47B527]"
                : "bg-white/10 text-[#47B527] border-white/15 hover:bg-white/20"
            }`}
          >
            <Package className="w-4 h-4" />
          </Link>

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

      {/* Navegacion inferior fija en Movil (5 pestanas) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16 shadow-lg">
        {mobileBottomItems.map((item) => {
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
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                activo ? "text-[#0058A8]" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <div
                className={`p-1.5 rounded-lg ${
                  activo ? "text-white shadow-sm" : ""
                }`}
                style={
                  activo
                    ? {
                        background:
                          "linear-gradient(45deg, #0058A8 0%, #47B527 100%)",
                      }
                    : undefined
                }
              >
                <Icon className="w-4 h-4" />
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}