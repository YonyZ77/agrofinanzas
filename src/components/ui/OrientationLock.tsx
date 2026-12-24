"use client";

import { RotateCcw } from "lucide-react";

export function OrientationLock() {
  return (
    <div
      className="fixed inset-0 z-[9999] hidden flex-col items-center justify-center p-6 text-center text-white [@media(orientation:landscape)_and_(max-height:600px)]:flex"
      style={{
        background:
          "linear-gradient(135deg, #003B73 0%, #0058A8 60%, #006B3C 100%)",
      }}
    >
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm">
        <RotateCcw className="h-8 w-8 text-[#47B527]" />
      </div>

      <h2 className="text-xl font-bold tracking-tight">
        Gira tu teléfono
      </h2>

      <p className="mt-2 max-w-xs text-sm text-blue-100/90">
        Agrofinanzas está diseñado para usarse en{" "}
        <strong className="text-white">posición vertical</strong>. Por favor,
        rota el dispositivo para continuar.
      </p>
    </div>
  );
}