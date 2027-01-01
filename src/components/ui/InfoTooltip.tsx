"use client";

import { useState, useRef, useEffect } from "react";
import { Info } from "lucide-react";

export function InfoTooltip({
  texto,
  titulo,
  align = "center",
  className = "",
  iconClassName = "",
}: {
  texto: string;
  titulo?: string;
  align?: "left" | "center" | "right";
  className?: string;
  iconClassName?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [esHover, setEsHover] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  const visible = abierto || esHover;

  useEffect(() => {
    if (!abierto) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setAbierto(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [abierto]);

  const posClass =
    align === "right"
      ? "right-0"
      : align === "left"
      ? "left-0"
      : "left-1/2 -translate-x-1/2";

  const arrowClass =
    align === "right"
      ? "right-2"
      : align === "left"
      ? "left-2"
      : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex items-center align-middle ${className}`}
      onMouseEnter={() => setEsHover(true)}
      onMouseLeave={() => setEsHover(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setAbierto((prev) => !prev);
        }}
        aria-label={titulo ? `Información sobre ${titulo}` : "Ver explicación"}
        aria-expanded={visible}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-slate-400 hover:text-[#0058A8] focus:outline-none focus:ring-2 focus:ring-[#0058A8]/40 transition-colors cursor-pointer"
      >
        <Info className={`w-3.5 h-3.5 ${iconClassName}`} />
      </button>

      {visible && (
        <span
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute bottom-full mb-2 z-50 w-60 max-w-[80vw] rounded-xl bg-slate-900 text-white border border-slate-700/80 px-3 py-2.5 text-[11px] leading-relaxed font-normal normal-case tracking-normal shadow-xl pointer-events-auto text-left ${posClass}`}
        >
          {titulo && (
            <span className="block font-semibold text-white mb-0.5">
              {titulo}
            </span>
          )}
          <span className="block text-slate-200">{texto}</span>
          <span
            className={`absolute top-full -mt-1 w-2 h-2 rotate-45 bg-slate-900 border-r border-b border-slate-700/80 ${arrowClass}`}
          />
        </span>
      )}
    </span>
  );
}
