
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { municipalities, states } from "../lib/venezuelaPlaces";
import { participate } from "../lib/supabase";
import { serviceDetails, utilityServices, type Report, type Service } from "../types/report";

type Props = {
  onSubmit: (report: Report) => void;
  location: { lat: number; lon: number } | null;
  mode: "servicio" | "denuncia";
};

export default function ReportForm({
  onSubmit,
  location,
  mode,
}: Props) {
  const isComplaint = mode === "denuncia";
  const [service, setService] = useState<Service>("luz");
  const [title, setTitle] = useState("");
  const [sector, setSector] = useState("");
  const [state, setState] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [description, setDescription] = useState("");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!location || !state || !municipality || !sector.trim() || (isComplaint && !title.trim()) || pending) return;

    const id = requestId ?? crypto.randomUUID();
    setRequestId(id);
    setPending(true);
    setError("");
    try {
      const report = await participate({
        action: "report", id, sector, state, municipality, description, ...location,
        service: isComplaint ? "otra" : service,
        ...(isComplaint ? { title } : {}),
      });
      setRequestId(null);
      setSector("");
      setTitle("");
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
      {isComplaint ? (
        <>
          <label htmlFor="complaint-title">Denuncia</label>
          <input id="complaint-title" value={title} onChange={(event) => setTitle(event.target.value)}
            placeholder="Título de la denuncia" maxLength={100} required />
        </>
      ) : (
        <>
          <label htmlFor="service">Servicio afectado</label>
          <select id="service" value={service} onChange={(event) => setService(event.target.value as Service)}>
            {utilityServices.map((key) => <option value={key} key={key}>{serviceDetails[key].label}</option>)}
          </select>
        </>
      )}

      <label htmlFor="state">Estado o Distrito Capital</label>
      <select id="state" required value={state} onChange={(event) => {
        setState(event.target.value);
        setMunicipality("");
      }}>
        <option value="">Selecciona el estado</option>
        {states.map(([name]) => <option key={name}>{name}</option>)}
      </select>

      <label htmlFor="municipality">Municipio</label>
      <select
        id="municipality"
        required
        disabled={!state}
        value={municipality}
        onChange={(e) => setMunicipality(e.target.value)}
      >
        <option value="">Selecciona el municipio</option>
        {municipalities.filter(([, parent]) => parent === state).map(([name]) =>
          <option key={name}>{name}</option>
        )}
      </select>

      <label htmlFor="sector">Sector</label>
      <input
        id="sector"
        value={sector}
        onChange={(e) => setSector(e.target.value)}
        placeholder="Nombre del sector"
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

      {isComplaint && <p>Tu denuncia se revisará antes de aparecer en el mapa.</p>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={pending || !location || !state || !municipality || !sector.trim() || (isComplaint && !title.trim())}>
        {pending ? "Enviando…" : isComplaint ? "Enviar denuncia" : "Publicar incidencia"}
      </button>
    </form>
  );
}
