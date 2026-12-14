
import { useState } from "react";
import { participate } from "../lib/supabase";
import type { Report } from "../types/report";

const services = {
  luz: "⚡ Electricidad",
  agua: "💧 Agua",
  aseo: "🗑️ Aseo urbano",
};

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
      <h3>{report.sector}</h3>
      <p>{report.municipality}</p>
      <p>{services[report.service]}</p>
      <p>Apertura: {report.hour}</p>
      <p>{report.status === "resuelto" ? "Resuelta" : "Abierta"} · {report.confirmationCount ?? 0}/3 confirmaciones comunitarias</p>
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
