import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { isolatedEnvironment, rpcRequest, supabaseOrigin } from "./server-environment";

export const sessionCookie = "__Host-informa-arrakis";

export function credentials() {
  const origin = supabaseOrigin();
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const service = process.env.INFORMA_SUPABASE_SERVICE_KEY;
  if (!origin || !publishable || !service) return null;
  return { origin, publishable, service };
}

export function acceptsPrivatePath(segment: string): boolean {
  const secret = process.env.ARRAKIS_PATH_TOKEN;
  if (!isolatedEnvironment() || !secret || !/^[a-f0-9]{64}$/.test(secret) ||
    !/^proyecto-arrakis-[a-f0-9]{64}$/.test(segment)) return false;
  return timingSafeEqual(Buffer.from(segment.slice("proyecto-arrakis-".length)), Buffer.from(secret));
}

export function authClient(keys: NonNullable<ReturnType<typeof credentials>>) {
  return createClient(keys.origin, keys.publishable, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(7000), cache: "no-store" }) },
  });
}

export async function operatorLogin(
  keys: NonNullable<ReturnType<typeof credentials>>, form: URLSearchParams,
): Promise<string | null> {
  const email = form.get("email");
  const password = form.get("password");
  const code = form.get("code");
  if (!email || email.length > 254 || !password || password.length > 180 || !/^\d{6}$/.test(code ?? "")) return null;
  const auth = authClient(keys).auth;
  const signin = await auth.signInWithPassword({ email, password });
  const session = signin.data.session;
  if (signin.error || !session) return null;
  const allowed = await rpcRequest(keys.origin, "arrakis_operator_ready", {}, keys.publishable, session.access_token);
  if (!allowed.ok || await allowed.json() !== true) return null;
  const factors = await auth.mfa.listFactors();
  const factor = factors.data?.totp.find(item => item.status === "verified");
  if (!factor) return null;
  const challenge = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: code! });
  return challenge.error ? null : challenge.data.access_token;
}

export function cookieToken(cookie: string | null): string | undefined {
  const value = cookie?.split(";").map(item => item.trim()).find(item => item.startsWith(sessionCookie + "="))?.slice(sessionCookie.length+1);
  return value && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value) && value.length < 3800 ? value : undefined;
}
