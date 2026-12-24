"use client";

import { useState } from "react";
import { Camera, Trash2, Loader2, Image as ImageIcon } from "lucide-react";

interface Props {
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
  casaFotoUrl: string | null;
  onChangeFrente: (url: string | null) => void;
  onChangeDorso: (url: string | null) => void;
  onChangeCasa: (url: string | null) => void;
  onError?: (msg: string) => void;
}

interface GaranteProps {
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
  onChangeFrente: (url: string | null) => void;
  onChangeDorso: (url: string | null) => void;
  onError?: (msg: string) => void;
}

async function comprimirImagen(
  file: File,
  maxAncho = 1280,
  calidad = 0.78
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const escala = img.width > maxAncho ? maxAncho / img.width : 1;
      const ancho = Math.round(img.width * escala);
      const alto = Math.round(img.height * escala);

      const canvas = document.createElement("canvas");
      canvas.width = ancho;
      canvas.height = alto;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, ancho, alto);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
              type: "image/jpeg",
            })
          );
        },
        "image/jpeg",
        calidad
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function SlotFoto({
  titulo,
  tipo,
  url,
  onChange,
  onError,
}: {
  titulo: string;
  tipo: string;
  url: string | null;
  onChange: (url: string | null) => void;
  onError?: (msg: string) => void;
}) {
  const [subiendo, setSubiendo] = useState(false);

  const handleSeleccionar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSubiendo(true);
    try {
      const comprimido = await comprimirImagen(file);
      const formData = new FormData();
      formData.append("file", comprimido);
      formData.append("tipo", tipo);

      const res = await fetch("/api/upload/cliente", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        onError?.(data.error || "No se pudo subir la imagen.");
        return;
      }

      onChange(data.url);
    } catch {
      onError?.("Error de conexion al subir la imagen.");
    } finally {
      setSubiendo(false);
      e.target.value = "";
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/70 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-700 uppercase">
          {titulo}
        </span>
        {url && !subiendo && (
          <button
            type="button"
            onClick={() => onChange(null)}
            title="Quitar imagen"
            className="text-red-500 hover:text-red-700 p-0.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {subiendo ? (
        <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center gap-1 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#0058A8]" />
          <span className="text-[11px]">Subiendo...</span>
        </div>
      ) : url ? (
        <label className="relative group h-24 rounded-lg overflow-hidden border border-slate-300 bg-white cursor-pointer block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={titulo}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-semibold gap-1">
            <Camera className="w-3.5 h-3.5" />
            Cambiar
          </div>
          <input
            type="file"
            accept="image/*"
            onChange={handleSeleccionar}
            className="hidden"
          />
        </label>
      ) : (
        <label className="h-24 rounded-lg border border-dashed border-slate-300 bg-white hover:border-[#0058A8] hover:bg-blue-50/30 transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 text-slate-500">
          <ImageIcon className="w-5 h-5 text-[#0058A8]" />
          <span className="text-[11px] font-medium text-center px-1">
            Subir foto
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handleSeleccionar}
            className="hidden"
          />
        </label>
      )}
    </div>
  );
}

export function DocumentosClienteUploader({
  ciFrenteUrl,
  ciDorsoUrl,
  casaFotoUrl,
  onChangeFrente,
  onChangeDorso,
  onChangeCasa,
  onError,
}: Props) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-700 uppercase">
        Documentos y Respaldo Visual (Opcional)
      </label>
      <div className="grid grid-cols-3 gap-2">
        <SlotFoto
          titulo="CI Frente"
          tipo="ci_frente"
          url={ciFrenteUrl}
          onChange={onChangeFrente}
          onError={onError}
        />
        <SlotFoto
          titulo="CI Dorso"
          tipo="ci_dorso"
          url={ciDorsoUrl}
          onChange={onChangeDorso}
          onError={onError}
        />
        <SlotFoto
          titulo="Foto Casa"
          tipo="casa"
          url={casaFotoUrl}
          onChange={onChangeCasa}
          onError={onError}
        />
      </div>
    </div>
  );
}

export function DocumentosGaranteUploader({
  ciFrenteUrl,
  ciDorsoUrl,
  onChangeFrente,
  onChangeDorso,
  onError,
}: GaranteProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <SlotFoto
        titulo="CI Frente"
        tipo="garante_ci_frente"
        url={ciFrenteUrl}
        onChange={onChangeFrente}
        onError={onError}
      />
      <SlotFoto
        titulo="CI Dorso"
        tipo="garante_ci_dorso"
        url={ciDorsoUrl}
        onChange={onChangeDorso}
        onError={onError}
      />
    </div>
  );
}