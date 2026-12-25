
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { challenge } from "../lib/turnstile-client";
import { participate } from "../lib/supabase";
import { serviceDetails, type Report } from "../types/report";
import ServiceIcon from "./ServiceIcon";

type Action = "confirm" | "corroborate" | "author_close";

export default function ReportCard({
  report,
  onUpdate,
}: {
  report: Report;
  onUpdate: (report: Report) => void;
}) {
  const turnstile = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [corroborated, setCorroborated] = useState(false);
  const [error, setError] = useState("");

  async function record(action: Action, restorationTime?: FormDataEntryValue | null) {
    setPending(action);
    setError("");
    try {
      const turnstileToken = await challenge(turnstile.current, action);
      const result = await participate({ action, id: report.id, turnstileToken, ...(restorationTime ? { restorationTime } : {}) });
      onUpdate("sector" in result ? result : { ...report, status: result.status });
      if (action === "corroborate") setCorroborated(true);
      else setConfirmed(true);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "No se pudo guardar tu confirmación.");
    } finally {
      setPending(null);
    }
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const action = submitter instanceof HTMLButtonElement && submitter.value === "author_close" ? "author_close" : "confirm";
    void record(action, new FormData(event.currentTarget).get("restoration-time"));
  }

  return (
    <article>
      <h3>{report.title ?? report.sector}</h3>
      {report.title && <p>Sector: {report.sector}</p>}
      <p>{report.municipality}, {report.state}</p>
      <p className="report-service"><ServiceIcon service={report.service} /> {serviceDetails[report.service].label}</p>
      <p>Apertura: {report.hour}</p>
      <p><strong>Estado:</strong> {report.status === "resuelto" ? "Resuelta" : "Abierta"}</p>
      {report.status !== "resuelto" && (
        <div className="report-participation">
          {report.service === "luz" && (
            <button type="button" onClick={() => void record("corroborate")} disabled={pending !== null || corroborated}>
              {pending === "corroborate" ? "Guardando…" : corroborated ? "Corte corroborado" : "Corroborar que no hay luz"}
            </button>
          )}
          <div ref={turnstile} />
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
            <button type="submit" value="author_close" disabled={pending !== null}>
              {pending === "author_close" ? "Guardando…" : "Soy el autor y el servicio volvió"}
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
