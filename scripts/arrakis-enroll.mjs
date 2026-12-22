import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (origin !== "https://sycyxsakxmecnsuxdzjk.supabase.co" || !key || !process.stdin.isTTY) {
  console.error("Usa una terminal interactiva y configura la URL y la clave publicable de Informa VE Pruebas.");
  process.exitCode = 1;
} else {
  let mute = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!mute) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  let server;
  try {
    const email = await reader.question("Correo de operador: ");
    process.stdout.write("Contraseña (oculta): ");
    mute = true;
    const password = await reader.question("");
    mute = false;
    process.stdout.write("\n");
    const client = createClient(origin, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    if ((await client.auth.signInWithPassword({ email, password })).error) throw new Error();
    const allowed = await client.rpc("arrakis_operator_ready");
    if (allowed.error || allowed.data !== true) throw new Error();
    const factors = await client.auth.mfa.listFactors();
    if (factors.error || factors.data.totp.some(factor => factor.status === "verified")) throw new Error();
    const enrollment = await client.auth.mfa.enroll({ factorType: "totp", issuer: "Informa VE" });
    if (enrollment.error || !enrollment.data.totp.qr_code.startsWith("data:image/")) throw new Error();
    const path = "/" + randomBytes(24).toString("hex");
    const qr = enrollment.data.totp.qr_code.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    server = createServer((request, response) => {
      if (request.url !== path || request.method !== "GET") return response.writeHead(404).end();
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; img-src data:; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
      });
      response.end(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Configurar segundo factor</title>
        <h1>Escanea el código con tu autenticador</h1><p>Vuelve a la terminal para introducir el código de seis dígitos.</p><img src="${qr}" alt="Código QR de configuración"></html>`);
    });
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    console.log(`Abre este enlace temporal en tu propio navegador: http://127.0.0.1:${server.address().port}${path}`);
    const code = await reader.question("Código de seis dígitos: ", { signal: AbortSignal.timeout(180000) });
    if (!/^\d{6}$/.test(code) || (await client.auth.mfa.challengeAndVerify({ factorId: enrollment.data.id, code })).error) throw new Error();
    await client.auth.signOut();
    console.log("Segundo factor verificado. Cierra la pestaña temporal.");
  } catch {
    console.error("No se completó el enrolamiento. Comprueba la invitación, la autorización previa, las credenciales y el código.");
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    reader.close();
  }
}
