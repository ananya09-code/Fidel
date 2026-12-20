import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as zod from "zod";

const source = readFileSync(new URL("../src/lib/api/words.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

test("web and mobile choose the same daily word with legacy and compact responses", async () => {
  const client = {};
  const words = ["one", "two", "three"].map(id => ({ id, audio: { available: true, url: id } }));
  const signal = new AbortController().signal;
  let mode = "legacy";
  let selected;
  function apiFetch(path, _, init) {
    const query = new URL(path, "https://example.test").searchParams;
    assert.equal(query.get("language_code"), "ti");
    assert.equal(query.get("audio_available"), "true");
    assert.equal(query.get("page_size"), "100");
    assert.match(query.get("daily_key"), /^\d{8}$/);
    assert.equal(init.signal, signal);
    selected = words[Number(query.get("daily_key")) % words.length];
    if (mode === "compact") return { data: [selected] };
    if (mode === "empty") return { data: [] };
    return { data: [{ audio: { available: false, url: null } }, ...words] };
  }
  new Function("require", "exports", compiled)(name => name === "zod" ? zod : { apiFetch }, client);
  for (mode of ["legacy", "compact", "empty"]) {
    const result = await client.getDailyWord("ti", signal);
    assert.equal(result, mode === "empty" ? null : selected);
  }
});
