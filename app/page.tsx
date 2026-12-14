
"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { fetchReports } from "../lib/supabase";

import ReportForm from "../components/ReportForm";
import ReportCard from "../components/ReportCard";
import ServiceFilters from "../components/ServiceFilters";
import VenezuelaClock from "../components/VenezuelaClock";

import type { Report, Service } from "../types/report";

const Map = dynamic(
  () => import("../components/Map"),
  {
    ssr: false,
    loading: () => <p>Cargando mapa...</p>,
  }
);


export default function Home() {
  const [reports, setReports] =
    useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetchReports(controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setReports(rows); })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const [filter, setFilter] =
    useState<Service | "todos">("todos");

  const [location, setLocation] =
    useState<{ lat: number; lon: number } | null>(null);


  function updateReport(report: Report) {
    setReports((items) => items.map((item) => item.id === report.id ? report : item));
  }

  function addReport(report: Report) {
    setReports((items) => [report, ...items.filter((item) => item.id !== report.id)]);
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
          Beta interna · Reportes ciudadanos y confirmaciones comunitarias.
        </small>
      </header>

      <ServiceFilters
        filter={filter}
        onChange={setFilter}
      />

      <div className="map-panel">
        <Map
          reports={filteredReports}
          location={location}
          onLocationSelect={setLocation}
        />
        <VenezuelaClock />
      </div>

      <ReportForm location={location} onSubmit={addReport} />
      {loading && <p role="status">Cargando incidencias...</p>}
      {error && <p role="alert">No se pudieron cargar las incidencias. Recarga la página.</p>}
      {!loading && !error && reports.length === 0 && <p>No hay incidencias registradas.</p>}

      <section>
        <h2>Incidencias ({filteredReports.length})</h2>

        {filteredReports.map((report) => (
          <ReportCard key={report.id} report={report} onUpdate={updateReport} />
        ))}
      </section>
    </main>
  );
}
