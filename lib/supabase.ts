import type { Report } from "../types/report";

type ReportRow = Omit<Report, "hour" | "description"> & {
  created_at: string;
  description: string | null;
};

export async function fetchReports(signal?: AbortSignal): Promise<Report[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase no configurado");

  const endpoint = new URL("/rest/v1/reports", url);
  endpoint.searchParams.set("select", "id,sector,municipality,service,lat,lon,description,created_at");
  endpoint.searchParams.set("order", "created_at.desc");
  endpoint.searchParams.set("limit", "500");

  const response = await fetch(endpoint, {
    headers: { apikey: key },
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("No se pudieron consultar las incidencias");

  const rows: ReportRow[] = await response.json();
  return rows.map(({ created_at, description, ...row }) => ({
    ...row,
    description: description ?? undefined,
    hour: new Date(created_at).toLocaleTimeString("es-VE", {
      timeZone: "America/Caracas",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  }));
}
