"use client";

import { useEffect, useState } from "react";

const SPLASH_KEY = "agrofinanzas_splash_visto";

function esModoStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

export function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!esModoStandalone()) return;
    if (sessionStorage.getItem(SPLASH_KEY)) return;

    sessionStorage.setItem(SPLASH_KEY, "1");

    const timerMostrar = setTimeout(() => setVisible(true), 0);
    const timerSalida = setTimeout(() => setSaliendo(true), 650);
    const timerOcultar = setTimeout(() => setVisible(false), 1000);

    return () => {
      clearTimeout(timerMostrar);
      clearTimeout(timerSalida);
      clearTimeout(timerOcultar);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center transition-all duration-350 ease-out pointer-events-none ${
        saliendo ? "opacity-0 scale-105" : "opacity-100 scale-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #0058A8 0%, #003B73 58%, #002347 100%)",
      }}
    >
      {/* Brillo ambiental suave detrás del logo */}
      <div className="absolute w-72 h-72 rounded-full bg-[#47B527]/15 blur-3xl animate-pulse" />

      {/* Contenedor principal del logo */}
      <div className="relative flex items-center justify-center animate-[logoPop_0.45s_cubic-bezier(0.22,1,0.36,1)_forwards]">
        {/* Anillo giratorio con gradiente */}
        <div
          className="absolute -inset-2.5 rounded-[28px] opacity-80 animate-[spinSlow_3.5s_linear_infinite]"
          style={{
            background:
              "conic-gradient(from 0deg, #47B527 0%, transparent 35%, #5FD136 55%, transparent 80%, #47B527 100%)",
          }}
        />

        {/* Recorte interno para que el anillo quede como borde fino */}
        <div className="relative w-24 h-24 rounded-3xl bg-white p-2 flex items-center justify-center shadow-2xl overflow-hidden">
          <img
            src="/agrofinanzasicon.jpeg?v=1"
            alt="Agrofinanzas"
            className="w-full h-full object-contain relative z-10"
          />

          {/* Destello de luz diagonal sobre el logo */}
          <div className="absolute inset-0 z-20 -translate-x-full bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[-20deg] animate-[shineSweep_0.65s_0.15s_ease-in-out_forwards]" />
        </div>
      </div>

      {/* Nombre de marca con entrada escalonada */}
      <div className="mt-6 text-center opacity-0 animate-[fadeUp_0.35s_0.1s_cubic-bezier(0.22,1,0.36,1)_forwards]">
        <p className="text-2xl font-extrabold tracking-[0.18em] text-white">
          <span className="text-[#5FD136]">AGRO</span>FINANZAS
        </p>
        <p className="text-[11px] text-blue-100/80 mt-1.5 tracking-[0.22em] uppercase">
          Gestión y Cobranzas
        </p>
      </div>

      {/* Barra de progreso inferior */}
      <div className="mt-7 w-40 h-1 bg-white/15 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full animate-[loadingBar_0.65s_cubic-bezier(0.4,0,0.2,1)_forwards]"
          style={{
            background: "linear-gradient(90deg, #00A37E 0%, #5FD136 100%)",
          }}
        />
      </div>

      <style jsx>{`
        @keyframes logoPop {
          0% {
            opacity: 0;
            transform: scale(0.75) translateY(12px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        @keyframes shineSweep {
          0% {
            transform: translateX(-140%) skewX(-20deg);
          }
          100% {
            transform: translateX(180%) skewX(-20deg);
          }
        }

        @keyframes spinSlow {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes fadeUp {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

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
