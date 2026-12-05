"use client";

import React, { createContext, useContext, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface PrivacidadContextType {
  oculto: boolean;
  alternarPrivacidad: () => void;
}

const PrivacidadContext = createContext<PrivacidadContextType>({
  oculto: true,
  alternarPrivacidad: () => {},
});

export function PrivacidadProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Por defecto siempre inicia oculto (en asteriscos) al abrir o recargar
  const [oculto, setOculto] = useState(true);

  const alternarPrivacidad = () => setOculto((prev) => !prev);

  return (
    <PrivacidadContext.Provider value={{ oculto, alternarPrivacidad }}>
      {children}
    </PrivacidadContext.Provider>
  );
}

export function usePrivacidad() {
  return useContext(PrivacidadContext);
}

export function BotonPrivacidadGlobal({
  className = "",
}: {
  className?: string;
}) {
  const { oculto, alternarPrivacidad } = usePrivacidad();

  return (
    <button
      type="button"
      onClick={alternarPrivacidad}
      title={oculto ? "Mostrar montos en pantalla" : "Ocultar montos en pantalla"}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
        oculto
          ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
      } ${className}`}
    >
      {oculto ? (
        <>
          <Eye className="w-3.5 h-3.5" />
          <span>Mostrar montos</span>
        </>
      ) : (
        <>
          <EyeOff className="w-3.5 h-3.5" />
          <span>Ocultar montos</span>
        </>
      )}
    </button>
  );
}

export function MontoPrivado({
  valorFormateado,
  mascara = "Gs. ********",
  className = "",
}: {
  valorFormateado: string;
  mascara?: string;
  className?: string;
}) {
  const { oculto, alternarPrivacidad } = usePrivacidad();

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        alternarPrivacidad();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          alternarPrivacidad();
        }
      }}
      title={oculto ? "Toca para ver el monto" : "Toca para ocultar el monto"}
      className={`cursor-pointer select-none inline-flex items-center gap-1.5 rounded transition-opacity hover:opacity-80 ${className}`}
    >
      {oculto ? (
        <span className="tracking-wider font-mono">{mascara}</span>
      ) : (
        <span>{valorFormateado}</span>
      )}
    </span>
  );
}