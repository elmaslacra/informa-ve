import { acceptsPrivatePath, cookieToken, credentials, operatorLogin, sessionCookie } from "../../lib/arrakis-auth";
import { getComplaintPhoto } from "../../lib/complaint-images";
import { dashboard, loginForm, type Overview } from "../../lib/arrakis-view";
import { boundedText, rpcRequest } from "../../lib/server-environment";
import { turnstileStatus } from "../../lib/turnstile-server";

const headers = {
  "Cache-Control": "private, no-store",
  // Keep the browser's Origin on form submissions without sending the private path as a referrer.
  "Referrer-Policy": "strict-origin",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
};
const notFound = () => new Response("Not Found", { status: 404, headers });
const html = (content: string) => new Response(content, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
const cookies = (token: string, age: number) => `${sessionCookie}=${token}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=Strict`;
const redirect = (location: string, cookie?: string) => new Response(null, {
  status: 303, headers: { ...headers, Location: location, ...(cookie ? { "Set-Cookie": cookie } : {}) },
});

export async function GET(request: Request, context: RouteContext<"/[operations]">) {
  const { operations } = await context.params;
  const keys = credentials();
  if (!acceptsPrivatePath(operations) || !keys) return notFound();
  const url = new URL(request.url);
  const token = cookieToken(request.headers.get("cookie"));
  if (!token) return url.searchParams.get("acceso") === "1" ? html(loginForm()) : notFound();
  try {
    const photoId = url.searchParams.get("adjunto");
    if (photoId !== null) {
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(photoId)) return notFound();
      const allowed = await rpcRequest(keys.origin, "arrakis_photo_access", { p_report: photoId }, keys.publishable, token);
      if (!allowed.ok || await allowed.json() !== true) return notFound();
      const image = await getComplaintPhoto(keys.origin, keys.service, photoId);
      return image.ok ? new Response(image.body, { headers: { ...headers, "Content-Type": "image/webp" } }) : notFound();
    }
    const result = await rpcRequest(keys.origin, "arrakis_overview", {
      p_status: url.searchParams.get("estado")?.slice(0, 12) || null,
      p_service: url.searchParams.get("servicio")?.slice(0, 8) || null,
    }, keys.publishable, token);
    if (!result.ok) return notFound();
    const data: Overview = await result.json();
    return html(dashboard(data, turnstileStatus(), url.searchParams.get("error") === "1"));
  } catch {
    return notFound();
  }
}

export async function POST(request: Request, context: RouteContext<"/[operations]">) {
  const { operations } = await context.params;
  const keys = credentials();
  if (!acceptsPrivatePath(operations) || !keys || request.headers.get("origin") !== new URL(request.url).origin ||
    request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return notFound();
  const path = `/${operations}`;
  try {
    const form = new URLSearchParams(await boundedText(request, 4096));
    const action = form.get("action");
    if (action === "login") {
      const gate = await rpcRequest(keys.origin, "arrakis_login_gate", {}, keys.service);
      if (!gate.ok || await gate.json() !== true) return notFound();
      const token = await operatorLogin(keys, form).catch(() => null);
      await rpcRequest(keys.origin, "arrakis_signal", { p_kind: token ? "login_accepted" : "login_rejected" }, keys.service).catch(() => null);
      return token ? redirect(path, cookies(token, 900)) : notFound();
    }
    const token = cookieToken(request.headers.get("cookie"));
    if (!token) return notFound();
    if (action === "logout") {
      await fetch(new URL("/auth/v1/logout?scope=local", keys.origin), {
        method: "POST", headers: { apikey: keys.publishable, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(7000),
      }).catch(() => null);
      return redirect(path, cookies("", 0));
    }
    const result = await rpcRequest(keys.origin, "arrakis_manage", {
      p_action: action, p_target: form.get("target")?.trim().toLowerCase() || "",
      p_reason: form.get("reason"), p_value: form.get("value"),
    }, keys.publishable, token);
    if (result.status === 401 || result.status === 403 || result.status === 404) return notFound();
    return redirect(result.ok ? path : path + "?error=1");
  } catch {
    return notFound();
  }
}
