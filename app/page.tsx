
"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { isInVenezuela } from "../lib/venezuelaBoundary";
import { fetchReports } from "../lib/supabase";

import ReportForm from "../components/ReportForm";
import ReportCard from "../components/ReportCard";
import ServiceFilters from "../components/ServiceFilters";
import ZoneSearch, { type Zone } from "../components/ZoneSearch";
import VenezuelaClock from "../components/VenezuelaClock";

import { serviceDetails, type Report, type Service } from "../types/report";

const Map = dynamic(
  () => import("../components/VectorMap"),
  {
    ssr: false,
    loading: () => <p className="map-loading">Cargando mapa…</p>,
  }
);


type Panel = "reports" | "new" | "detail" | "submitted";
type ReportMode = "servicio" | "denuncia";
type Location = { lat: number; lon: number };

export default function Home() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [reportMode, setReportMode] = useState<ReportMode>("servicio");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [filter, setFilter] = useState<Service | "todos">("todos");
  const [mapCenter, setMapCenter] = useState<Location>({ lat: 10.4806, lon: -66.9036 });
  const [zone, setZone] = useState<Zone | null>(null);
  const [locationError, setLocationError] = useState(false);
  const [location, setLocation] = useState<Location | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchReports(controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setReports(rows); })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function selectLocation(point: Location) {
    const valid = isInVenezuela(point.lat, point.lon);
    setLocationError(!valid);
    if (valid) setLocation(point);
  }

  function updateReport(report: Report) {
    setReports((items) => items.map((item) => item.id === report.id ? report : item));
  }

  function showReport(report: Report) {
    setSelectedId(report.id);
    setPanel("detail");
  }

  function addReport(report: Report) {
    setLocation(null);
    if (report.pendingReview) {
      setPanel("submitted");
      return;
    }
    setReports((items) => [report, ...items.filter((item) => item.id !== report.id)]);
    setHistory(false);
    setFilter("todos");
    showReport(report);
  }

  const filteredReports = reports.filter((report) =>
    (filter === "todos" || report.service === filter) &&
    (history ? report.status === "resuelto" : report.status !== "resuelto")
  );
  const selected = reports.find((report) => report.id === selectedId);
  const choosingLocation = panel === "new" && !location;

  return (
    <main className="map-shell">
      <div className="map-stage">
        <Map
          reports={filteredReports}
          zone={zone}
          onCenterChange={setMapCenter}
          location={panel === "new" ? location : null}
          onLocationSelect={panel === "new" ? selectLocation : undefined}
          onReportSelect={showReport}
        />
      </div>

      <header className="map-header">
        <h1>Informa VE</h1>
      </header>
      <VenezuelaClock />
      <ZoneSearch reports={reports} center={mapCenter} onSelect={setZone} />

      <nav className="map-actions" aria-label="Acciones del mapa">
        <button type="button" aria-expanded={panel === "reports"} onClick={() => setPanel(panel === "reports" ? null : "reports")}>
          Incidencias
        </button>
        <button type="button" className="map-primary" onClick={() => { setLocation(null); setLocationError(false); setReportMode("servicio"); setPanel("new"); }}>
          + Reportar
        </button>
      </nav>

      {panel && (
        <aside className={choosingLocation ? "map-instruction" : "map-sheet"}>
          <div className="map-sheet-heading">
            <h2>{choosingLocation ? "Marca la zona afectada" : panel === "new" ? (reportMode === "denuncia" ? "Otra incidencia" : "Nuevo reporte") : panel === "detail" ? "Detalle de incidencia" : panel === "submitted" ? "Denuncia recibida" : "Incidencias"}</h2>
            <button type="button" aria-label="Cerrar panel" onClick={() => setPanel(null)}>×</button>
          </div>
          {choosingLocation && <p>Toca el lugar afectado en el mapa.</p>}
          {panel === "new" && (
            <button type="button" className="report-mode" onClick={() => setReportMode(reportMode === "servicio" ? "denuncia" : "servicio")}>
              {reportMode === "servicio" ? "Reportar otra incidencia" : "Reportar un servicio"}
            </button>
          )}
          {panel === "submitted" && <p role="status">Tu denuncia quedó pendiente de revisión.</p>}
          {panel === "new" && locationError && <p role="alert">Selecciona un punto dentro de Venezuela.</p>}
          {panel === "new" && location && (
            <ReportForm key={reportMode} mode={reportMode} location={location} onSubmit={addReport} />
          )}
          {panel === "reports" && (
            <>
              <div className="filters" aria-label="Estado de las incidencias">
                <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>Abiertas</button>
                <button type="button" aria-pressed={history} onClick={() => setHistory(true)}>Historial</button>
              </div>
              <ServiceFilters filter={filter} onChange={setFilter} />
              {loading && <p role="status">Cargando incidencias…</p>}
              {error && <p role="alert">No se pudieron cargar las incidencias. Recarga la página.</p>}
              {!loading && !error && !filteredReports.length && <p>No hay incidencias en esta vista.</p>}
              {filteredReports.map((report) => (
                <button className="report-list-item" type="button" onClick={() => showReport(report)} key={report.id}>
                  <strong>{report.title ?? report.sector}</strong>
                  <span>{report.municipality}, {report.state} · {serviceDetails[report.service].label}</span>
                </button>
              ))}
            </>
          )}
          {panel === "detail" && selected && (
            <>
              <button type="button" onClick={() => setPanel("reports")}>Volver a incidencias</button>
              <ReportCard key={selected.id} report={selected} onUpdate={updateReport} />
            </>
          )}
        </aside>
      )}
    </main>
  );
}
