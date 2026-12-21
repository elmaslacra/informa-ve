import type { Report } from "../types/report";

type ReportRow = Omit<Report, "hour" | "description" | "title"> & {
  created_at: string;
  closed_at?: string | null;
  description: string | null;
  title?: string | null;
};

export async function fetchReports(signal?: AbortSignal): Promise<Report[]> {
  const response = await fetch("/api/incidencias", {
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

export function toReport({ created_at, closed_at, description, title, ...row }: ReportRow): Report {
  return ({
    ...row,
    description: description ?? undefined,
    title: title ?? undefined,
    hour: dateTime.format(new Date(created_at)),
    closedAt: closed_at ? dateTime.format(new Date(closed_at)) : undefined,
    durationMinutes: closed_at ? Math.max(0, Math.floor((Date.parse(closed_at) - Date.parse(created_at)) / 60000)) : undefined,
  });
}

export async function participate(payload: Record<string, unknown>): Promise<Report> {
  const { getBrowserId } = await import("./browserId");
  const response = await fetch("/api/incidencias", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, browserId: getBrowserId() }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "No se pudo guardar tu participación.");
  return toReport(result);
}
