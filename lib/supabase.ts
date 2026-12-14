import type { Report } from "../types/report";

type ReportRow = Omit<Report, "hour" | "description"> & {
  created_at: string;
  closed_at?: string | null;
  confirmation_count?: number;
  description: string | null;
};

export async function fetchReports(signal?: AbortSignal): Promise<Report[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase no configurado");

  const endpoint = new URL("/rest/v1/reports", url);
  endpoint.searchParams.set("select", "id,sector,municipality,service,lat,lon,description,created_at,status,closed_at,confirmation_count");
  endpoint.searchParams.set("order", "created_at.desc");
  endpoint.searchParams.set("limit", "500");

  const response = await fetch(endpoint, {
    headers: { apikey: key },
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

export function toReport({ created_at, closed_at, confirmation_count, description, ...row }: ReportRow): Report {
  return ({
    ...row,
    description: description ?? undefined,
    hour: dateTime.format(new Date(created_at)),
    closedAt: closed_at ? dateTime.format(new Date(closed_at)) : undefined,
    confirmationCount: confirmation_count ?? 0,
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
