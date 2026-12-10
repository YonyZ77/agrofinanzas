"use client";

import { useState } from "react";
import { X, ZoomIn, FileImage } from "lucide-react";

interface Props {
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
  casaFotoUrl: string | null;
}

export function DocumentosClienteGaleria({
  ciFrenteUrl,
  ciDorsoUrl,
  casaFotoUrl,
}: Props) {
  const [imagenActiva, setImagenActiva] = useState<{
    titulo: string;
    url: string;
  } | null>(null);

  const items = [
    { titulo: "Cédula (Frente)", url: ciFrenteUrl },
    { titulo: "Cédula (Dorso)", url: ciDorsoUrl },
    { titulo: "Foto de la Casa", url: casaFotoUrl },
  ].filter((item): item is { titulo: string; url: string } => Boolean(item.url));

  if (items.length === 0) return null;

  return (
    <>
      <div className="mt-4 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase mb-2.5">
          <FileImage className="w-3.5 h-3.5 text-[#09359A]" />
          Documentos y Ubicación Visual ({items.length})
        </div>

        <div className="grid grid-cols-3 sm:max-w-md gap-2.5">
          {items.map((item) => (
            <button
              key={item.titulo}
              type="button"
              onClick={() => setImagenActiva(item)}
              className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 text-left hover:border-[#09359A] transition-colors"
            >
              <div className="h-20 w-full relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.titulo}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <ZoomIn className="w-4 h-4 text-white" />
                </div>
              </div>
              <span className="block px-2 py-1 text-[11px] font-semibold text-slate-700 truncate bg-white">
                {item.titulo}
              </span>
            </button>
          ))}
        </div>
      </div>

      {imagenActiva && (
        <div
          onClick={() => setImagenActiva(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl overflow-hidden max-w-2xl w-full shadow-2xl border border-slate-200"
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <span className="text-sm font-bold">{imagenActiva.titulo}</span>
              <button
                type="button"
                onClick={() => setImagenActiva(null)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-2 bg-slate-950 flex items-center justify-center max-h-[80dvh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagenActiva.url}
                alt={imagenActiva.titulo}
                className="max-h-[76dvh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}