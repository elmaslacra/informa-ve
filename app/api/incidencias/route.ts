import { createHmac } from "node:crypto";
import { municipalityAt } from "../../../lib/municipalityAt";
import { services } from "../../../types/report";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const serviceKeys = new Set<string>(services);

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function validLocalTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const date = new Date(`${value}:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === value;
}

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    return error("Solicitud no admitida.", 415);
  }

  const reader = request.body?.getReader();
  if (!reader) return error("Falta el contenido.", 400);

  let body: Record<string, unknown>;
  try {
    let size = 0;
    const decoder = new TextDecoder();
    let raw = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return error("La solicitud es demasiado grande.", 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    const parsed: unknown = JSON.parse(raw + decoder.decode());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return error("Solicitud inválida.", 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return error("Solicitud inválida.", 400);
  }

  if (body.action === "locate") {
    const area = municipalityAt(body.lat, body.lon);
    if (!area) return error("Selecciona un punto dentro de un municipio de Venezuela.", 422);
    return Response.json(area, { headers: { "Cache-Control": "no-store" } });
  }

  if (
    typeof body.browserId !== "string" || !uuid.test(body.browserId) ||
    typeof body.id !== "string" || !uuid.test(body.id)
  ) {
    return error("Identificador inválido.", 400);
  }

  const key = process.env.INFORMA_SUPABASE_SERVICE_KEY;
  const secret = process.env.INFORMA_ACTOR_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !secret || secret.length < 32 || !url) {
    return error("La participación aún no está habilitada.", 503);
  }

  const actor = createHmac("sha256", secret).update(body.browserId.toLowerCase()).digest("hex");
  let operation: string;
  let parameters: Record<string, unknown> = { p_actor: actor, p_report: body.id };

  if (body.action === "confirm") {
    operation = "confirm_restoration";
    if (body.restorationTime !== undefined && !validLocalTime(body.restorationTime)) {
      return error("Indica una fecha y hora válidas para el restablecimiento.", 400);
    }
    parameters.p_restoration_time = body.restorationTime ?? null;
  } else if (body.action === "corroborate") {
    operation = "corroborate_outage";
  } else if (body.action === "report") {
    const { sector, service, lat, lon, description, title, outageTime } = body;
    if (
      typeof sector !== "string" || !sector.trim() || sector.trim().length > 100 ||
      typeof service !== "string" || !serviceKeys.has(service) ||
      typeof description !== "string" || description.trim().length > 500
    ) {
      return error("Revisa los datos y selecciona la zona afectada en Venezuela.", 400);
    }
    if (service === "otra" && (typeof title !== "string" || !title.trim() || title.trim().length > 100)) {
      return error("Escribe un título de hasta 100 caracteres para la denuncia.", 400);
    }
    if (outageTime !== undefined && (service !== "luz" || !validLocalTime(outageTime))) {
      return error("Indica una fecha y hora válidas para el corte de luz.", 400);
    }
    const area = municipalityAt(lat, lon);
    if (!area) return error("Selecciona un punto dentro de un municipio de Venezuela.", 422);
    operation = "submit_national_incidence";
    parameters = {
      ...parameters,
      p_service: service, p_municipality: area.municipality, p_state: area.state, p_sector: sector,
      p_lat: lat, p_lon: lon, p_description: description,
      p_title: service === "otra" ? title : null,
      p_outage_time: outageTime ?? null,
    };
  } else {
    return error("Acción inválida.", 400);
  }

  try {
    const response = await fetch(new URL(`/rest/v1/rpc/${operation}`, url), {
      method: "POST",
      headers: {
        apikey: key,
        ...(key.split(".").length === 3 ? { Authorization: `Bearer ${key}` } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parameters),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) return error("Alcanzaste el límite temporal de participación.", 429);
    if (response.status === 404 || response.status === 409 || response.status === 422) {
      const detail = await response.json();
      if (detail.code === "PT404") return error("La incidencia ya no está disponible.", 404);
      if (detail.code === "PT409") return error("Puedes corroborar un corte abierto que haya reportado otro navegador.", 409);
      if (detail.code === "PT422") return error("Revisa la fecha y hora del corte o del restablecimiento.", 422);
    }
    if (!response.ok) return error("No se pudo guardar tu participación. Intenta de nuevo.", 502);
    const report = await response.json();
    if (report.status === "resuelto") {
      return Response.json({ id: report.id, status: "resuelto" }, { headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({
      id: report.id,
      sector: report.sector,
      municipality: report.municipality,
      state: report.state,
      service: report.service,
      lat: report.lat,
      lon: report.lon,
      description: report.description,
      title: report.title,
      pendingReview: report.service === "otra" && report.hidden_at !== null,
      created_at: report.created_at,
      status: report.status,
    });
  } catch {
    return error("No se pudo contactar con el servicio. Intenta de nuevo.", 502);
  }
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return error("La consulta aún no está habilitada.", 503);
  try {
    const endpoint = new URL("/rest/v1/reports", url);
    endpoint.searchParams.set("select", "id,sector,municipality,state,service,lat,lon,title,description,created_at,status");
    endpoint.searchParams.set("order", "created_at.desc,id.desc");
    endpoint.searchParams.set("limit", "500");
    endpoint.searchParams.set("status", "eq.activo");
    const upstream = await fetch(endpoint, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) return error("No se pudieron consultar las incidencias.", 502);
    return Response.json(await upstream.json(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return error("No se pudieron consultar las incidencias.", 502);
  }
}
