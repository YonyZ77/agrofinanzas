"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CalendarClock,
  BarChart3,
  CircleDollarSign,
} from "lucide-react";
import { LogoutButton } from "./LogoutButton";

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
];

export function Sidebar() {
  const pathname = usePathname();

  if (pathname.startsWith("/login")) {
    return null;
  }

  return (
    <>
      {/* Sidebar fijo para Escritorio */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 z-30">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-800">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <CircleDollarSign className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-base tracking-tight text-white block leading-none">
              FinanPy
            </span>
            <span className="text-[11px] text-slate-400 block mt-1">
              Cobranza Digital
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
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
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activo
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    activo ? "text-white" : "text-slate-400"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-xs font-medium text-slate-300">Encarnacion, PY</p>
            <p className="text-[11px] text-emerald-400 flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Sincronizado con Supabase
            </p>
          </div>

          <LogoutButton />
        </div>
      </aside>

      {/* Barra superior compacta en Movil */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 h-14 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2">
          <CircleDollarSign className="w-5 h-5 text-emerald-400" />
          <span className="font-bold text-sm">FinanPy</span>
        </div>
        <div className="w-36">
          <LogoutButton />
        </div>
      </header>

      {/* Navegacion inferior fija en Movil (5 pestanas) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16">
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
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                activo
                  ? "text-emerald-600"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}