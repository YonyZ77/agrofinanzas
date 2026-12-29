"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type TemaApp = "light" | "dark";

interface ThemeContextValue {
  tema: TemaApp;
  setTema: (tema: TemaApp) => void;
  toggleTema: () => void;
}

const STORAGE_KEY = "agrofinanzas_tema";

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [tema, setTemaState] = useState<TemaApp>("light");

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);
      if (guardado === "dark" || guardado === "light") {
        setTemaState(guardado);
        document.documentElement.setAttribute("data-theme", guardado);
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, []);

  const setTema = (nuevo: TemaApp) => {
    setTemaState(nuevo);
    document.documentElement.setAttribute("data-theme", nuevo);
    try {
      localStorage.setItem(STORAGE_KEY, nuevo);
    } catch {
      // Ignorar
    }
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