import { spawn } from "node:child_process";
import { link, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";

function tool(name, args, { env = process.env, pipes = false } = {}) {
  const child = spawn(name, args, { env, stdio: pipes ? ["pipe", "pipe", "ignore"] : "ignore", windowsHide: true });
  const done = new Promise((ok, fail) => {
    child.once("error", () => fail(new Error(`No se pudo ejecutar ${name}.`)));
    child.once("close", code => code === 0 ? ok() : fail(new Error(`${name} terminó con código ${code ?? "interrumpido"}.`)));
  });
  return { child, done };
}

async function stdout(process) {
  process.child.stdin.end();
  const read = async () => {
    let output = "";
    for await (const chunk of process.child.stdout) output += chunk;
    return output;
  };
  const [output] = await Promise.all([read(), process.done]);
  return output;
}

async function staging(directory, work) {
  const temporary = await mkdtemp(join(resolve(directory), ".arrakis-"));
  try {
    return await work(temporary);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

async function backup(destination, recipients) {
  if (!process.env.PGSERVICE || !process.env.PGSERVICEFILE || !process.env.PGPASSFILE) {
    throw new Error("Configura PGSERVICE, PGSERVICEFILE y PGPASSFILE antes de crear la copia.");
  }
  return staging(destination, async temporary => {
    const encrypted = join(temporary, "backup.dump.age");
    const dump = tool("pg_dump", ["--no-password", "--format=custom", "--no-owner", "--lock-wait-timeout=15s",
      "--schema=public", "--schema=informa_private",
      "--exclude-table-data=informa_private.arrakis_operators",
      "--exclude-table-data=informa_private.arrakis_redeemed"], { pipes: true, env: { ...process.env, PGCONNECT_TIMEOUT: "15" } });
    const cipher = tool("age", ["--recipients-file", resolve(recipients), "--output", encrypted], { pipes: true });
    dump.child.stdin.end();
    try {
      await Promise.all([dump.done, cipher.done, pipeline(dump.child.stdout, cipher.child.stdin)]);
    } catch (error) {
      dump.child.kill();
      cipher.child.kill();
      await Promise.allSettled([dump.done, cipher.done]);
      throw error;
    }
    const filename = `informa-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.dump.age`;
    await link(encrypted, join(resolve(destination), filename));
    console.log(`Copia cifrada guardada: ${filename}`);
  });
}

async function restore(action, input, identity, scratch, database, port, user) {
  if (action === "restore-local" &&
      (!/^arrakis_restore_[a-z0-9_]{1,34}$/.test(database ?? "") || !/^\d{1,5}$/.test(port ?? "") ||
        Number(port) < 1 || Number(port) > 65535 || !/^[a-zA-Z0-9_]{1,63}$/.test(user ?? ""))) {
    throw new Error("Usa una base local nueva llamada arrakis_restore_*, un puerto local y un usuario explícito.");
  }
  return staging(scratch, async temporary => {
    const archive = join(temporary, "backup.dump");
    await tool("age", ["--decrypt", "--identity", resolve(identity), "--output", archive, resolve(input)]).done;
    const contents = await stdout(tool("pg_restore", ["--list", archive], { pipes: true }));
    if (action === "verify") {
      console.log("El archivo se descifró y PostgreSQL pudo leer su índice.");
      return;
    }
    const env = { ...process.env };
    for (const name of ["PGSERVICE", "PGSERVICEFILE", "PGHOSTADDR", "PGOPTIONS", "PGTARGETSESSIONATTRS"]) delete env[name];
    const connection = ["--host=127.0.0.1", `--port=${port}`, `--username=${user}`, `--dbname=${database}`, "--no-password"];
    // Require a clean application schema. Supabase platform dependencies are provisioned separately.
    const empty = tool("psql", [...connection, "--no-psqlrc", "--tuples-only", "--no-align", "--command",
      "select not exists(select 1 from pg_namespace where nspname='informa_private') and not exists(select 1 from pg_tables where schemaname='public');"], { env, pipes: true });
    if ((await stdout(empty)).trim() !== "t") throw new Error("La base de destino ya contiene datos de la aplicación.");
    // PostgreSQL creates public with the database. Keep its ACL and every archive object.
    const restoreList = join(temporary, "restore.list");
    await writeFile(restoreList, contents.replace(/^(\d+; \d+ \d+ SCHEMA - public\s+.*)$/gm, "; $1"), { mode: 0o600 });
    await tool("pg_restore", [...connection, "--single-transaction", "--exit-on-error", "--no-owner",
      "--use-list", restoreList, archive], { env }).done;
    console.log("Copia restaurada en la base local aislada.");
  });
}

try {
  const [action, ...args] = process.argv.slice(2);
  if (action === "backup" && args.length === 2) {
    if (!(await stat(args[0])).isDirectory()) throw new Error("El destino debe ser un directorio.");
    await backup(...args);
  } else if ((action === "verify" && args.length === 3) || (action === "restore-local" && args.length === 6)) {
    await restore(action, ...args);
  } else {
    throw new Error("Uso: arrakis-backup.mjs backup DIRECTORIO DESTINATARIOS | verify COPIA IDENTIDAD TEMPORAL | restore-local COPIA IDENTIDAD TEMPORAL BASE PUERTO USUARIO");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Falló la operación.");
  process.exitCode = 1;
}
