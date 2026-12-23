import assert from "node:assert/strict";
import test from "node:test";
import { finishFromReturn, watchForReturn } from "../src/sso-return.ts";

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
