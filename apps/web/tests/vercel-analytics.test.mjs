import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("Vercel analytics skips private routes and strips query strings", async () => {
  const lib = stripTypeScriptTypes(read("../src/lib/analytics.ts"));
  const { analyticsAllowed } = await import("data:text/javascript;base64," + Buffer.from(lib).toString("base64"));
  globalThis.__analyticsAllowed = analyticsAllowed;
  const source = read("../src/components/analytics/VercelWebAnalytics.tsx")
    .replace(/^import .*$/gm, "")
    .replace(/export function VercelWebAnalytics[\s\S]*$/, "")
    .replaceAll("analyticsAllowed(", "globalThis.__analyticsAllowed(");
  const { vercelBeforeSend } = await import("data:text/javascript;base64," + Buffer.from(stripTypeScriptTypes(source)).toString("base64"));
  assert.deepEqual(vercelBeforeSend({ type: "pageview", url: "https://fidelapp.et/Home?token=secret#code" }), { type: "pageview", url: "https://fidelapp.et/Home" });
  for (const path of ["/admin/audio-review", "/sign-in", "/sign-up/verify", "/sso-callback"]) assert.equal(vercelBeforeSend({ type: "pageview", url: "https://fidelapp.et" + path }), null);
  assert.equal(vercelBeforeSend({ type: "event", url: "not a url" }), null);
  delete globalThis.__analyticsAllowed;
});

test("Vercel analytics stays out of src/lib, which the mobile app shares", () => {
  assert.match(read("../src/routes/__root.tsx"), /<VercelWebAnalytics \/>/);
  const libDir = new URL("../src/lib/", import.meta.url);
  const files = readdirSync(libDir, { recursive: true }).filter((file) => /\.tsx?$/.test(file));
  for (const file of files) assert.doesNotMatch(readFileSync(new URL(file, libDir), "utf8"), /@vercel\/analytics/, file);
});
