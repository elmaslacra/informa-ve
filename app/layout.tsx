import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Informa VE · Servicios públicos en Carabobo",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Informa VE" },
  icons: { apple: "/pwa-icon?size=192" },
  description: "Mapa ciudadano de electricidad, agua y aseo urbano en Carabobo.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
