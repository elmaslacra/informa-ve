
import { useState } from "react";
import { participate } from "../lib/supabase";
import { serviceDetails, type Report } from "../types/report";

export default function ReportCard({
  report,
  onUpdate,
}: {
  report: Report;
  onUpdate: (report: Report) => void;
}) {
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setPending(true);
    setError("");
    try {
      onUpdate(await participate({ action: "confirm", id: report.id }));
      setConfirmed(true);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "No se pudo confirmar.");
    } finally {
      setPending(false);
    }
  }

  return (
    <article>
      <h3>{report.title ?? report.sector}</h3>
      {report.title && <p>Sector: {report.sector}</p>}
      <p>{report.municipality}, {report.state}</p>
      <p>{serviceDetails[report.service].icon} {serviceDetails[report.service].label}</p>
      <p>Apertura: {report.hour}</p>
      <p><strong>Estado:</strong> {report.status === "resuelto" ? "Resuelta" : "Abierta"}</p>
      {report.closedAt && <p>Cierre: {report.closedAt}</p>}
      {report.durationMinutes !== undefined && (
        <p>Duración: {report.durationMinutes === 0 ? "menos de un minuto" : `${Math.floor(report.durationMinutes / 60)} h ${report.durationMinutes % 60} min`}</p>
      )}
      {report.status !== "resuelto" && (
        <button type="button" onClick={confirm} disabled={pending || confirmed}>
          {pending ? "Guardando…" : confirmed ? "Confirmación registrada" : "Confirmar restablecimiento"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}

      {report.description && (
        <p>{report.description}</p>
      )}
    </article>
  );
}
