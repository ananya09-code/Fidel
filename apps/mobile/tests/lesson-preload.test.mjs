import assert from "node:assert/strict";
import test from "node:test";
import { createClipBuffer, wifiAvailable } from "../src/lesson/lesson-preload.ts";

test("only connected Wi-Fi allows speculative requests", () => {
  assert.equal(wifiAvailable({ type: "WIFI", isConnected: true }), true);
  assert.equal(wifiAvailable({ type: "CELLULAR", isConnected: true }), false);
  assert.equal(wifiAvailable({ type: "WIFI", isConnected: true, isInternetReachable: false }), false);
  assert.equal(wifiAvailable({}), false);
});

const tick = () => new Promise(resolve => setImmediate(resolve));

test("rapid changes discard skipped clips and release a pending clip before loading another", async () => {
  const events = [];
  let finish;
  const buffer = createClipBuffer(async url => {
    events.push("load " + url);
    if (url === "a") await new Promise(resolve => { finish = resolve; });
  }, async url => { events.push("clear " + url); });
  const leave = buffer("a");
  await tick();
  leave();
  buffer("b")();
  const exit = buffer("c");
  finish();
  await tick();
  exit();
  await tick();
  assert.deepEqual(events, ["load a", "clear a", "load c", "clear c"]);
});
