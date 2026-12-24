import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("the retiring worker deletes only the old consultation caches and unregisters", async () => {
  const handlers = {};
  const actions = [];
  vm.runInNewContext(source("public/informa-sw.js"), {
    self: {
      addEventListener: (key, fn) => { handlers[key] = fn; },
      skipWaiting: async () => actions.push("activate"),
      clients: { claim: async () => actions.push("claim") },
      registration: { unregister: async () => actions.push("unregister") },
    },
    caches: {
      keys: async () => ["informa-offline-v1", "informa-offline-v2", "unrelated"],
      delete: async key => actions.push(key),
    },
  });
  const trigger = name => new Promise(resolve => handlers[name]({ waitUntil: resolve }));
  await trigger("install");
  await trigger("activate");
  assert.deepEqual(actions, ["activate", "informa-offline-v1", "informa-offline-v2", "claim", "unregister"]);
  assert.equal(handlers.fetch, undefined);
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
  }).outputText, { exports, localStorage, require: () => ({ services: ["luz"] }) });
  return exports;
}

const draft = { id: "4460d4dd-ba8d-4c27-8374-8e915de31a36", savedAt: new Date().toISOString(),
  service: "luz", location: { lat: 10.48, lon: -66.9 }, title: "", sector: "Sector A", description: "", outageTime: "" };

test("only the chosen draft is cleared and old drafts expire", () => {
  const storage = memory();
  const app = drafts(storage);
  assert.equal(app.saveDraft(draft), true);
  assert.equal(app.readDraft().sector, "Sector A");
  assert.equal(app.discardDraft({ ...draft, savedAt: "different version" }), false);
  assert.equal(app.discardDraft(draft), true);
  app.saveDraft({ ...draft, savedAt: new Date(Date.now() - 49 * 60 * 60 * 1000).toISOString() });
  assert.equal(app.readDraft(), null);
  assert.equal(storage.contents.size, 0);
});

test("clearing a retired consultation preserves the citizen's draft", () => {
  const storage = memory();
  const app = drafts(storage);
  assert.equal(app.saveDraft(draft), true);
  storage.setItem("informa-ve:snapshot:v1", "old snapshot fixture");
  app.removeSavedConsultation();
  assert.equal(storage.getItem("informa-ve:snapshot:v1"), null);
  assert.equal(app.readDraft().id, draft.id);
});
