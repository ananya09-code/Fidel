import assert from "node:assert/strict";
import test from "node:test";
import { emailAuthFactor, isAuthEmail } from "../src/auth-flow.ts";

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
