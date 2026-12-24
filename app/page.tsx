
"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchReports } from "../lib/supabase";
import { discardDraft, readDraft, saveSnapshot, type Draft } from "../lib/continuity";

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
type Location = { lat: number; lon: number };

export default function Home() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Service | "todos">("todos");
  const [mapCenter, setMapCenter] = useState<Location>({ lat: 10.4806, lon: -66.9036 });
  const [zone, setZone] = useState<Zone | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [storedDraft, setStoredDraft] = useState<Draft | null>(null);
  const [resumedDraft, setResumedDraft] = useState<Draft>();
  const [lastQuery, setLastQuery] = useState<{ reports: Report[]; observedAt: string }>();
  const [snapshotNotice, setSnapshotNotice] = useState("");
  const [offlinePageReady, setOfflinePageReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/informa-sw.js", { updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then(() => { if (!controller.signal.aborted) setOfflinePageReady(true); })
        .catch(() => undefined);
    }
    const point = new URLSearchParams(window.location.search).get("punto");
    if (point && /^-?\d{1,2}(?:\.\d{1,6})?,-?\d{1,3}(?:\.\d{1,6})?$/.test(point)) {
      const [lat, lon] = point.split(",").map(Number);
      if (lat >= 0 && lat <= 16 && lon >= -74 && lon <= -58) {
        setZone({ name: "Punto de incidencia", municipality: "", state: "Venezuela", lat, lon, zoom: 15 });
      }
    }
    fetchReports(controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        setReports(rows);
        setLastQuery({ reports: rows, observedAt: new Date().toISOString() });
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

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
    setFilter("todos");
    showReport(report);
  }

  function startReport() {
    setLocation(null);
    setResumedDraft(undefined);
    setStoredDraft(readDraft());
    setPanel("new");
  }

  function resumeReport(draft: Draft) {
    setResumedDraft(draft);
    setLocation(draft.location);
    setZone({ ...draft.location, name: "Punto del borrador", state: "Venezuela", municipality: "", zoom: 14 });
  }

  const activeReports = reports.filter((report) => report.status !== "resuelto");
  const filteredReports = activeReports.filter((report) => filter === "todos" || report.service === filter);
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
          onLocationSelect={panel === "new" ? setLocation : undefined}
          onReportSelect={showReport}
        />
      </div>

      <header className="map-header">
        <h1>Informa VE</h1>
        <p><Link href="/por-que-existimos" prefetch={false}>Por qué existimos</Link></p>
      </header>
      <VenezuelaClock />
      <ZoneSearch reports={activeReports} center={mapCenter} onSelect={setZone} />

      <nav className="map-actions" aria-label="Acciones del mapa">
        <button type="button" aria-expanded={panel === "reports"} onClick={() => setPanel(panel === "reports" ? null : "reports")}>
          Incidencias
        </button>
        <button type="button" className="map-primary" onClick={startReport}>
          + Reportar
        </button>
      </nav>
      <Link className="map-history" href="/historial" prefetch={false}>Historial</Link>

      {panel && (
        <aside className={choosingLocation ? "map-instruction" : "map-sheet"}>
          <div className="map-sheet-heading">
            <h2>{choosingLocation ? "Marca la zona afectada" : panel === "new" ? "Nuevo reporte" : panel === "detail" ? "Detalle de incidencia" : panel === "submitted" ? "Reporte recibido" : "Incidencias"}</h2>
            <button type="button" aria-label="Cerrar panel" onClick={() => setPanel(null)}>×</button>
          </div>
          {choosingLocation && <p>Toca el lugar afectado en el mapa.</p>}
          {choosingLocation && storedDraft && (
            <div className="continuity-actions">
              <button type="button" onClick={() => resumeReport(storedDraft)}>Continuar borrador</button>
              <button type="button" onClick={() => { discardDraft(storedDraft); setStoredDraft(readDraft()); }}>Borrar borrador</button>
            </div>
          )}
          {panel === "submitted" && <p role="status">Tu reporte quedó pendiente de revisión.</p>}
          {panel === "new" && location && (
            <ReportForm location={location} initialDraft={resumedDraft} onSubmit={addReport} />
          )}
          {panel === "reports" && (
            <>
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
              <div className="continuity-actions">
                <button type="button" disabled={!lastQuery} onClick={() => {
                  if (lastQuery) {
                    const availability = offlinePageReady ? "" : " La apertura sin conexión todavía no está disponible.";
                    setSnapshotNotice(saveSnapshot(lastQuery.reports, lastQuery.observedAt)
                      ? "Lista guardada durante 24 horas desde la consulta." + availability
                      : "No se pudo guardar la consulta. Recarga el mapa y vuelve a intentar.");
                  }
                }}>Guardar lista sin conexión</button>
                <a href="/informa-offline.html">Ver consulta guardada</a>
              </div>
              {snapshotNotice && <p role="status">{snapshotNotice}</p>}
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
