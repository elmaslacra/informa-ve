
"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AdministrativeArea } from "../lib/municipalityAt";
import { challenge } from "../lib/turnstile-client";
import { participate } from "../lib/supabase";
import { serviceDetails, services, type Report, type Service } from "../types/report";

type Point = { lat: number; lon: number };
type Lookup = { point: Point } & (
  | { area: AdministrativeArea; error?: never }
  | { area?: never; error: string }
);

type Props = {
  onSubmit: (report: Report) => void;
  location: Point;
};

export default function ReportForm({ onSubmit, location }: Props) {
  const [service, setService] = useState<Service>("luz");
  const isComplaint = service === "otra";
  const [title, setTitle] = useState("");
  const [sector, setSector] = useState("");
  const [description, setDescription] = useState("");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const currentLookup = lookup?.point === location ? lookup : null;

  const turnstile = useRef<HTMLDivElement>(null);
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [request, setRequest] = useState<{ point: Point; id: string } | null>(null);
  const canSubmit = Boolean(currentLookup?.area && sector.trim() && (!isComplaint || title.trim()) && !offline && !pending);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    async function locate() {
      try {
        const response = await fetch("/api/incidencias", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "locate", ...location }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 422) {
          setLookup({ point: location, error: "Selecciona un punto dentro de un municipio de Venezuela." });
          return;
        }
        if (!response.ok) throw new Error();
        const area: AdministrativeArea = await response.json();
        if (!controller.signal.aborted) setLookup({ point: location, area });
      } catch {
        if (!controller.signal.aborted) {
          setLookup({ point: location, error: "No se pudo identificar la zona. Toca el mapa para volver a intentar." });
        }
      }
    }
    void locate();
    return () => controller.abort();
  }, [location, offline]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    const id = request?.point === location ? request.id : crypto.randomUUID();
    setRequest({ point: location, id });
    setPending(true);
    setError("");
    try {
      const formData = new FormData(event.currentTarget);
      const outageTime = formData.get("outage-time");
      const photo = formData.get("photo");
      if (photo instanceof File && photo.size > 2 * 1024 * 1024) throw new Error("La imagen debe pesar 2 MB o menos.");
      const turnstileToken = await challenge(turnstile.current, "report");
      const report = await participate({
        action: "report", id, sector, description, ...location, service, turnstileToken,
        ...(isComplaint ? { title } : {}),
        ...(outageTime ? { outageTime } : {}),
      }, photo instanceof File && photo.size ? photo : undefined);
      setRequest(null);
      if (!("sector" in report)) throw new Error("Este reporte ya fue resuelto. Si el servicio volvió a fallar, publica un reporte nuevo.");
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
    <form className="report-form" onSubmit={handleSubmit} onChange={() => setRequest(null)}>
      <label htmlFor="service">Servicio afectado</label>
      <select id="service" value={service} onChange={(event) => setService(event.target.value as Service)}>
        {services.map((key) => <option value={key} key={key}>{serviceDetails[key].label}</option>)}
      </select>

      {isComplaint && (
        <>
          <label htmlFor="complaint-title">Denuncia</label>
          <input id="complaint-title" value={title} onChange={(event) => setTitle(event.target.value)}
            placeholder="Título de la denuncia" maxLength={100} required />
        </>
      )}

      <label htmlFor="state">Estado o entidad federal</label>
      <input id="state" readOnly value={currentLookup?.area?.state ?? ""} aria-describedby="report-location-help" />
      <label htmlFor="municipality">Municipio</label>
      <input id="municipality" readOnly value={currentLookup?.area?.municipality ?? ""} aria-describedby="report-location-help" />
      <p id="report-location-help" role="status">
        {offline ? "Sin conexión. Vuelve a conectarte para publicar." :
          !currentLookup ? "Identificando estado y municipio…" :
            currentLookup.error ?? "Toca otro punto del mapa para cambiar la ubicación."}
      </p>

      <label htmlFor="sector">Sector</label>
      <input
        id="sector"
        value={sector}
        onChange={(e) => setSector(e.target.value)}
        placeholder="Nombre del sector"
        maxLength={100}
        required
      />

      {service === "luz" && (
        <>
          <label htmlFor="outage-time">¿Cuándo se fue la luz? (opcional)</label>
          <input type="datetime-local" id="outage-time" name="outage-time" aria-describedby="outage-time-help" />
          <p id="outage-time-help">Indica la fecha y hora aproximadas de Venezuela.</p>
        </>
      )}

      <label htmlFor="description">Descripción</label>
      <textarea
        id="description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="¿Qué está sucediendo?"
        maxLength={500}
      />

      {isComplaint && (
        <>
          <label htmlFor="complaint-photo">Imagen de la incidencia (opcional)</label>
          <input id="complaint-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
          <p>Máximo 2 MB. Solo la verá el equipo de moderación. Evita rostros, matrículas y documentos.</p>
          <p>Tu denuncia se revisará antes de aparecer en el mapa.</p>
        </>
      )}
      <div ref={turnstile} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={!canSubmit}>
        {pending ? "Enviando…" : isComplaint ? "Enviar denuncia" : "Publicar incidencia"}
      </button>
    </form>
  );
}
