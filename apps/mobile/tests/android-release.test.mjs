import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { planRelease, writeAppJson, writeLatest, writePage } from "../scripts/android-release.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const appJson = read("../app.json");
const latestJson = read("../../web/public/android/latest.json");
const page = read("../../web/src/lib/android-release.ts");
const files = { appJson, latestJson, page };
const url = "https://github.com/ananya09-code/Fidel/releases/download/android-1.0.0-999/fidel-1.0.0-999.apk";

test("the next build number is above the app, the page and the notice", () => {
  const code = JSON.parse(appJson).expo.android.versionCode;
  const plan = planRelease({ ...files, latestJson: JSON.stringify({ versionCode: code + 5 }), notes: " New\n words " });
  assert.equal(plan.versionCode, code + 6);
  assert.equal(plan.version, JSON.parse(appJson).expo.version);
  assert.equal(plan.notes, "New words");
});

test("bad versions and empty notes are refused", () => {
  for (const version of ["2", "1.0", "0.9.9", '1.0.1"']) assert.throws(() => planRelease({ ...files, version, notes: "x" }));
  for (const notes of [undefined, "  ", "x".repeat(301)]) assert.throws(() => planRelease({ ...files, notes }));
});

test("a release changes only the version fields, the link and the size", () => {
  const release = { version: "1.2.0", versionCode: 999, url, bytes: 83456780, notes: 'Say "hello" & $1' };
  const app = JSON.parse(writeAppJson(appJson, release));
  const expected = JSON.parse(appJson);
  expected.expo.version = "1.2.0";
  expected.expo.android.versionCode = 999;
  assert.deepEqual(app, expected);

  const next = writePage(page, release);
  assert.match(next, /apkSize: "83 MB"/);
  assert.ok(next.includes(`apkUrl: "${url}"`));
  assert.equal(next.split("\n").length, page.split("\n").length);
  assert.deepEqual(JSON.parse(writeLatest(release)), { versionCode: 999, version: "1.2.0", url: "https://fidelapp.et/download", notes: release.notes });
});

test("the page never goes back to an older build or to an unexpected link", () => {
  const release = { version: "1.0.0", versionCode: 999, url, bytes: 1 };
  assert.throws(() => writePage(page, { ...release, versionCode: 1 }));
  assert.throws(() => writePage(page, { ...release, url: "https://example.com/fidel.apk" }));
  assert.throws(() => writePage(page, { ...release, bytes: 0 }));
});
