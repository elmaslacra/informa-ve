
"use client";

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
} from "react-leaflet";

import type { Report, Service } from "../types/report";

import "leaflet/dist/leaflet.css";

type MapProps = {
  reports: Report[];
};

const colors: Record<Service, string> = {
  luz: "#EAB308",
  agua: "#2563EB",
  aseo: "#16A34A",
};

export default function Map({ reports }: MapProps) {
  return (
    <MapContainer
      center={[10.235, -68.005]}
      zoom={12}
      scrollWheelZoom={true}
      style={{ height: "500px", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {reports.map((report) => (
        <CircleMarker
          key={report.id}
          center={[report.lat, report.lon]}
          radius={10}
          pathOptions={{
            color: colors[report.service],
            fillColor: colors[report.service],
            fillOpacity: 0.85,
          }}
        >
          <Popup>
            <strong>{report.sector}</strong>
            <p>{report.municipality}</p>
            <p>Servicio: {report.service}</p>
            <p>Hora: {report.hour}</p>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
