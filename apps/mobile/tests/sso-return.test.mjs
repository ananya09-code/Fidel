import assert from "node:assert/strict";
import test from "node:test";
import { describeFailure, finishAfterRestart, finishFromReturn, parsePendingSignIn, watchForReturn } from "../src/auth/sso-return.ts";

const redirect = "et.fidelapp.mobile://sso-callback";
const link = `${redirect}?rotating_token_nonce=nonce-1`;

function linking() {
  const listeners = new Set();
  return {
    listeners,
    open: (url) => listeners.forEach((listener) => listener(url)),
    listen: (listener) => { listeners.add(listener); return { remove: () => listeners.delete(listener) }; },
  };
}

test("a return link that arrives after the app is in front is still used", async () => {
  const links = linking();
  const back = watchForReturn(redirect, links.listen);
  const waiting = back.wait(1000);
  links.open("et.fidelapp.mobile://alarm/start");
  links.open(link);
  assert.equal(await waiting, link);
  assert.equal(await back.wait(0), link);
  back.stop();
  assert.equal(links.listeners.size, 0);
});

test("closing the page without finishing gives no link", async () => {
  const back = watchForReturn(redirect, linking().listen);
  assert.equal(await back.wait(5), undefined);
  back.stop();
});

test("finishing from the link signs in an existing account and creates a new one", async () => {
  const calls = [];
  const signUp = { createdSessionId: null, create: async (options) => { calls.push(options); signUp.createdSessionId = "new"; } };
  const signIn = { createdSessionId: null, firstFactorVerification: { status: null },
    reload: async (options) => { calls.push(options); signIn.createdSessionId = "existing"; } };
  assert.equal(await finishFromReturn(link, signIn, signUp), "existing");
  assert.deepEqual(calls, [{ rotatingTokenNonce: "nonce-1" }]);

  const first = { createdSessionId: null, firstFactorVerification: { status: "unverified" },
    reload: async () => { first.firstFactorVerification = { status: "transferable" }; } };
  assert.equal(await finishFromReturn(link, first, signUp), "new");
  assert.deepEqual(calls.at(-1), { transfer: true });
});

test("a sign-in is only resumed for ten minutes and only from a readable record", () => {
  const saved = JSON.stringify({ id: "sia_1", startedAt: 1000 });
  assert.deepEqual(parsePendingSignIn(saved, 2000), { id: "sia_1", startedAt: 1000 });
  assert.equal(parsePendingSignIn(saved, 1000 + 10 * 60_000), undefined);
  for (const bad of [null, "", "{", "null", "{}"]) assert.equal(parsePendingSignIn(bad, 0), undefined);
});

test("a restarted app finishes the sign-in, including a new account, and reports a refusal", async () => {
  const pending = { id: "sia_1", startedAt: 0 };
  const calls = [];
  const answer = (...replies) => async (init) => { calls.push(init); return { ok: true, status: 200, payload: { response: replies.shift() } }; };
  assert.equal(await finishAfterRestart(link, pending, answer({ created_session_id: "sess" })), true);
  assert.deepEqual(calls, [{ method: "GET", path: "/client/sign_ins/sia_1", rotatingTokenNonce: "nonce-1" }]);
  assert.equal(await finishAfterRestart(link, pending, answer({ first_factor_verification: { status: "transferable" } }, { created_session_id: "sess" })), true);
  assert.deepEqual(calls.at(-1), { method: "POST", path: "/client/sign_ups", body: { transfer: true } });
  assert.equal(await finishAfterRestart(link, pending, answer({ created_session_id: null })), false);
  await assert.rejects(finishAfterRestart(link, pending, async () => ({ ok: false, status: 401, payload: null })), /401/);
});

test("a failed sign-in is described by its code without long tokens", () => {
  assert.equal(describeFailure({ code: "GOOGLE_SIGN_IN_ERROR", message: "[28444] Developer console is not set up correctly." }),
    "GOOGLE_SIGN_IN_ERROR: [28444] Developer console is not set up correctly.");
  assert.equal(describeFailure({ message: "Not valid", errors: [{ code: "google_one_tap_token_invalid" }] }), "google_one_tap_token_invalid: Not valid");
  assert.equal(describeFailure({ code: "X", message: `bad ${"a".repeat(80)}` }), "X: bad …");
  assert.equal(describeFailure(undefined), "unknown");
});
