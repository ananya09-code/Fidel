import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { realpathSync } from "node:fs";
import { test } from "node:test";
import { accountLinks, clerkHost, wantsClerkForm } from "../src/lib/clerk-assets.ts";

const key = `pk_live_${btoa("clerk.example.test$")}`;

test("the early Clerk download is the same file the installed SDK asks for", () => {
  const sdk = createRequire(realpathSync(new URL("../node_modules/@clerk/tanstack-react-start/package.json", import.meta.url)));
  const { clerkJSScriptUrl, clerkUIScriptUrl } = sdk("@clerk/shared/loadClerkJsScript");
  const preloads = options => accountLinks(options, key, "").filter(link => link.rel === "preload").map(link => link.href);
  assert.deepEqual(preloads(), [clerkJSScriptUrl({ publishableKey: key })]);
  assert.deepEqual(preloads({ form: true }), [clerkJSScriptUrl({ publishableKey: key }), clerkUIScriptUrl({ publishableKey: key })]);
});

test("head links name only the Clerk and API hosts, and survive missing settings", () => {
  assert.deepEqual(accountLinks({}, key, "https://api.example.test/base").map(link => new URL(link.href).origin),
    ["https://clerk.example.test", "https://clerk.example.test", "https://api.example.test"]);
  assert.deepEqual(accountLinks({}, undefined, undefined), []);
  assert.deepEqual(accountLinks({}, "not a key", ""), []);
  assert.equal(clerkHost(`pk_live_${btoa("bad host/$")}`), undefined);
});

test("only sign-in pages and signed-out landing visits download Clerk's form", () => {
  for (const path of ["/sign-in", "/sign-up", "/sign-in/factor-one", "/Sign-In"]) assert.equal(wantsClerkForm(path, "__client_uat=1"), true, path);
  assert.equal(wantsClerkForm("/", ""), true);
  assert.equal(wantsClerkForm("/", "__client_uat=1734000000"), false);
  for (const path of ["/Home", "/Learn/om-greetings", "/onboarding", "/privacy", "/sign-inside"]) assert.equal(wantsClerkForm(path, ""), false, path);
});
