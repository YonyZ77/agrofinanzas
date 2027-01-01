"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Calendar, X, ChevronDown } from "lucide-react";

function restarDiasIso(fechaIso: string, dias: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - dias);
  return dt.toISOString().slice(0, 10);
}

function formatearCorto(fechaIso: string, incluirAnio = false): string {
  const [y, m, d] = fechaIso.split("-");
  const meses = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  const mesIdx = Number(m) - 1;
  return incluirAnio
    ? `${Number(d)} ${meses[mesIdx] ?? m} ${y}`
    : `${Number(d)} ${meses[mesIdx] ?? m}`;
}

export function SelectorPeriodoModal({
  desde,
  hasta,
  hoyIso,
  primerDiaMesIso,
  onAplicar,
}: {
  desde: string;
  hasta: string;
  hoyIso: string;
  primerDiaMesIso: string;
  onAplicar: (nuevoDesde: string, nuevoHasta: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [draftDesde, setDraftDesde] = useState(desde);
  const [draftHasta, setDraftHasta] = useState(hasta);
  const [montado, setMontado] = useState(false);

  const anioActual = Number(hoyIso.slice(0, 4)) || 2027;
  const aniosDisponibles = Array.from(
    { length: Math.max(1, anioActual - 2019) },
    (_, i) => 2020 + i
  );

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    setDraftDesde(desde);
    setDraftHasta(hasta);
  }, [desde, hasta, abierto]);

  useEffect(() => {
    if (!abierto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [abierto]);

  const hace7Iso = restarDiasIso(hoyIso, 6);
  const primerDiaAnioIso = `${anioActual}-01-01`;

  const presets = [
    { label: "Informe del día", d: hoyIso, h: hoyIso },
    { label: "Últimos 7 días", d: hace7Iso, h: hoyIso },
    { label: "Este mes", d: primerDiaMesIso, h: hoyIso },
    { label: "Este año", d: primerDiaAnioIso, h: hoyIso },
  ];

  const esRangoAnualCompleto = (d: string, h: string) =>
    d.endsWith("-01-01") && h.endsWith("-12-31");

  const getAniosEnRango = (d: string, h: string) => {
    const startY = Number(d.slice(0, 4));
    const endY = Number(h.slice(0, 4));
    if (!startY || !endY || endY < startY) return [];
    const lista: number[] = [];
    for (let y = startY; y <= endY; y++) lista.push(y);
    return lista;
  };

  const presetActivo = presets.find((p) => p.d === desde && p.h === hasta);
  const mismoAnio = desde.slice(0, 4) === hasta.slice(0, 4);
  const etiquetaBoton = presetActivo
    ? presetActivo.label
    : esRangoAnualCompleto(desde, hasta)
    ? desde.slice(0, 4) === hasta.slice(0, 4)
      ? `Año ${desde.slice(0, 4)}`
      : `${desde.slice(0, 4)} — ${hasta.slice(0, 4)}`
    : desde === hasta
    ? formatearCorto(desde, true)
    : `${formatearCorto(desde, !mismoAnio)} — ${formatearCorto(hasta, !mismoAnio)}`;

  const draftMismoAnio = draftDesde.slice(0, 4) === draftHasta.slice(0, 4);
  const tituloDraft = esRangoAnualCompleto(draftDesde, draftHasta)
    ? draftDesde.slice(0, 4) === draftHasta.slice(0, 4)
      ? `Año ${draftDesde.slice(0, 4)}`
      : `${draftDesde.slice(0, 4)} — ${draftHasta.slice(0, 4)}`
    : draftDesde === draftHasta
    ? formatearCorto(draftDesde, true)
    : `${formatearCorto(draftDesde, !draftMismoAnio)} — ${formatearCorto(
        draftHasta,
        !draftMismoAnio
      )}`;

  const handleToggleAnio = (anio: number) => {
    if (!esRangoAnualCompleto(draftDesde, draftHasta)) {
      setDraftDesde(`${anio}-01-01`);
      setDraftHasta(`${anio}-12-31`);
      return;
    }

    const startY = Number(draftDesde.slice(0, 4));
    const endY = Number(draftHasta.slice(0, 4));

    if (anio === startY && anio === endY) {
      return;
    }

    if (anio < startY) {
      setDraftDesde(`${anio}-01-01`);
    } else if (anio > endY) {
      setDraftHasta(`${anio}-12-31`);
    } else {
      // Si ya estaba dentro del rango, seleccionar solo ese año
      setDraftDesde(`${anio}-01-01`);
      setDraftHasta(`${anio}-12-31`);
    }
  };

  const handleConfirmar = () => {
    if (draftDesde && draftHasta) {
      if (draftDesde <= draftHasta) {
        onAplicar(draftDesde, draftHasta);
      } else {
        onAplicar(draftHasta, draftDesde);
      }
    }
    setAbierto(false);
  };

  const aniosSeleccionados = esRangoAnualCompleto(draftDesde, draftHasta)
    ? getAniosEnRango(draftDesde, draftHasta)
    : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#0058A8] bg-white text-[#003B73] text-xs font-semibold hover:bg-blue-50 transition-colors shadow-xs cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5 text-[#0058A8]" />
        <span>{etiquetaBoton}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {abierto &&
        montado &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
            onClick={() => setAbierto(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Seleccionar período de tiempo"
          >
            <div
              className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
                <div>
                  <p className="text-xs font-semibold text-[#0058A8]">
                    Selecciona un período de tiempo
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {tituloDraft}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Cerrar selector de fechas"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                <div className="flex flex-wrap gap-2">
                  {presets.map((p) => {
                    const activo = draftDesde === p.d && draftHasta === p.h;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setDraftDesde(p.d);
                          setDraftHasta(p.h);
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          activo
                            ? "border-[#0058A8] bg-blue-50 text-[#003B73]"
                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Selección anual */}
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      Selección anual
                    </p>
                    <span className="text-[10px] text-slate-400">
                      Toca uno o amplía el rango (ej. 2023 a 2026)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {aniosDisponibles.map((anio) => {
                      const seleccionado = aniosSeleccionados.includes(anio);
                      return (
                        <button
                          key={anio}
                          type="button"
                          onClick={() => handleToggleAnio(anio)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            seleccionado
                              ? "border-[#003B73] bg-[#003B73] text-white"
                              : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {anio}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      Desde
                    </label>
                    <input
                      type="date"
                      value={draftDesde}
                      onChange={(e) => {
                        if (e.target.value) setDraftDesde(e.target.value);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      Hasta
                    </label>
                    <input
                      type="date"
                      value={draftHasta}
                      onChange={(e) => {
                        if (e.target.value) setDraftHasta(e.target.value);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0058A8]"
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setDraftDesde(hoyIso);
                    setDraftHasta(hoyIso);
                  }}
                  className="text-xs font-semibold text-[#0058A8] hover:underline cursor-pointer"
                >
                  Restablecer
                </button>
                <button
                  type="button"
                  onClick={handleConfirmar}
                  className="px-5 py-2 rounded-xl bg-[#003B73] text-white text-xs font-semibold hover:bg-[#002D59] transition-colors cursor-pointer"
                >
                  Listo
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
