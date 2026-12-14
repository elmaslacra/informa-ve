
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { participate } from "../lib/supabase";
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

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!location || !sector.trim() || pending) return;

    const id = requestId ?? crypto.randomUUID();
    setRequestId(id);
    setPending(true);
    setError("");
    try {
      const report = await participate({
        action: "report", id, sector, municipality, service, description, ...location,
      });
      setRequestId(null);
      setSector("");
      setDescription("");
      onSubmit(report);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "No se pudo publicar.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="report-form" onSubmit={handleSubmit} onChange={() => setRequestId(null)}>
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
        <option>Bejuma</option>
        <option>Carlos Arvelo</option>
        <option>Diego Ibarra</option>
        <option>Juan José Mora</option>
        <option>Miranda</option>
        <option>Montalbán</option>
        <option>Puerto Cabello</option>
        <option>San Joaquín</option>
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

      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={pending || !location || !sector.trim()}>
        {pending ? "Publicando…" : "Publicar incidencia"}
      </button>
    </form>
  );
}
