import type { Metadata } from "next";
import Link from "next/link";
import { keyHeaders, supabaseOrigin } from "../../lib/server-environment";

export const metadata: Metadata = { title: "Dominios oficiales · Informa VE" };

async function domains(): Promise<string[] | null> {
  const origin = supabaseOrigin();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!origin || !key) return null;
  try {
    const response = await fetch(new URL("/rest/v1/informa_domains?select=hostname&order=hostname.asc", origin), {
      headers: keyHeaders(key), cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const rows: { hostname: string }[] = await response.json();
    return rows.map(({ hostname }) => hostname);
  } catch {
    return null;
  }
}

export default async function OfficialDomainsPage() {
  const hosts = await domains();
  return (
    <main className="history-page">
      <Link href="/" className="history-back">← Volver al mapa</Link>
      <header className="history-header"><h1>Dominios oficiales</h1></header>
      <article className="history-card">
        <p>Usa las direcciones verificadas en esta lista. Un sitio ajeno a la lista carece de autorización de Informa VE. Para calificar una suplantación hay que examinar el caso.</p>
        {hosts === null
          ? <p role="status">No se pudo consultar la lista completa. La dirección principal conocida es <a href="https://informa-ve.vercel.app/">informa-ve.vercel.app</a>.</p>
          : <ul>{hosts.map(hostname => <li key={hostname}><a href={`https://${hostname}/`}>{hostname}</a></li>)}</ul>}
      </article>
    </main>
  );
}
