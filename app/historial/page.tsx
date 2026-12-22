import type { Metadata } from "next";
import Link from "next/link";
import { keyHeaders, supabaseOrigin } from "../../lib/server-environment";
import { formatReportDateTime, formatReportDuration } from "../../lib/supabase";
import { serviceDetails, services, type Service } from "../../types/report";

export const metadata: Metadata = { title: "Historial de incidencias · Informa VE" };

type ArchivedReport = {
  id: string;
  sector: string;
  municipality: string;
  state: string;
  service: Service;
  title: string | null;
  description: string | null;
  created_at: string;
  closed_at: string | null;
  closure_source: "autor" | "comunidad" | null;
  outage_at: string | null;
  restored_at: string | null;
  outage_corroborations: number | null;
};

const pageSize = 24;

function historyUrl(service?: Service, page = 1) {
  const params = new URLSearchParams();
  if (service) params.set("servicio", service);
  if (page > 1) params.set("pagina", String(page));
  return params.size ? `/historial?${params}` : "/historial";
}

async function getHistory(page: number, service?: Service): Promise<ArchivedReport[] | null> {
  const url = supabaseOrigin();
  const key = process.env.INFORMA_SUPABASE_SERVICE_KEY;
  if (!url || !key) return null;

  try {
    const endpoint = new URL("/rest/v1/reports", url);
    endpoint.searchParams.set("select", "id,sector,municipality,state,service,title,description,created_at,closed_at,outage_at,restored_at,outage_corroborations,closure_source");
    endpoint.searchParams.set("status", "eq.resuelto");
    endpoint.searchParams.set("hidden_at", "is.null");
    endpoint.searchParams.set("integrity", "eq.valid");
    endpoint.searchParams.set("order", "closed_at.desc.nullslast,id.desc");
    endpoint.searchParams.set("limit", String(pageSize + 1));
    endpoint.searchParams.set("offset", String((page - 1) * pageSize));
    if (service) endpoint.searchParams.set("service", `eq.${service}`);
    const response = await fetch(endpoint, {
      headers: keyHeaders(key),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function HistoryTime({ label, timestamp }: { label: string; timestamp: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{timestamp ? <time dateTime={timestamp}>{formatReportDateTime(timestamp)}</time> : "Sin hora registrada"}</dd>
    </div>
  );
}

function HistoryCard({ report }: { report: ArchivedReport }) {
  const service = serviceDetails[report.service];
  const electricity = report.service === "luz";
  const { outage_at: outageAt, restored_at: restoredAt } = report;
  const observedDuration = outageAt !== null && restoredAt !== null;
  const durationStart = observedDuration ? outageAt : report.created_at;
  const durationEnd = observedDuration ? restoredAt : report.closed_at;
  const duration = durationEnd ? Math.max(0, Math.floor((Date.parse(durationEnd) - Date.parse(durationStart)) / 60000)) : null;

  return (
    <li>
      <article className="history-card">
        <p className="history-service"><span aria-hidden="true">{service.icon}</span> {service.label}</p>
        <h2>{report.title ?? report.sector}</h2>
        <p className="history-location">
          {report.title && `${report.sector} · `}{report.municipality}, {report.state}
        </p>
        <dl className="history-times">
          <HistoryTime
            label={electricity ? report.outage_at ? "Se fue la luz" : "Corte reportado" : "Incidencia reportada"}
            timestamp={report.outage_at ?? report.created_at}
          />
          <HistoryTime
            label={electricity ? report.restored_at ? "Volvió la luz" : "Restablecimiento confirmado" : "Incidencia cerrada"}
            timestamp={report.restored_at ?? report.closed_at}
          />
        </dl>
        {report.closure_source && <p className="history-duration">
          {report.closure_source === "autor" ? "Cierre comunicado por el autor" : "Cierre corroborado por la comunidad"}
        </p>}
        {duration !== null && (
          <p className="history-duration">
            {observedDuration ? "Duración aproximada" : "Entre el reporte y el cierre"} · {formatReportDuration(duration)}
          </p>
        )}
        {electricity && (
          <p className="history-count">
            {report.outage_corroborations === null ? "Sin recuento de corroboraciones del corte" :
              <><strong>{report.outage_corroborations}</strong> {report.outage_corroborations === 1 ? "corroboración" : "corroboraciones"} de que no había luz</>}
          </p>
        )}
        {report.description && (
          <details className="history-description">
            <summary>Ver descripción</summary>
            <p>{report.description}</p>
          </details>
        )}
      </article>
    </li>
  );
}

export default async function HistoryPage({ searchParams }: PageProps<"/historial">) {
  const { servicio, pagina } = await searchParams;
  const service = services.find((key) => key === servicio);
  const pageNumber = typeof pagina === "string" && /^[1-9]\d*$/.test(pagina) ? Number(pagina) : 1;
  const page = Number.isSafeInteger((pageNumber - 1) * pageSize) ? pageNumber : 1;
  const reports = await getHistory(page, service);
  const previous = page > 1;
  const next = reports !== null && reports.length > pageSize;

  return (
    <main className="history-page">
      <header className="history-header">
        <Link href="/" className="history-back">← Volver al mapa</Link>
        <h1>Historial de incidencias</h1>
        <p><strong>Según nuestros usuarios.</strong> Las fechas y horas se muestran en hora de Venezuela.</p>
        <p>Cada corroboración corresponde a un navegador distinto, aparte del que hizo el reporte inicial. Si faltan las horas del corte o del regreso, mostramos cuándo se publicó el reporte o se confirmó el restablecimiento.</p>
      </header>

      <nav className="history-nav" aria-label="Filtrar historial por servicio">
        <Link href={historyUrl()} aria-current={!service ? "page" : undefined}>Todos</Link>
        {services.map((key) => (
          <Link key={key} href={historyUrl(key)} aria-current={key === service ? "page" : undefined}>
            {serviceDetails[key].label}
          </Link>
        ))}
      </nav>

      {reports === null ? <p className="history-note" role="alert">No se pudo cargar el historial. Recarga la página para volver a intentar.</p> :
        reports.length === 0 ? <p className="history-note">Todavía no hay incidencias resueltas en esta vista.</p> :
          <ul className="history-list">
            {reports.slice(0, pageSize).map((report) => <HistoryCard key={report.id} report={report} />)}
          </ul>}

      {(previous || next) && (
        <nav className="history-nav history-pagination" aria-label="Páginas del historial">
          {previous && <Link href={historyUrl(service, page - 1)}>Anterior</Link>}
          {next && <Link href={historyUrl(service, page + 1)}>Siguiente</Link>}
        </nav>
      )}
    </main>
  );
}
