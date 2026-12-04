"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";

interface EliminarClienteButtonProps {
  clienteId: number;
  clienteNombre: string;
  redirectAfter?: boolean;
}

export function EliminarClienteButton({
  clienteId,
  clienteNombre,
  redirectAfter = true,
}: EliminarClienteButtonProps) {
  const router = useRouter();
  const { toast, confirm } = useUI();
  const [eliminando, setEliminando] = useState(false);

  const handleEliminar = async () => {
    const confirmado = await confirm({
      title: `Eliminar a ${clienteNombre}?`,
      message:
        "Esta accion eliminara permanentemente al cliente junto con todos sus creditos y cobros historicos. No se puede deshacer.",
      confirmText: "Si, eliminar cliente",
      cancelText: "Conservar cliente",
      variant: "danger",
    });

    if (!confirmado) return;

    setEliminando(true);
    try {
      const res = await fetch(`/api/clientes/${clienteId}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo eliminar",
          data.error || "Ocurrio un error al intentar borrar el registro."
        );
        setEliminando(false);
        return;
      }

      toast.success(
        "Cliente eliminado",
        `${clienteNombre} fue eliminado de la base de datos.`
      );

      if (redirectAfter) {
        router.push("/clientes");
      }
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
      setEliminando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleEliminar}
      disabled={eliminando}
      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-50 transition-colors"
    >
      <Trash2 className="w-3.5 h-3.5" />
      {eliminando ? "Eliminando..." : "Eliminar"}
    </button>
  );
}