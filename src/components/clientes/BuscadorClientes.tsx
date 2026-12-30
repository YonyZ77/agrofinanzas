"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, X } from "lucide-react";

interface BuscadorClientesProps {
  queryInicial: string;
  estadoFiltro: string;
}

export function BuscadorClientes({
  queryInicial,
  estadoFiltro,
}: BuscadorClientesProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [valor, setValor] = useState(queryInicial);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimoEnviadoRef = useRef(queryInicial.trim());
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Sincronizar solo cuando la URL cambia externamente (ej. clic en "Limpiar")
  // y nunca pisar lo que el usuario está escribiendo activamente
  useEffect(() => {
    const limpio = queryInicial.trim();
    if (limpio === ultimoEnviadoRef.current) return;

    ultimoEnviadoRef.current = limpio;
    if (document.activeElement !== inputRef.current) {
      setValor(queryInicial);
    }
  }, [queryInicial]);

  const navegar = (texto: string, replace = false) => {
    const limpio = texto.trim();
    ultimoEnviadoRef.current = limpio;

    const sp = new URLSearchParams();
    if (limpio) sp.set("q", limpio);
    if (estadoFiltro) sp.set("estado", estadoFiltro);

    const url = `/clientes?${sp.toString()}`;
    startTransition(() => {
      if (replace) {
        router.replace(url, { scroll: false });
      } else {
        router.push(url, { scroll: false });
      }
    });
  };

  // Debounce automático: espera 450 ms tras dejar de escribir
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const limpio = valor.trim();
    if (limpio === ultimoEnviadoRef.current) return;
    if (limpio.length === 1) return;

    timerRef.current = setTimeout(() => {
      navegar(limpio, true);
    }, 450);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [valor, estadoFiltro]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (timerRef.current) clearTimeout(timerRef.current);
    navegar(valor, false);
  };

  const handleLimpiar = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setValor("");
    navegar("", true);
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
    >
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="Buscar por nombre, CI, telefono o barrio..."
          className="w-full pl-9 pr-9 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#09359A]"
        />
        {valor && (
          <button
            type="button"
            onClick={handleLimpiar}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-sm font-semibold bg-[#061B49] text-white rounded-xl hover:bg-[#09359A] transition-colors shrink-0 disabled:opacity-75"
      >
        {isPending ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Buscando...</span>
          </>
        ) : (
          <>
            <Search className="w-4 h-4" />
            <span>Buscar</span>
          </>
        )}
      </button>
    </form>
  );
}