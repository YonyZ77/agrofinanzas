"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type TemaApp = "light" | "dark";

interface ThemeContextValue {
  tema: TemaApp;
  setTema: (tema: TemaApp) => void;
  toggleTema: () => void;
}

const STORAGE_KEY = "agrofinanzas_tema";
const listeners = new Set<() => void>();

function emitirCambioTema() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeTema(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getTemaSnapshot(): TemaApp {
  try {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (guardado === "dark" || guardado === "light") return guardado;
  } catch {
    // Ignorar si localStorage no está disponible
  }
  return "light";
}

function getTemaServerSnapshot(): TemaApp {
  return "light";
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const tema = useSyncExternalStore(
    subscribeTema,
    getTemaSnapshot,
    getTemaServerSnapshot
  );

  const setTema = (nuevo: TemaApp) => {
    document.documentElement.setAttribute("data-theme", nuevo);
    try {
      localStorage.setItem(STORAGE_KEY, nuevo);
    } catch {
      // Ignorar
    }
    emitirCambioTema();
  };

  const toggleTema = () => setTema(tema === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider value={{ tema, setTema, toggleTema }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme debe usarse dentro de ThemeProvider");
  }
  return ctx;
}
