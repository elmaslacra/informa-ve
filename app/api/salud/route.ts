import { keyHeaders, supabaseOrigin } from "../../../lib/server-environment";

export async function GET() {
  const origin = supabaseOrigin();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let database = "sin_configurar";
  if (origin && key) {
    try {
      const result = await fetch(new URL("/rest/v1/reports?select=id&limit=1", origin), {
        headers: keyHeaders(key), cache: "no-store", signal: AbortSignal.timeout(3500),
      });
      database = result.ok ? "accesible" : "no_disponible";
    } catch {
      database = "no_disponible";
    }
  }
  return Response.json({ web: "accesible", database, checkedAt: new Date().toISOString() }, {
    status: database === "accesible" ? 200 : 503, headers: { "Cache-Control": "no-store" },
  });
}
