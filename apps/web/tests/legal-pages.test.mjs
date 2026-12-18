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

test("the app's new-version notice points at the download page and never ahead of it", async () => {
  const latest = JSON.parse(readFileSync(new URL("../public/android/latest.json", import.meta.url), "utf8"));
  const { androidRelease } = await import("../src/lib/android-release.ts");
  assert.equal(latest.url, "https://fidelapp.et/download");
  assert.ok(latest.versionCode <= androidRelease.versionCode);
  // Announce a build only once the page can actually hand it out.
  if (latest.versionCode === androidRelease.versionCode) assert.match(androidRelease.apkUrl, /^https:\/\//);
});
