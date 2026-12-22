import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import sharp from "sharp";

const temp = mkdtempSync(join(process.cwd(), "node_modules", ".arrakis-test-"));
const require = createRequire(import.meta.url);
const actualFetch = globalThis.fetch;
try {
  execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "--target", "es2022", "--module", "commonjs",
    "--skipLibCheck", "--esModuleInterop", "--outDir", temp, "lib/turnstile-server.ts", "lib/complaint-images.ts"]);
  const { verifyTurnstile } = require(join(temp, "turnstile-server.js"));
  const { sanitizeComplaintPhoto } = require(join(temp, "complaint-images.js"));
  process.env.NODE_ENV = "test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://sycyxsakxmecnsuxdzjk.supabase.co";
  process.env.VERCEL_ENV = "preview";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
  process.env.TURNSTILE_MODE = "isolated-test";
  const dummy = "XXXX.DUMMY.TOKEN.XXXX";
  for (const [prefix, outcome] of [["1","verified-test"],["2","rejected"],["3","rejected"]]) {
    process.env.TURNSTILE_SECRET_KEY = prefix + "x0000000000000000000000000000000AA";
    assert.equal(await verifyTurnstile(dummy, "report", "localhost"), outcome);
  }
  process.env.VERCEL_ENV = "production";
  assert.equal(await verifyTurnstile(dummy, "report", "localhost"), "unavailable");
  process.env.TURNSTILE_MODE = "managed";
  process.env.TURNSTILE_HOSTNAMES = "informa.example";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "fixture-site";
  process.env.TURNSTILE_SECRET_KEY = "fixture-secret";
  globalThis.fetch = async (_url, init) => {
    assert.equal(init.body.has("remoteip"), false);
    return Response.json({ success: true, hostname: "informa.example", action: "report" });
  };
  assert.equal(await verifyTurnstile("fixture", "report", "informa.example"), "verified");
  assert.equal(await verifyTurnstile("fixture", "confirm", "informa.example"), "rejected");
  assert.equal(await verifyTurnstile("fixture", "report", "another.example"), "unavailable");
  globalThis.fetch = async () => { throw new Error("Network fixture"); };
  assert.equal(await verifyTurnstile("fixture", "report", "informa.example"), "unavailable");

  const source = await sharp({ create: { width: 1400, height: 100, channels: 3, background: "blue" } })
    .withExif({ IFD0: { Artist: "test-exif" } }).jpeg().toBuffer();
  const output = await sanitizeComplaintPhoto(new File([source], "fixture.jpg", { type: "image/jpeg" }));
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 1280);
  assert.equal(metadata.exif, undefined);
  await assert.rejects(() => sanitizeComplaintPhoto(new File(["<svg/>"], "fixture.jpg")), RangeError);
  console.log("Siteverify oficial: aceptación, rechazo y token ya usado. Producción rechaza claves de prueba. Verificados hostname, acción, privacidad y saneamiento de imágenes.");
} finally {
  globalThis.fetch = actualFetch;
  rmSync(temp, { recursive: true, force: true });
}
