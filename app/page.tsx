"use client";

import { useState } from "react";

const reports = [
  { id: "prebo", sector: "Prebo", municipality: "Valencia", lat: 10.214, lon: -68.018, hour: "08:20" },
  { id: "manongo", sector: "Mañongo", municipality: "Naguanagua", lat: 10.252, lon: -68.008, hour: "09:45" },
  { id: "la-esmeralda", sector: "La Esmeralda", municipality: "San Diego", lat: 10.238, lon: -67.968, hour: "11:10" },
] as const;

export default function Home() {
  const [selectedId, setSelectedId] = useState<(typeof reports)[number]["id"]>("prebo");
  const selected = reports.find((report) => report.id === selectedId) ?? reports[0];
  const { lat, lon } = selected;
  const query = new URLSearchParams({
    bbox: [lon - 0.045, lat - 0.032, lon + 0.045, lat + 0.032].join(","),
    layer: "mapnik",
    marker: [lat, lon].join(","),
  });

  return (
    <main>
      <header>
        <p className="brand">Informa VE</p>
        <h1>Cortes de luz en Carabobo</h1>
        <p className="notice">Demostración con reportes ficticios y ubicaciones aproximadas.</p>
      </header>
      <div className="dashboard">
        <section className="reports" aria-labelledby="reports-title">
          <h2 id="reports-title">Reportes del piloto</h2>
          <p>Selecciona un sector para ubicarlo en el mapa. Horas de Venezuela.</p>
          <ul>
            {reports.map((report) => (
              <li key={report.id}>
                <button type="button" aria-pressed={report.id === selectedId} onClick={() => setSelectedId(report.id)}>
                  <span><strong>{report.sector}</strong><small>{report.municipality}</small></span>
                  <time dateTime={report.hour}>{report.hour}</time>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="map" aria-labelledby="map-title">
          <h2 id="map-title" aria-live="polite">{selected.sector}, {selected.municipality}</h2>
          <iframe
            title={`Mapa de ${selected.sector}, ${selected.municipality}`}
            src={`https://www.openstreetmap.org/export/embed.html?${query}`}
          />
          <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`}>
            Abrir en OpenStreetMap
          </a>
        </section>
      </div>
    </main>
  );
}
