
"use client";

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMapEvents,
} from "react-leaflet";

import type { Report, Service } from "../types/report";
import "leaflet/dist/leaflet.css";

type Location = {
  lat: number;
  lon: number;
};

type MapProps = {
  reports: Report[];
  location: Location | null;
  onLocationSelect: (location: Location) => void;
};

const colors: Record<Service, string> = {
  luz: "#EAB308",
  agua: "#2563EB",
  aseo: "#16A34A",
};

function LocationSelector({
  onSelect,
}: {
  onSelect: (location: Location) => void;
}) {
  useMapEvents({
    click(event) {
      onSelect({
        lat: Number(event.latlng.lat.toFixed(3)),
        lon: Number(event.latlng.lng.toFixed(3)),
      });
    },
  });

  return null;
}

export default function Map({
  reports,
  location,
  onLocationSelect,
}: MapProps) {
  return (
    <MapContainer
      center={[10.235, -68.005]}
      zoom={12}
      style={{ height: "500px", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <LocationSelector onSelect={onLocationSelect} />

      {location && (
        <CircleMarker
          center={[location.lat, location.lon]}
          radius={12}
          pathOptions={{
            color: "#111827",
            fillColor: "#FFFFFF",
            fillOpacity: 0.9,
          }}
        >
          <Popup>Ubicación del nuevo reporte</Popup>
        </CircleMarker>
      )}

      {reports.map((report) => (
        <CircleMarker
          key={report.id}
          center={[report.lat, report.lon]}
          radius={10}
          pathOptions={{
            color: colors[report.service],
            fillColor: colors[report.service],
            fillOpacity: report.status === "resuelto" ? 0.25 : 0.85,
          }}
        >
          <Popup>
            <strong>{report.sector}</strong>
            <p>{report.municipality}</p>
            <p>Servicio: {report.service}</p>
            <p>Apertura: {report.hour}</p>
            <p>{report.status === "resuelto" ? "Resuelta" : "Abierta"}</p>
            <p>{report.description}</p>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

