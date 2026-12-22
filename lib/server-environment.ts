const testOrigin = "https://sycyxsakxmecnsuxdzjk.supabase.co";

export function supabaseOrigin(): string | null {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = process.env.NODE_ENV !== "production" && ["127.0.0.1", "localhost"].includes(url.hostname);
    if (!local && (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co"))) return null;
    if (process.env.VERCEL_ENV === "preview" && url.origin !== testOrigin) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function isolatedEnvironment(): boolean {
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    return process.env.VERCEL_ENV === "preview" && supabaseOrigin() === testOrigin;
  }
  return (process.env.NODE_ENV !== "production" && supabaseOrigin() === testOrigin) || process.env.NODE_ENV === "test";
}

export function keyHeaders(key: string) {
  return { apikey: key, ...(key.split(".").length === 3 ? { Authorization: `Bearer ${key}` } : {}) };
}

export async function boundedBytes(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) throw new RangeError();
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new RangeError();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function boundedText(request: Request, limit: number): Promise<string> {
  return new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request, limit));
}

export function rpcRequest(origin: string, operation: string, args: Record<string, unknown>, key: string, token?: string) {
  return fetch(new URL(`/rest/v1/rpc/${operation}`, origin), {
    method: "POST",
    headers: { ...keyHeaders(key), ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
}
