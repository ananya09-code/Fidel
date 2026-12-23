import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseLatestRelease, remindAfterMs, shouldOfferRelease } from "../src/notifications/new-version-plan.ts";

const release = { versionCode: 12, version: "1.1.0", url: "https://fidelapp.et/download" };

test("only a well-formed announcement that points at fidelapp.et is accepted", () => {
  assert.deepEqual(parseLatestRelease({ ...release, notes: "Faster lessons" }), { ...release, notes: "Faster lessons" });
  assert.equal(parseLatestRelease({ ...release, url: "https://example.com/fidel.apk" }), undefined);
  assert.equal(parseLatestRelease({ ...release, versionCode: "12" }), undefined);
  assert.equal(parseLatestRelease(null), undefined);
});

test("a newer build is offered, and Later waits a day for the same version", () => {
  const now = 1_000_000_000;
  assert.equal(shouldOfferRelease(release, 11, undefined, now), true);
  assert.equal(shouldOfferRelease(release, 12, undefined, now), false);
  assert.equal(shouldOfferRelease(release, 13, undefined, now), false);
  assert.equal(shouldOfferRelease(release, Number.NaN, undefined, now), false);
  assert.equal(shouldOfferRelease(release, 11, { versionCode: 12, at: now - 1000 }, now), false);
  assert.equal(shouldOfferRelease(release, 11, { versionCode: 12, at: now - remindAfterMs }, now), true);
  assert.equal(shouldOfferRelease(release, 11, { versionCode: 11, at: now }, now), true);
});

test("the published announcement matches the current build, so nobody is nagged today", () => {
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
  const published = parseLatestRelease(JSON.parse(readFileSync(new URL("../../web/public/android/latest.json", import.meta.url), "utf8")));
  assert.ok(published);
  assert.ok(published.versionCode <= app.android.versionCode);
});
