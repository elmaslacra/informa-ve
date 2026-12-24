import type { Report } from "../types/report";

type ReportRow = Omit<Report, "hour" | "description" | "title"> & {
  created_at: string;
  description: string | null;
  title?: string | null;
};

export async function fetchReports(signal?: AbortSignal): Promise<Report[]> {
  const response = await fetch("/api/incidencias?estado=activo", {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("No se pudieron consultar las incidencias");

  const rows: ReportRow[] = await response.json();
  return rows.map(toReport);
}

const dateTime = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas", dateStyle: "medium", timeStyle: "short", hourCycle: "h23",
});

export function formatReportDateTime(timestamp: string): string {
  return dateTime.format(new Date(timestamp));
}

export function toReport({ created_at, description, title, ...row }: ReportRow): Report {
  return ({
    ...row,
    description: description ?? undefined,
    title: title ?? undefined,
    hour: formatReportDateTime(created_at),
  });
}

export async function participate(payload: Record<string, unknown>, photo?: File): Promise<Report | { id: string; status: "resuelto" }> {
  const { getBrowserId } = await import("./browserId");
  const json = JSON.stringify({ ...payload, browserId: getBrowserId() });
  const envelope = new FormData();
  if (photo) {
    envelope.set("payload", json);
    envelope.set("photo", photo);
  }
  const response = await fetch("/api/incidencias", {
    method: "POST",
    headers: photo ? undefined : { "Content-Type": "application/json" },
    body: photo ? envelope : json,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "No se pudo guardar tu participación.");
  if (result.status === "resuelto") return { id: result.id, status: "resuelto" };
  return toReport(result);
}
