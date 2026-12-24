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

export function CumpleanosBotonModal() {
  const [items, setItems] = useState<CumpleItem[]>([]);
  const [abierto, setAbierto] = useState(false);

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

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={`relative inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
          items.length > 0
            ? "bg-[#F4FBF2] text-[#006B3C] border-[#47B527]/50 hover:bg-[#47B527]/15"
            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
        }`}
      >
        <Cake
          className={`w-3 h-3 ${
            items.length > 0 ? "text-[#47B527]" : "text-slate-400"
          }`}
        />
        <span>Cumpleaños</span>
        {items.length > 0 && (
          <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#47B527] text-white text-[9px] font-bold leading-none">
            {items.length}
          </span>
        )}
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-[#001F3F]/75 flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900 overflow-hidden touch-none">
          <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[85dvh] flex flex-col">
            <div
              className="px-4 sm:px-5 py-3.5 text-white flex items-center justify-between shrink-0 touch-none"
              style={{
                background:
                  "linear-gradient(120deg, #003B73 0%, #0058A8 58%, #006B3C 100%)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                  <Cake className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold leading-tight">
                    Próximos cumpleaños
                  </h3>
                  <p className="text-[11px] text-blue-100/90">
                    Clientes que cumplen años en los próximos 3 días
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

            <div className="flex-1 p-4 space-y-2.5 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
              {items.length === 0 ? (
                <div className="py-8 text-center text-slate-500 space-y-1">
                  <Cake className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">
                    Sin cumpleaños próximos
                  </p>
                  <p className="text-[11px]">
                    Ningún cliente activo cumple años en los próximos 3 días.
                  </p>
                </div>
              ) : (
                items.map((item) => {
                  const waNumber = item.telefono
                    ? limpiarTelefonoWhatsApp(item.telefono)
                    : null;
                  const mensaje = encodeURIComponent(
                    `¡Feliz cumpleaños, ${item.nombre}! Desde Agrofinanzas le deseamos un excelente día.`
                  );

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 bg-[#F4F8FB] border border-[#003B73]/10 rounded-xl px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#003B73] truncate">
                          {item.nombre}
                        </p>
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
                          ({item.fechaProximo}) · Cumple {item.edadQueCumple}{" "}
                          años
                        </p>
                      </div>

                      {waNumber && (
                        <a
                          href={`https://wa.me/${waNumber}?text=${mensaje}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#47B527] text-white hover:bg-[#128A2A] text-[11px] font-bold transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Saludar</span>
                        </a>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-3 bg-white border-t border-slate-200 flex justify-end shrink-0 touch-none">
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}