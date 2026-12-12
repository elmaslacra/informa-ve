"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Report, Service } from "../types/report";

const Map = dynamic(
  () => import("../components/Map"),
  {
    ssr: false,
    loading: () => <p>Cargando mapa...</p>,
  }
);

const reports: Report[] = [
  {
    id: "1",
    sector: "Prebo",
    municipality: "Valencia",
    lat: 10.214,
    lon: -68.018,
    service: "luz",
    hour: "08:20",
  },
  {
    id: "2",
    sector: "Mañongo",
    municipality: "Naguanagua",
    lat: 10.252,
    lon: -68.008,
    service: "agua",
    hour: "09:45",
  },
  {
    id: "3",
    sector: "La Esmeralda",
    municipality: "San Diego",
    lat: 10.238,
    lon: -67.968,
    service: "aseo",
    hour: "11:10",
  },
];

export default function Home() {
  const [filter, setFilter] =
    useState<Service | "todos">("todos");

  const filteredReports =
    filter === "todos"
      ? reports
      : reports.filter(
          (report) => report.service === filter
        );

  return (
    <main>
      <header>
        <h1>Informa VE</h1>
        <p>Información ciudadana de Carabobo</p>
        <small>Prototipo con reportes ficticios</small>
      </header>

      <nav className="filters">
        <button onClick={() => setFilter("todos")}>
          Todos
        </button>

        <button onClick={() => setFilter("luz")}>
          Electricidad
        </button>

        <button onClick={() => setFilter("agua")}>
          Agua
        </button>

        <button onClick={() => setFilter("aseo")}>
          Aseo
        </button>
      </nav>

      <Map reports={filteredReports} />

      <section>
        <h2>Incidencias</h2>

        {filteredReports.map((report) => (
          <article key={report.id}>
            <h3>{report.sector}</h3>
            <p>{report.municipality}</p>
            <p>Servicio: {report.service}</p>
            <p>Hora: {report.hour}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
