import { createHash, timingSafeEqual } from "node:crypto";

type Report = {
  id: string; sector: string; municipality: string; state: string; service: string;
  confirmation_count: number;
  title: string | null;
  description: string | null; status: string; hidden_at: string | null; created_at: string;
};
type Audit = { report_id: string; action: string; reason: string; changed_at: string };

const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};
const escape = (value: string) => value.replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char
);
const digest = (value: string) => createHash("sha256").update(value).digest();

function authorize(request: Request) {
  const credential = process.env.INFORMA_ADMIN_PASSWORD;
  if (!credential || credential.length < 24) {
    return new Response("Administración sin configurar.", { status: 503, headers });
  }
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Basic ")
    ? Buffer.from(authorization.slice(6), "base64").toString("utf8")
    : "";
  if (!timingSafeEqual(digest(supplied), digest(`admin:${credential}`))) {
    return new Response("Acceso restringido.", {
      status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="Informa VE", charset="UTF-8"' },
    });
  }
}

async function database(path: string, parameters?: Record<string, string>) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.INFORMA_SUPABASE_SERVICE_KEY;
  if (!key || !url) throw new Error("Supabase sin configurar");
  return fetch(new URL(`/rest/v1/${path}`, url), {
    method: parameters ? "POST" : "GET",
    headers: {
      apikey: key,
      ...(key.split(".").length === 3 ? { Authorization: `Bearer ${key}` } : {}),
      "Content-Type": "application/json",
    },
    body: parameters ? JSON.stringify(parameters) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
}

function page(content: string, status = 200) {
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Administración · Informa VE</title>
  <style>body{font:1rem system-ui;max-width:70rem;margin:auto;padding:1.5rem;color:#173634;background:#eff5f3} article,section{background:white;padding:1rem;margin-block:1rem;border-radius:.75rem} input,textarea,select,button{box-sizing:border-box;font:inherit;padding:.45rem;margin:.25rem;max-width:100%} label{display:block} a{color:#174c50}</style>
  <main><a href="/">Informa VE</a><h1>Administración</h1>${content}</main></html>`, {
    status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  const denied = authorize(request);
  if (denied) return denied;
  try {
    const [response, log] = await Promise.all([
      database("reports?select=id,sector,municipality,state,service,title,description,status,hidden_at,created_at,confirmation_count&order=created_at.desc&limit=250"),
      database("rpc/read_moderation_log", {}),
    ]);
    if (!response.ok || !log.ok) throw new Error("Consulta rechazada");
    const rows: Report[] = await response.json();
    const audit: Audit[] = await log.json();
    const state = new URL(request.url).searchParams.get("estado") ?? "";
    const counts = new Map<string, number>();
    const group = (row: Report) => [row.state, row.municipality, row.sector.trim(), row.service].join("|").toLocaleLowerCase("es");
    for (const row of rows.filter((item) => item.status === "activo" && !item.hidden_at)) {
      counts.set(group(row), (counts.get(group(row)) ?? 0) + 1);
    }
    const visible = rows.filter((row) =>
      !state || (state === "ocultas" && row.hidden_at) ||
      (state === "denuncias" && row.service === "otra" && row.hidden_at) ||
      (!row.hidden_at && row.status === state) ||
      (state === "duplicadas" && !row.hidden_at && row.status === "activo" && (counts.get(group(row)) ?? 0) > 1)
    );
    const cards = visible.map((r) => `<article><h2>${escape(r.title ?? r.sector)}</h2>
      <p>${escape(r.municipality)}, ${escape(r.state)} · ${escape(r.service)} · ${r.hidden_at ? "Oculta" : r.status === "activo" ? "Abierta" : "Resuelta"}</p>
      ${(counts.get(group(r)) ?? 0) > 1 && r.status === "activo" && !r.hidden_at ? "<p>Posible duplicado por municipio, sector y servicio.</p>" : ""}
      <p>Confirmaciones: ${r.confirmation_count}/3</p>
      <form method="post" action="/admin"><input type="hidden" name="id" value="${escape(r.id)}">
      <label>Sector <input name="sector" required maxlength="100" value="${escape(r.sector)}"></label>
      <label>Descripción <textarea name="description" maxlength="500">${escape(r.description ?? "")}</textarea></label>
      <label>Motivo <input name="reason" required maxlength="300"></label>
      <button name="action" value="edit">Guardar corrección</button>
      <button name="action" value="${r.hidden_at ? "restore" : "hide"}">${r.hidden_at ? (r.service === "otra" ? "Publicar denuncia" : "Restaurar") : "Ocultar"}</button></form></article>`).join("");
    return page(`<section><p>Últimas ${rows.length} incidencias · ${rows.filter((r) => r.status === "activo" && !r.hidden_at).length} abiertas visibles · ${rows.filter((r) => r.hidden_at).length} ocultas</p>
      <nav><a href="/admin">Todas</a> · <a href="?estado=activo">Abiertas</a> · <a href="?estado=resuelto">Resueltas</a> · <a href="?estado=ocultas">Ocultas</a> · <a href="?estado=denuncias">Denuncias por revisar</a> · <a href="?estado=duplicadas">Posibles duplicados</a></nav></section>
      ${cards || "<p>Sin incidencias para este filtro.</p>"}
      <section><h2>Últimas acciones</h2><ul>${audit.map((entry) => `<li>${escape(entry.changed_at)} · ${escape(entry.action)} · ${escape(entry.report_id)} · ${escape(entry.reason)}</li>`).join("")}</ul></section>`);
  } catch {
    return page("<p>No se pudo consultar la administración.</p>", 502);
  }
}

export async function POST(request: Request) {
  const denied = authorize(request);
  if (denied) return denied;
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return page("<p>Solicitud rechazada.</p>", 403);
  }
  const size = Number(request.headers.get("content-length"));
  if (!Number.isInteger(size) || size <= 0 || size > 6000) {
    return page("<p>El formulario supera el tamaño permitido.</p>", 413);
  }
  try {
    const form = await request.formData();
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const id = read("id"), action = read("action"), reason = read("reason");
    const sector = read("sector"), description = read("description");
    if (!/^[\da-f-]{36}$/i.test(id) || !["hide","restore","edit"].includes(action) ||
        !reason || reason.length > 300 || (action === "edit" && (!sector || sector.length > 100 || description.length > 500))) {
      return page('<p>Revisa los datos. <a href="/admin">Volver</a></p>', 400);
    }
    const response = await database("rpc/moderate_incidence", {
      p_id: id, p_action: action, p_reason: reason, p_sector: sector, p_description: description,
    });
    if (!response.ok) throw new Error("Moderación rechazada");
    return new Response(null, { status: 303, headers: { ...headers, Location: "/admin" } });
  } catch {
    return page('<p>No se guardó la acción. <a href="/admin">Volver</a></p>', 502);
  }
}
