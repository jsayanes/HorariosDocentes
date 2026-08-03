import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Planificador Docente",
    short_name: "Horarios",
    description: "Horario docente semanal, disponible desde cualquier dispositivo.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f9fc",
    theme_color: "#315be8",
    lang: "es-UY",
    icons: [
      { src: "/app-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/app-icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
