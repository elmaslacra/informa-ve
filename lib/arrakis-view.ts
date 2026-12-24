import { formatReportDateTime } from "./supabase";
import { serviceDetails, services, type Service } from "../types/report";

type Report = {
  id: string; sector: string; municipality: string; state: string; title: string | null;
  service: Service; lat: number; lon: number; description: string | null; created_at: string;
  closed_at: string | null; status: string; integrity: string; closure_source: string | null;
  has_photo: boolean; hidden_at: string | null; confirmation_count: number; outage_corroborations: number | null;
};
type Actor = { actor: string; first_seen: string; participations: number; trust_points: number; blocked: boolean; restricted_until: string | null; recent: { action: string; created_at: string; report_id: string }[] };
type Audit = { happened_at: string; event: string; reference: string | null; reason: string | null; detail: unknown };
type Setting = keyof typeof settings;

export type Overview = {
  active: Partial<Record<Service, number>>; resolved: number; review: number; blocked: number; restricted: number;
  signals: { bucket: string; kind: string; hits: number }[];
  reports: Report[]; actors: Actor[]; audit: Audit[];
  domains: { hostname: string; authorized: boolean }[];
  policy: Record<Setting, number> & { protect_automatically: boolean; protection_until: string | null };
};

const settings = {
  max_reports: ["Publicaciones por hora", 1, 5],
  report_wait_seconds: ["Espera entre reportes en segundos", 0, 3600],
  minimum_public_minutes: ["Duración mínima pública en minutos", 1, 120],
  minimum_actor_hours: ["Antigüedad para cierres en horas", 1, 720],
  minimum_points: ["Puntos para cierres", 0, 20],
  trusted_points: ["Puntos para nivel confiable", 1, 20],
  high_trust_points: ["Puntos para confianza alta", 1, 20],
  vote_gap_seconds: ["Separación entre votos en segundos", 0, 900],
  restriction_hours: ["Restricción temporal en horas", 1, 720],
  anomaly_threshold: ["Umbral de señales de cierre por hora", 10, 1000],
} as const;

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

const h = escapeHtml;
const time = (value: string | null) => value ? formatReportDateTime(value) : "—";

export function page(content: string, layout = ""): string {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Proyecto Arrakis</title><style>
  *{box-sizing:border-box}body{margin:0;background:#171411;color:#f2e7d5;font:16px/1.5 system-ui,sans-serif}
  main{max-width:1120px;margin:auto;padding:clamp(16px,4vw,48px)}
  h1{font-size:clamp(2rem,7vw,4rem);line-height:1;margin:0;color:#ffcb83}h2{color:#ffcb83}
  header,section{margin-bottom:24px;padding:20px;border:1px solid #66503a;border-radius:12px;background:#231d17}
  p{margin:.5em 0}
  nav,.metrics{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  nav{margin-bottom:20px}
  nav a,button{
    display:inline-flex;align-items:center;justify-content:center;min-height:44px;
    padding:7px 12px;border:1px solid #cc9959;border-radius:6px;color:#ffdcac;background:#31271d;font:inherit;
  }
  a{color:#ffd093}
  nav a{text-decoration:none}
  nav a:hover,button:hover{background:#413024}
  button{cursor:pointer;text-align:center}
  :is(a,button,input,select):focus-visible{outline:2px solid #ffcb83;outline-offset:3px}
  input:not([type=hidden]),select{
    width:100%;min-width:0;min-height:44px;background:#1b1712;color:#fff4e1;
    border:1px solid #866b4d;padding:7px 10px;border-radius:5px;font:inherit;
  }
  label{display:grid;gap:4px;min-width:0}
  .login-layout{max-width:560px}
  .login-form{display:grid;gap:14px}
  .login-form button{margin-top:4px}
  .report-filters,.change-form{display:grid;gap:8px 12px;align-items:end;margin:12px 0}
  .report-filters{grid-template-columns:repeat(2,minmax(0,1fr)) auto}
  .change-form{grid-template-columns:minmax(0,1fr) auto}
  .change-form--with-fields{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}
  .change-fields{display:flex;flex-wrap:wrap;gap:8px 12px;min-width:0;align-items:end}
  .change-fields label{flex:1 1 9rem}
  .policy-controls .change-form{grid-template-columns:repeat(2,minmax(0,1fr)) 15rem}
  .policy-controls .change-reason{grid-column:2}
  .policy-controls button{grid-column:3}
  .item{padding:12px 0;border-top:1px solid #66503a;overflow-wrap:anywhere}
  .metrics p{background:#34281e;border-radius:6px;padding:7px 13px}pre{white-space:pre-wrap;overflow-wrap:anywhere}details{margin:.5em 0}summary{cursor:pointer}small{color:#e1c59e}
  @media(max-width:700px){
    .change-form--with-fields,.policy-controls .change-form{grid-template-columns:minmax(0,1fr)}
    .policy-controls .change-reason,.policy-controls button{grid-column:auto}
  }
  @media(max-width:480px){
    .report-filters,.change-form{grid-template-columns:minmax(0,1fr)}
  }
  </style><main class="${layout}"><header><h1>Proyecto Arrakis</h1><p>Operaciones de Informa VE</p></header>${content}</main></html>`;
}

export function loginForm() {
  return page(`<section><h2>Acceso autorizado</h2><form class="login-form" method="post">
    <input type="hidden" name="action" value="login">
    <label>Correo de operador<input name="email" type="email" autocomplete="username" maxlength="254" required></label>
    <label>Contraseña<input name="password" type="password" autocomplete="current-password" maxlength="180" required></label>
    <label>Código de autenticación<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label>
    <button>Entrar</button></form></section>`, "login-layout");
}

function changeForm(action: string, target: string, label: string, control = "") {
  return `<form class="change-form${control ? " change-form--with-fields" : ""}" method="post"><input type="hidden" name="action" value="${h(action)}">
    ${target ? `<input type="hidden" name="target" value="${h(target)}">` : ""}
    ${control ? `<div class="change-fields">${control}</div>` : ""}<input class="change-reason" name="reason" placeholder="Motivo obligatorio" aria-label="Motivo" required minlength="3" maxlength="300">
    <button>${h(label)}</button></form>`;
}

function reportRow(report: Report) {
  const title = report.title ?? report.sector;
  const label = serviceDetails[report.service]?.label ?? report.service;
  const closedBy = report.closure_source === "autor" ? "Autor" : report.closure_source === "comunidad" ? "Comunidad" : "Sin clasificación";
  const point = encodeURIComponent(`${report.lat},${report.lon}`);
  return `<details class="item"><summary>${h(label)} · ${h(title)} · ${h(report.municipality)} · ${h(report.status)}
    ${report.integrity === "short_review" ? " · Duración breve" : ""}${report.hidden_at ? " · Oculta" : ""}</summary>
    <p>${h(report.sector)} · ${h(report.municipality)}, ${h(report.state)} · <a href="/?punto=${point}" target="_blank" rel="noopener noreferrer">Ver punto en el mapa</a></p>
    <p>Apertura ${h(time(report.created_at))} · Cierre ${h(time(report.closed_at))} · ${h(closedBy)}</p>
    <p>Votos de restablecimiento ${h(report.confirmation_count)} · Corroboraciones del corte ${h(report.outage_corroborations ?? "—")}</p>
    <p>${h(report.description)}</p>
    ${report.has_photo ? `<p><a href="?adjunto=${h(report.id)}" target="_blank" rel="noopener noreferrer">Abrir imagen privada</a></p>` : ""}
    ${changeForm(report.hidden_at ? "restore" : "hide", report.id, report.hidden_at ? "Publicar" : "Ocultar")}
    ${report.integrity === "short_review" ? changeForm("accept_short", report.id, "Validar interrupción breve") : ""}
    ${report.status === "activo" && report.hidden_at ? changeForm("reject", report.id, "Rechazar y archivar en privado") : ""}
    </details>`;
}

function actorRow(actor: Actor, policy: Overview["policy"]) {
  const mature = Date.now() - Date.parse(actor.first_seen) >= policy.minimum_actor_hours * 3600000;
  const level = actor.blocked ? "Bloqueado" : actor.restricted_until && Date.parse(actor.restricted_until) > Date.now() ? "Restringido" :
    mature && actor.trust_points >= policy.high_trust_points ? "Alta confianza" : mature && actor.trust_points >= policy.trusted_points ? "Confiable" : "Inicial";
  return `<details class="item"><summary>${h(actor.actor.slice(0,12))}… · ${level} · ${actor.participations} participaciones</summary>
    <p>Primera aparición ${h(time(actor.first_seen))} · ${actor.trust_points} puntos · Restricción hasta ${h(time(actor.restricted_until))}</p>
    ${actor.recent.map(event => `<p><small>${h(time(event.created_at))} · ${h(event.action)} · ${h(event.report_id)}</small></p>`).join("")}
    ${changeForm("restrict", actor.actor, "Restringir temporalmente")}
    ${changeForm("block", actor.actor, "Bloquear")}
    ${changeForm("reinstate", actor.actor, "Levantar sanción")}
    ${changeForm("trust", actor.actor, "Actualizar puntos", `<label>Puntos verificados<input name="value" type="number" min="0" max="20" value="${actor.trust_points}" required></label>`)}
    </details>`;
}

export function dashboard(data: Overview, turnstile: string, failed: boolean) {
  const policy = data.policy;
  const measurements = data.audit.filter(item => item.event === "availability");
  const metrics = services.map(key => `<p>${h(serviceDetails[key].label)} <strong>${data.active[key] ?? 0}</strong></p>`).join("");
  const domains = data.domains.map(row => `<p>${h(row.hostname)} · ${row.authorized ? "Autorizado" : "Retirado"}</p>`).join("");
  const fields = (Object.keys(settings) as Setting[]).map(key => {
    const [label, min, max] = settings[key];
    return changeForm("setting", key, "Guardar", `<label>${label}<input type="number" name="value" min="${min}" max="${max}" value="${policy[key]}" required></label>`);
  }).join("");
  return page(`<nav><a href="#incidencias">Incidencias</a><a href="#identificadores">Identificadores</a>
    <a href="#politica">Configuración</a><a href="#auditoria">Auditoría</a><form method="post"><button name="action" value="logout">Cerrar sesión</button></form></nav>
    ${failed ? '<p role="alert">La operación fue rechazada. Revisa los datos y permisos.</p>' : ''}
    <section><h2>Resumen</h2><div class="metrics">${metrics}<p>Resueltas visibles <strong>${data.resolved}</strong></p>
    <p>En revisión <strong>${data.review}</strong></p><p>Restringidos <strong>${data.restricted}</strong></p><p>Bloqueados <strong>${data.blocked}</strong></p></div>
    <p>Supabase · consulta administrativa completada</p><p>Turnstile · ${h(turnstile)}</p>
    </section>
    <section><h2>Disponibilidad observada</h2>
    ${measurements.map(item=>`<p>${h(time(item.happened_at))} · ${h(item.reference)} · ${h(JSON.stringify(item.detail))} · ${h(item.reason)}</p>`).join("") || "<p>Sin mediciones registradas. El acceso desde redes venezolanas sigue sin comprobarse.</p>"}
    <p><small>Indica la fuente y el momento observado en el motivo.</small></p>
    ${changeForm("availability", "", "Registrar medición", `<label>Red o dependencia<select name="target">
    <option value="hosting">Alojamiento</option><option value="dns">DNS</option><option value="supabase">Supabase</option><option value="cartografia">Cartografía</option>
    <option value="cantv">CANTV</option><option value="movistar">Movistar</option><option value="digitel">Digitel</option><option value="otra_red">Otra red</option></select></label>
    <label>Resultado<select name="value"><option value="accesible">Accesible</option><option value="no_accesible">No accesible</option><option value="anomalia">Anomalía</option></select></label>`)}</section>
    <section id="incidencias"><h2>Incidencias</h2><form class="report-filters" method="get">
    <select name="estado" aria-label="Estado"><option value="">Todos los estados</option><option value="activo">Activas</option>
    <option value="resuelto">Resueltas</option><option value="revision">En revisión</option></select>
    <select name="servicio" aria-label="Servicio"><option value="">Todos los servicios</option>
    ${services.map(key=>`<option value="${key}">${h(serviceDetails[key].label)}</option>`).join("")}</select><button>Filtrar</button></form>
    ${data.reports.map(reportRow).join("") || "<p>Sin incidencias en esta vista.</p>"}</section>
    <section id="identificadores"><h2>Identificadores seudónimos</h2>
    ${data.actors.map(actor => actorRow(actor, policy)).join("") || "<p>Sin participaciones registradas.</p>"}</section>
    <section id="politica" class="policy-controls"><h2>Política y protección</h2>
    <p>${policy.protection_until && Date.parse(policy.protection_until) > Date.now() ? `Protección hasta ${h(time(policy.protection_until))}` : "Protección reforzada inactiva"}</p>
    ${changeForm("protect", "", "Activar durante 30 minutos")}${changeForm("relax", "", "Desactivar")}
    ${changeForm("automatic", "", "Guardar activación automática", `<label>Automática<select name="value"><option value="false" ${policy.protect_automatically ? "" : "selected"}>No</option><option value="true" ${policy.protect_automatically ? "selected" : ""}>Sí</option></select></label>`)}
    ${fields}</section>
    <section><h2>Dominios oficiales</h2>${domains}
    ${changeForm("authorize_domain", "", "Autorizar dominio", '<label>Dominio<input name="target" maxlength="253" required></label>')}
    ${changeForm("retire_domain", "", "Retirar dominio", '<label>Dominio<input name="target" maxlength="253" required></label>')}</section>
    <section id="auditoria"><h2>Alertas y auditoría</h2>
    ${data.signals.map(signal=>`<p>${h(time(signal.bucket))} · ${h(signal.kind)} · ${signal.hits}</p>`).join("") || "<p>Sin señales recientes.</p>"}
    ${data.audit.map(item=>`<details class="item"><summary>${h(time(item.happened_at))} · ${h(item.event)}</summary>
    <p>${h(item.reference)} · ${h(item.reason)}</p><pre>${h(JSON.stringify(item.detail,null,2))}</pre></details>`).join("") || "<p>Sin decisiones registradas.</p>"}</section>`);
}
