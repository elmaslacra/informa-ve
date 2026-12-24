import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const origin = "https://informa.example";
const offlinePage = "/informa-offline.html";
const offlineScript = "/informa-offline.js";

function worker(fetch) {
  const handlers = {};
  const assets = [];
  const removed = [];
  const cache = {
    addAll: async requests => assets.push(...requests),
    match: async path => path === offlinePage ? new Response("fallback") : undefined,
  };
  vm.runInNewContext(source("public/informa-sw.js"), {
    self: { addEventListener: (key, fn) => { handlers[key] = fn; }, location: { origin }, clients: { claim: async () => {} } },
    caches: {
      open: async () => cache, keys: async () => ["informa-offline-v1", "informa-offline-v2", "unrelated"],
      delete: async key => removed.push(key),
    },
    URL, Request, Response, fetch,
  });
  function waitUntil(event) {
    let task;
    handlers[event]({ waitUntil: promise => { task = promise; } });
    return task;
  }
  return {
    assets, removed,
    install: () => waitUntil("install"),
    activate: () => waitUntil("activate"),
    fetch(path, method = "GET", mode = "navigate") {
      let answered;
      handlers.fetch({ request: { url: new URL(path, origin).href, method, mode }, respondWith: promise => { answered = promise; } });
      return answered;
    },
  };
}

test("the worker caches only the offline page and its script", async () => {
  const app = worker(fetch);
  await app.install();
  await app.activate();
  assert.deepEqual(app.assets.map(request => request.url), [origin + offlinePage, origin + offlineScript]);
  assert.ok(app.assets.every(request => request.redirect === "error"));
  assert.deepEqual(app.removed, ["informa-offline-v1"]);
});

test("offline navigation never intercepts administrative routes, APIs or publication", async () => {
  const app = worker(async () => { throw new Error("offline"); });
  assert.equal(await (await app.fetch("/")).text(), "fallback");
  assert.equal(await (await app.fetch("/historial")).text(), "fallback");
  for (const path of ["/admin", "/arrakis", "/api/incidencias", "/historial/privado", "https://maps.example/tile"]) {
    assert.equal(app.fetch(path), undefined);
  }
  assert.equal(app.fetch("/", "POST"), undefined);
  assert.equal(app.fetch("/historial", "GET", "cors"), undefined);
});

test("the online response is preserved even if it is unauthorized or a server error", async () => {
  for (const status of [200, 401, 403, 503]) {
    const app = worker(async () => new Response("origin", { status }));
    const response = await app.fetch("/historial");
    assert.equal(response.status, status);
    assert.equal(await response.text(), "origin");
  }
});

function memory() {
  const contents = new Map();
  return {
    contents,
    getItem: key => contents.get(key) ?? null,
    setItem: (key, value) => contents.set(key, value),
    removeItem: key => contents.delete(key),
  };
}

function drafts(localStorage) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source("lib/continuity.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, localStorage, require: () => ({ services: ["luz"], serviceDetails: { luz: { label: "Electricidad" } } }) });
  return exports;
}

test("only the chosen draft is cleared and old drafts expire", () => {
  const storage = memory();
  const app = drafts(storage);
  const draft = { id: "4460d4dd-ba8d-4c27-8374-8e915de31a36", savedAt: new Date().toISOString(),
    service: "luz", location: { lat: 10.48, lon: -66.9 }, title: "", sector: "Sector A", description: "", outageTime: "" };
  assert.equal(app.saveDraft(draft), true);
  assert.equal(app.readDraft().sector, "Sector A");
  assert.equal(app.discardDraft({ ...draft, savedAt: "different version" }), false);
  assert.equal(app.discardDraft(draft), true);
  app.saveDraft({ ...draft, savedAt: new Date(Date.now() - 49 * 60 * 60 * 1000).toISOString() });
  assert.equal(app.readDraft(), null);
  assert.equal(storage.contents.size, 0);
});

test("a snapshot stores only public summary fields and up to 100 active rows", () => {
  const storage = memory();
  const app = drafts(storage);
  const report = { status: "activo", service: "luz", sector: "Sector A", municipality: "Libertador",
    state: "Distrito Capital", hour: "12:00", description: "Not cached", lat: 10.48, lon: -66.9, id: "Not cached" };
  assert.equal(app.saveSnapshot([ { ...report, status: "resuelto" }, ...Array(101).fill(report) ], new Date().toISOString()), true);
  const snapshot = JSON.parse([...storage.contents.values()][0]);
  assert.equal(snapshot.rows.length, 100);
  assert.deepEqual(Object.keys(snapshot.rows[0]), ["service", "sector", "municipality", "state", "hour"]);
  assert.equal(app.saveSnapshot([], new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString()), false);
});

test("the offline view labels the timestamp, renders report text and can erase the snapshot", () => {
  const storage = memory();
  const app = drafts(storage);
  app.saveSnapshot([{ status: "activo", service: "luz", sector: "<b>Sector A</b>",
    municipality: "Libertador", state: "Distrito Capital", hour: "12:00" }], new Date().toISOString());
  const elements = new Map();
  const clicks = {};
  const element = () => ({
    textContent: "", children: [], hidden: true,
    append(item) { this.children.push(item); },
    replaceChildren() { this.children = []; },
    get childElementCount() { return this.children.length; },
    addEventListener(name, callback) { clicks[name] = callback; },
  });
  vm.runInNewContext(source("public/informa-offline.js"), {
    localStorage: storage,
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      createElement: element,
    },
  });
  assert.match(elements.get("snapshot-status").textContent, /hora de Venezuela\)\./);
  assert.match(elements.get("snapshot-status").textContent, /\d{2}:\d{2} \(hora de Venezuela\)\./);
  assert.match(elements.get("snapshot-list").children[0].textContent, /<b>Sector A<\/b>/);
  clicks.click();
  assert.equal(storage.contents.size, 0);
  assert.equal(elements.get("snapshot-list").childElementCount, 0);
});
