
import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { formatReportDuration, participate } from "../lib/supabase";
import { serviceDetails, type Report } from "../types/report";

export default function ReportCard({
  report,
  onUpdate,
}: {
  report: Report;
  onUpdate: (report: Report) => void;
}) {
  const [pending, setPending] = useState<"confirm" | "corroborate" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [corroborated, setCorroborated] = useState(false);
  const [error, setError] = useState("");

  async function record(action: "confirm" | "corroborate", restorationTime?: FormDataEntryValue | null) {
    setPending(action);
    setError("");
    try {
      onUpdate(await participate({ action, id: report.id, ...(restorationTime ? { restorationTime } : {}) }));
      if (action === "confirm") setConfirmed(true);
      else setCorroborated(true);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "No se pudo guardar tu confirmación.");
    } finally {
      setPending(null);
    }
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void record("confirm", new FormData(event.currentTarget).get("restoration-time"));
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
        <p>Duración: {formatReportDuration(report.durationMinutes)}</p>
      )}
      {report.status === "resuelto" ? <Link href="/historial">Ver historial</Link> : (
        <div className="report-participation">
          {report.service === "luz" && (
            <button type="button" onClick={() => void record("corroborate")} disabled={pending !== null || corroborated}>
              {pending === "corroborate" ? "Guardando…" : corroborated ? "Corte corroborado" : "Corroborar que no hay luz"}
            </button>
          )}
          <form className="report-form" onSubmit={confirm}>
            {report.service === "luz" && !confirmed && (
              <>
                <label htmlFor="restoration-time">¿Cuándo volvió la luz? (opcional)</label>
                <input type="datetime-local" id="restoration-time" name="restoration-time" aria-describedby="restoration-time-help" />
                <p id="restoration-time-help">Indica la fecha y hora aproximadas de Venezuela.</p>
              </>
            )}
            <button type="submit" disabled={pending !== null || confirmed}>
              {pending === "confirm" ? "Guardando…" : confirmed ? "Confirmación registrada" : "Confirmar restablecimiento"}
            </button>
          </form>
        </div>
      )}
      {error && <p role="alert">{error}</p>}

      {report.description && (
        <p>{report.description}</p>
      )}
    </article>
  );
}
