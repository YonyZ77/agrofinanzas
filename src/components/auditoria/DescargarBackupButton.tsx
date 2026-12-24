"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

export function DescargarBackupButton() {
  const { toast } = useUI();
  const [descargando, setDescargando] = useState(false);

  const handleDescargar = async () => {
    setDescargando(true);
    try {
      const res = await fetch(`/api/auditoria/backup?t=${Date.now()}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        toast.error(
          `Error ${res.status} al generar backup`,
          errData?.error || "El servidor no devolvio el archivo ZIP."
        );
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/zip")) {
        toast.error(
          "Respuesta inesperada",
          "El endpoint no devolvio un ZIP. Verifica que guardaste route.ts en src/app/api/auditoria/backup/route.ts."
        );
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const fecha = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `agrofinanzas_backup_${fecha}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success("Backup descargado", "Archivo ZIP con datos y fotos guardado.");
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setDescargando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDescargar}
      disabled={descargando}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#5FD136] hover:bg-[#52ba2d] text-[#061B49] rounded-xl transition-colors shadow-sm disabled:opacity-60"
    >
      {descargando ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Download className="w-3.5 h-3.5" />
      )}
      <span>{descargando ? "Generando ZIP..." : "Descargar Backup (.zip)"}</span>
    </button>
  );
}