import assert from "node:assert/strict";
import test from "node:test";
import { isOffline, startupIssue, startupRequest } from "../src/startup/startup-state.ts";

test("unreported reachability is different from a confirmed offline connection", () => {
  assert.equal(isOffline({}), false);
  assert.equal(isOffline({ isConnected: true }), false);
  assert.equal(isOffline({ isConnected: false }), true);
  assert.equal(isOffline({ isConnected: true, isInternetReachable: false }), true);
  assert.equal(startupIssue(new TypeError("Network request failed")), "connection");
  assert.equal(startupIssue(new TypeError("Network request failed"), true), "offline");
});

test("expired sessions have a dedicated sign-in recovery state", () => {
  assert.equal(startupIssue(Object.assign(new Error("Expired"), { status: 401 })), "session-expired");
  assert.equal(startupIssue(Object.assign(new Error("Service unavailable"), { status: 503 })), "error");
});

test("a timed-out startup aborts the request and a fresh retry can return real data", async () => {
  const original = new AbortController();
  let requestSignal;
  await assert.rejects(startupRequest(original.signal, (signal) => {
    requestSignal = signal;
    return new Promise(() => {});
  }, 1), (error) => startupIssue(error) === "timeout");
  assert.equal(requestSignal.aborted, true);
  assert.equal(original.signal.aborted, false);
  assert.deepEqual(await startupRequest(original.signal, async () => ({ ready: true })), { ready: true });
});

test("leaving startup cancels the in-flight request even while its token is pending", async () => {
  const navigation = new AbortController();
  let requestSignal;
  const pending = startupRequest(navigation.signal, (signal) => {
    requestSignal = signal;
    return new Promise(() => {});
  });
  navigation.abort(new Error("Left startup"));
  await assert.rejects(pending, /Left startup/);
  assert.equal(requestSignal.aborted, true);
});
