
"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import ReportForm from "../components/ReportForm";
import ReportCard from "../components/ReportCard";
import ServiceFilters from "../components/ServiceFilters";

import type { Report, Service } from "../types/report";

const Map = dynamic(
  () => import("../components/Map"),
  {
    ssr: false,
    loading: () => <p>Cargando mapa...</p>,
  }
);

const initialReports: Report[] = [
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
  const [reports, setReports] =
    useState<Report[]>(initialReports);

  const [filter, setFilter] =
    useState<Service | "todos">("todos");

  const [location, setLocation] =
    useState<{ lat: number; lon: number } | null>(null);

  function addReport(report: Report) {
    setReports((previous) => [report, ...previous]);
    setLocation(null);
    setFilter("todos");
  }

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
        <small>
          Prototipo: datos ficticios y reportes temporales.
        </small>
      </header>

      <ServiceFilters
        filter={filter}
        onChange={setFilter}
      />

      <Map
        reports={filteredReports}
        location={location}
        onLocationSelect={setLocation}
      />

      <ReportForm
        onSubmit={addReport}
        location={location}
      />

      <section>
        <h2>Incidencias ({filteredReports.length})</h2>

        {filteredReports.map((report) => (
          <ReportCard key={report.id} report={report} />
        ))}
      </section>
    </main>
  );
}
