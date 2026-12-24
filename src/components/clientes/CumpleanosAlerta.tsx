"use client";

import { useEffect, useState } from "react";
import { Cake, MessageCircle, X } from "lucide-react";

interface CumpleItem {
  id: number;
  nombre: string;
  telefono: string | null;
  diasFaltantes: number;
  edadQueCumple: number;
  fechaProximo: string;
}

function limpiarTelefonoWhatsApp(tel: string): string {
  const digits = tel.replace(/[^\d]/g, "");
  if (digits.startsWith("0")) return `595${digits.slice(1)}`;
  if (!digits.startsWith("595") && digits.length <= 9) return `595${digits}`;
  return digits;
}

function textoDias(dias: number): string {
  if (dias === 0) return "¡Hoy!";
  if (dias === 1) return "Mañana";
  return `En ${dias} días`;
}

export function CumpleanosAlerta() {
  const [items, setItems] = useState<CumpleItem[]>([]);
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    let activo = true;
    fetch("/api/clientes/cumpleanos")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (activo && Array.isArray(data?.cumpleanos)) {
          setItems(data.cumpleanos);
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, []);

  if (oculto || items.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#47B527]/35 bg-[#F4FBF2] p-3.5 sm:p-4 shadow-xs">
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#47B527] text-white flex items-center justify-center shrink-0">
            <Cake className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#003B73] leading-tight">
              Próximos cumpleaños ({items.length})
            </h4>
            <p className="text-[11px] text-[#006B3C]">
              Clientes que cumplen años en los próximos 3 días
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOculto(true)}
          aria-label="Ocultar aviso"
          className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.map((item) => {
          const waNumber = item.telefono
            ? limpiarTelefonoWhatsApp(item.telefono)
            : null;
          const mensaje = encodeURIComponent(
            `¡Feliz cumpleaños, ${item.nombre}! Desde Agrofinanzas le deseamos un excelente día.`
          );

          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 bg-white border border-[#003B73]/10 rounded-xl px-3 py-2"
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#003B73] truncate block">
                  {item.nombre}
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  <span
                    className={
                      item.diasFaltantes === 0
                        ? "font-bold text-[#128A2A]"
                        : "font-semibold text-[#0058A8]"
                    }
                  >
                    {textoDias(item.diasFaltantes)}
                  </span>{" "}
                  ({item.fechaProximo}) · Cumple {item.edadQueCumple} años
                </p>
              </div>

              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}?text=${mensaje}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Saludar por WhatsApp"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#47B527]/15 text-[#006B3C] hover:bg-[#47B527]/25 text-[11px] font-bold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Saludar</span>
                </a>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}