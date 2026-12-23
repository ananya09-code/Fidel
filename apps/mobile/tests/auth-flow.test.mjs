import assert from "node:assert/strict";
import test from "node:test";
import { authResendDelay, authResendSeconds, emailAuthFactor, isAuthEmail, normalizeAuthCode } from "../src/auth/auth-flow.ts";

test("email entry accepts addresses and rejects incomplete identifiers", () => {
  assert.equal(isAuthEmail("  learner+course@example.test "), true);
  for (const value of ["", "learner", "learner@example", "two words@example.test", "a@b@example.test"]) {
    assert.equal(isAuthEmail(value), false);
  }
});

test("email sign-in only selects credential methods supported by the account", () => {
  assert.equal(emailAuthFactor([{ strategy: "email_code" }, { strategy: "password" }]), "password");
  assert.equal(emailAuthFactor([{ strategy: "email_code" }, { strategy: "passkey" }]), "email_code");
  assert.equal(emailAuthFactor([{ strategy: "email_link" }, { strategy: "phone_code" }]), null);
});

test("verification accepts formatted autofill and caps the code at six digits", () => {
  assert.equal(normalizeAuthCode("01 2-345\n"), "012345");
  assert.equal(normalizeAuthCode("Code: 123456789"), "123456");
  assert.equal(normalizeAuthCode("code"), "");
});

test("the resend countdown measures elapsed time and never goes negative", () => {
  const sent = 1000;
  const deadline = sent + authResendDelay;
  assert.equal(authResendSeconds(deadline, sent), 60);
  assert.equal(authResendSeconds(deadline, deadline - 1), 1);
  assert.equal(authResendSeconds(deadline, deadline), 0);
  assert.equal(authResendSeconds(deadline, deadline + 10_000), 0);
});

test("sign-up links to Fidel's published policies by default", async () => {
  const { authPrivacyUrl, authTermsUrl } = await import("../src/auth/auth-flow.ts");
  assert.equal(authTermsUrl, "https://fidelapp.et/terms");
  assert.equal(authPrivacyUrl, "https://fidelapp.et/privacy");
});
