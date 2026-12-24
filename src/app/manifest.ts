import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agrofinanzas - Gestión y Cobranzas",
    short_name: "Agrofinanzas",
    description: "Sistema de gestion de clientes, creditos y cobranzas",
    start_url: "/",
    display: "standalone",
    background_color: "#003B73",
    theme_color: "#003B73",
    icons: [
      {
        src: "/agrofinanzasicon.jpeg?v=1",
        sizes: "500x500",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/agrofinanzasicon.jpeg?v=1",
        sizes: "500x500",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
  };
}