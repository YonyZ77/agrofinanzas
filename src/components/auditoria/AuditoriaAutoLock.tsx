"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

function bloquearAuditoriaKeepalive() {
  fetch("/api/auditoria/acceso", {
    method: "DELETE",
    keepalive: true,
  }).catch(() => {});
}

export function AuditoriaAutoLock() {
  const router = useRouter();

  useEffect(() => {
    const handlePageHide = () => bloquearAuditoriaKeepalive();
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      // Al salir de /auditoria (desmontar la pagina), se borra la cookie inmediatamente
      bloquearAuditoriaKeepalive();
    };
  }, []);

  const handleBloquearAhora = async () => {
    await fetch("/api/auditoria/acceso", { method: "DELETE" });
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleBloquearAhora}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-300/30 rounded-xl transition-colors"
    >
      <Lock className="w-3.5 h-3.5" />
      <span>Bloquear ahora</span>
    </button>
  );
}