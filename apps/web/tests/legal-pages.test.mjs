import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const pages = ["privacy", "terms", "delete-account"];

test("policy pages exist, are public, and are listed for search engines", () => {
  const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  for (const page of pages) {
    assert.ok(existsSync(new URL(`../src/routes/${page}.tsx`, import.meta.url)), page);
    assert.match(sitemap, new RegExp(`https://fidelapp.et/${page}<`));
  }
});

test("the landing footer links to every policy page", () => {
  const landing = readFileSync(new URL("../src/components/landing-ui/EditorialLanding.tsx", import.meta.url), "utf8");
  for (const page of pages) assert.match(landing, new RegExp(`to="/${page}"`));
});
