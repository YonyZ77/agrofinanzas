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
          "linear-gradient(135deg, #061B49 0%, #09359A 60%, #1F7A5C 100%)",
      }}
    >
      {/* Contenedor animado del isotipo */}
      <div className="relative flex items-center justify-center animate-[pulse_1.4s_ease-in-out_infinite]">
        {/* Halo luminoso */}
        <div className="absolute w-32 h-32 rounded-full bg-[#5FD136]/20 blur-xl animate-ping" />

        {/* Isotipo SVG nitido en cualquier resolucion */}
        <div className="relative w-24 h-24 rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
          <svg
            viewBox="0 0 120 120"
            className="w-16 h-16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Orbita */}
            <ellipse
              cx="60"
              cy="60"
              rx="46"
              ry="20"
              transform="rotate(-28 60 60)"
              stroke="#5FD136"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Letra F */}
            <path
              d="M44 30H82V42H58V54H76V66H58V90H44V30Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </div>

      {/* Nombre de marca */}
      <div className="mt-5 text-center">
        <p className="text-2xl font-extrabold tracking-widest text-white">
          FINAN<span className="text-[#5FD136]">PY</span>
        </p>
        <p className="text-xs text-blue-100/80 mt-1 tracking-wide">
          Cobranza Digital
        </p>
      </div>

      {/* Barra de progreso inferior */}
      <div className="mt-6 w-36 h-1 bg-white/15 rounded-full overflow-hidden">
        <div className="h-full bg-[#5FD136] rounded-full animate-[loadingBar_0.95s_ease-out_forwards]" />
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