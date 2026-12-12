
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { Report, Service } from "../types/report";

type Props = {
  onSubmit: (report: Report) => void;
  location: { lat: number; lon: number } | null;
};

export default function ReportForm({
  onSubmit,
  location,
}: Props) {
  const [service, setService] = useState<Service>("luz");
  const [sector, setSector] = useState("");
  const [municipality, setMunicipality] = useState("Valencia");
  const [description, setDescription] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!location || !sector.trim()) return;

    const newReport: Report = {
      id: crypto.randomUUID(),
      sector: sector.trim(),
      municipality,
      service,
      description: description.trim(),
      lat: location.lat,
      lon: location.lon,
      hour: new Date().toLocaleTimeString("es-VE", {
        timeZone: "America/Caracas",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    };

    onSubmit(newReport);

    setSector("");
    setDescription("");
  }

  return (
    <form className="report-form" onSubmit={handleSubmit}>
      <h2>Reportar incidencia</h2>

      <label htmlFor="service">Servicio afectado</label>
      <select
        id="service"
        value={service}
        onChange={(e) => setService(e.target.value as Service)}
      >
        <option value="luz">Electricidad</option>
        <option value="agua">Agua</option>
        <option value="aseo">Aseo urbano</option>
      </select>

      <label htmlFor="municipality">Municipio</label>
      <select
        id="municipality"
        value={municipality}
        onChange={(e) => setMunicipality(e.target.value)}
      >
        <option>Valencia</option>
        <option>Naguanagua</option>
        <option>San Diego</option>
        <option>Guacara</option>
        <option>Los Guayos</option>
        <option>Libertador</option>
      </select>

      <label htmlFor="sector">Sector</label>
      <input
        id="sector"
        value={sector}
        onChange={(e) => setSector(e.target.value)}
        placeholder="Ej. La Isabelica"
        maxLength={100}
        required
      />

      <label htmlFor="description">Descripción</label>
      <textarea
        id="description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="¿Qué está sucediendo?"
        maxLength={500}
      />

      <p>
        {location
          ? "Ubicación seleccionada"
          : "Selecciona la zona afectada en el mapa"}
      </p>

      <button type="submit" disabled={!location || !sector.trim()}>
        Añadir reporte de prueba
      </button>
    </form>
  );
}
