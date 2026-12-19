import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Informa VE",
    short_name: "Informa VE",
    description: "Reportes ciudadanos de servicios públicos en Venezuela.",
    lang: "es-VE",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#edf3f2",
    theme_color: "#174e50",
    icons: [192, 512].map((size) => ({
      src: `/pwa-icon?size=${size}`,
      sizes: `${size}x${size}`,
      type: "image/png",
      purpose: "any",
    })),
  };
}
