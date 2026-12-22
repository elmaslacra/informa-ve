import { isolatedEnvironment } from "./server-environment";

const testSite = /^(?:1x0{20}AA|2x0{20}AB|1x0{20}BB|2x0{20}BB|3x0{20}FF)$/;
const testSecret = /^[123]x0{31}AA$/;

function configuration() {
  const site = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!site || !secret) return null;
  const mode = process.env.TURNSTILE_MODE;
  if (mode === "isolated-test" && isolatedEnvironment() && testSite.test(site) && testSecret.test(secret)) {
    return { secret, test: true, hosts: [] };
  }
  const hosts = (process.env.TURNSTILE_HOSTNAMES ?? "").toLowerCase().split(",").map(host => host.trim()).filter(Boolean);
  if (mode !== "managed" || testSite.test(site) || testSecret.test(secret) || !hosts.length) return null;
  return { secret, test: false, hosts };
}

export function turnstileStatus() {
  const config = configuration();
  return !config ? "Pendiente de conexión o configuración" : config.test ? "Configurado con claves de prueba" : "Claves configuradas, verificación en cada operación";
}

type Result = "verified" | "verified-test" | "rejected" | "unavailable";

export async function verifyTurnstile(token: unknown, action: string, requestHost: string): Promise<Result> {
  const config = configuration();
  if (!config || (!config.test && !config.hosts.includes(requestHost.toLowerCase()))) return "unavailable";
  if (typeof token !== "string" || !token || token.length > 2048) return "rejected";
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: config.secret, response: token }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!response.ok) return "unavailable";
    const result = await response.json();
    if (result.success !== true) return "rejected";
    if (config.test) return result.hostname === "example.com" ? "verified-test" : "rejected";
    return result.hostname === requestHost.toLowerCase() && result.action === action ? "verified" : "rejected";
  } catch {
    return "unavailable";
  }
}
