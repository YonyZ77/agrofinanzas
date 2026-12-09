import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FinanPy - Cobranza Digital",
    short_name: "FinanPy",
    description: "Sistema de gestion de clientes, creditos y cobranzas",
    start_url: "/",
    display: "standalone",
    background_color: "#061B49",
    theme_color: "#061B49",
    icons: [
      {
        src: "/logo-finanpy.png?v=3",
        sizes: "500x500",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo-finanpy.png?v=3",
        sizes: "500x500",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}