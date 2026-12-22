import { createHash, createHmac } from "node:crypto";
import { municipalityAt } from "../../../lib/municipalityAt";
import { maxPhotoBytes, putComplaintPhoto, sanitizeComplaintPhoto } from "../../../lib/complaint-images";
import { boundedBytes, boundedText, keyHeaders, rpcRequest, supabaseOrigin } from "../../../lib/server-environment";
import { verifyTurnstile } from "../../../lib/turnstile-server";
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
  const contentType = request.headers.get("content-type") ?? "";
  const mediaType = contentType.split(";")[0];
  const multipart = mediaType === "multipart/form-data";
  if (request.headers.get("sec-fetch-site") === "cross-site" || (!multipart && mediaType !== "application/json")) {
    return error("Solicitud no admitida.", 415);
  }

  let body: Record<string, unknown>;
  let photo: File | undefined;
  try {
    let json: string;
    if (multipart) {
      const bytes = await boundedBytes(request, maxPhotoBytes + 16384);
      const envelope = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
      const payload = envelope.get("payload");
      const image = envelope.get("photo");
      if (typeof payload !== "string" || payload.length > 8192 || !(image instanceof File) || image.size > maxPhotoBytes) {
        return error("Adjunta una imagen de hasta 2 MB.", 400);
      }
      json = payload;
      photo = image;
    } else {
      json = await boundedText(request, 8192);
    }
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return error("Solicitud inválida.", 400);
    }
    body = parsed as Record<string, unknown>;
  } catch (issue) {
    if (issue instanceof RangeError) return error("Solicitud demasiado grande o vacía.", 413);
    return error("Solicitud inválida.", 400);
  }

  if (photo && (body.action !== "report" || body.service !== "otra")) {
    return error("La imagen solo se admite en denuncias de otras incidencias.", 400);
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
  const url = supabaseOrigin();
  if (!key || !secret || secret.length < 32 || !url) {
    return error("La participación aún no está habilitada.", 503);
  }

  const actor = createHmac("sha256", secret).update(body.browserId.toLowerCase()).digest("hex");
  let operation: string;
  let parameters: Record<string, unknown> = { p_actor: actor, p_report: body.id };

  if (body.action === "confirm" || body.action === "author_close") {
    operation = body.action === "confirm" ? "confirm_restoration" : "arrakis_resolve_own";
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
    const signal = (kind: string) => rpcRequest(url, "arrakis_signal", { p_kind: kind }, key).catch(() => null);
    const verification = await verifyTurnstile(body.turnstileToken, body.action, new URL(request.url).hostname);
    if (verification === "unavailable") return error("La verificación de participación no está disponible.", 503);
    if (verification === "rejected") {
      await signal("challenge_rejected");
      return error("Completa una verificación nueva e inténtalo otra vez.", 403);
    }
    if (verification === "verified") {
      const digest = createHash("sha256").update(body.turnstileToken as string).digest("hex");
      const redemption = await rpcRequest(url, "arrakis_redeem_challenge", { p_digest: digest }, key);
      if (!redemption.ok) return error("La verificación de participación no está disponible.", 503);
      if (await redemption.json() !== true) return error("Completa una verificación nueva e inténtalo otra vez.", 403);
    }
    let safePhoto: Buffer | undefined;
    if (photo) {
      try {
        safePhoto = await sanitizeComplaintPhoto(photo);
      } catch {
        return error("Adjunta una imagen JPG, PNG o WebP estática de hasta 6 megapíxeles.", 422);
      }
    }
    const registration = await rpcRequest(url, "arrakis_register_actor", { p_actor: actor }, key);
    if (!registration.ok) return error("La participación aún no está habilitada.", 503);
    const response = await rpcRequest(url, "arrakis_write", { p_operation: operation, p_values: parameters }, key);
    if ([403, 404, 409, 422, 429].includes(response.status)) {
      const detail: { code?: string; message?: string } = await response.json();
      const reason = detail.message ?? "";
      const messages: Record<string, string> = {
        participation_restricted: "Este navegador tiene la participación restringida.",
        close_ineligible: "Para confirmar un cierre comunitario, tu identificador debe ser anterior a la incidencia y cumplir los requisitos de confianza.",
        report_rate: "Espera antes de publicar otra incidencia.",
        active_category: "Ya tienes una incidencia activa o en revisión de esta categoría.",
        nearby_same_sector: "Ya hay una incidencia de esta categoría en este sector cercano. Consulta el mapa.",
        close_vote_spacing: "Acaba de registrarse un voto. Espera un poco y vuelve a intentar.",
      };
      if (Object.hasOwn(messages, reason)) {
        await signal(reason);
        return error(messages[reason], response.status);
      }
      if (reason === "author_required") return error("Solo el navegador que hizo el reporte puede usar el cierre del autor.", 403);
      if (detail.code === "PT429") {
        await signal(body.action === "report" ? "report_rate" : "participation_rate");
        return error("Alcanzaste el límite temporal de participación.", 429);
      }
      if (detail.code === "PT404") return error("La incidencia ya no está disponible.", 404);
      if (detail.code === "PT409") return error("Puedes corroborar un corte abierto que haya reportado otro navegador.", 409);
      if (detail.code === "PT422") return error("Revisa la fecha y hora del corte o del restablecimiento.", 422);
    }
    if (!response.ok) return error("No se pudo guardar tu participación. Intenta de nuevo.", 502);
    const report = await response.json();
    if (safePhoto && (report.status !== "activo" || report.service !== "otra" || report.hidden_at === null)) {
      return error("La denuncia ya fue revisada y no admite adjuntos.", 409);
    }
    if (safePhoto) {
      const stored = await putComplaintPhoto(url, key, report.id, safePhoto).catch(() => false);
      if (!stored) return error("El reporte quedó guardado. Reintenta el mismo envío para adjuntar la imagen.", 502);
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
      pendingReview: report.status === "activo" && report.hidden_at !== null,
      closure_source: report.closure_source,
      created_at: report.created_at,
      status: report.status,
      closed_at: report.closed_at,
    });
  } catch {
    return error("No se pudo contactar con el servicio. Intenta de nuevo.", 502);
  }
}

export async function GET(request: Request) {
  const url = supabaseOrigin();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return error("La consulta aún no está habilitada.", 503);
  try {
    const endpoint = new URL("/rest/v1/reports", url);
    endpoint.searchParams.set("select", "id,sector,municipality,state,service,lat,lon,title,description,created_at,status,closed_at,closure_source");
    endpoint.searchParams.set("order", "created_at.desc,id.desc");
    endpoint.searchParams.set("limit", "500");
    if (new URL(request.url).searchParams.get("estado") === "activo") {
      endpoint.searchParams.set("status", "eq.activo");
    }
    const upstream = await fetch(endpoint, {
      headers: keyHeaders(key),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) return error("No se pudieron consultar las incidencias.", 502);
    return Response.json(await upstream.json(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return error("No se pudieron consultar las incidencias.", 502);
  }
}
