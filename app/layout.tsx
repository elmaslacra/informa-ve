import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Informa VE · Cortes de luz en Carabobo",
  description: "Demostración del mapa de reportes de electricidad de Informa VE.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
