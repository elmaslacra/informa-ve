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

test("clearing a retired consultation preserves existing browser data", () => {
  const contents = new Map([
    ["informa-ve:snapshot:v1", "old snapshot fixture"],
    ["informa-ve:draft:v1", "old draft fixture"],
  ]);
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source("lib/continuity.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, localStorage: { removeItem: key => contents.delete(key) } });
  exports.removeSavedConsultation();
  assert.deepEqual([...contents], [["informa-ve:draft:v1", "old draft fixture"]]);
});
