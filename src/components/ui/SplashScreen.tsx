"use client";

import { useEffect, useState } from "react";

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    // Inicia el desvanecimiento a los 900ms y desmonta a los 1300ms
    const timerSalida = setTimeout(() => setSaliendo(true), 900);
    const timerOcultar = setTimeout(() => setVisible(false), 1300);

    return () => {
      clearTimeout(timerSalida);
      clearTimeout(timerOcultar);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-400 pointer-events-none ${
        saliendo ? "opacity-0" : "opacity-100"
      }`}
      style={{
        background:
          "linear-gradient(135deg, #003B73 0%, #0058A8 52%, #006B3C 100%)",
      }}
    >
      {/* Contenedor animado del logo */}
      <div className="relative flex items-center justify-center animate-[pulse_1.4s_ease-in-out_infinite]">
        {/* Halo luminoso */}
        <div className="absolute w-32 h-32 rounded-full bg-[#47B527]/25 blur-xl animate-ping" />

        {/* Logo Agrofinanzas */}
        <div className="relative w-24 h-24 rounded-3xl bg-white p-2 flex items-center justify-center shadow-2xl ring-2 ring-white/30 overflow-hidden">
          <img
            src="/agrofinanzasicon.jpeg"
            alt="Agrofinanzas"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Nombre de marca */}
      <div className="mt-5 text-center">
        <p className="text-2xl font-extrabold tracking-widest text-white">
          <span className="text-[#47B527]">AGRO</span>FINANZAS
        </p>
        <p className="text-xs text-blue-100/85 mt-1 tracking-wide">
          Gestión y Cobranzas
        </p>
      </div>

      {/* Barra de progreso inferior */}
      <div className="mt-6 w-36 h-1 bg-white/15 rounded-full overflow-hidden">
        <div className="h-full bg-[#47B527] rounded-full animate-[loadingBar_0.95s_ease-out_forwards]" />
      </div>

      <style jsx>{`
        @keyframes loadingBar {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}