import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const pluginNames = app.plugins.map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin));

test("Google sign-in returns to the app's own scheme", () => {
  // Clerk's SSO flow redirects to <scheme>://sso-callback, which must match the Android package
  // registered in Clerk so the browser can hand the session back to the app.
  assert.equal(app.scheme, app.android.package);
  assert.ok(pluginNames.includes("@clerk/expo"));
});

test("alarms have the native pieces they need on Android", () => {
  assert.ok(pluginNames.includes("react-native-notify-kit"));
  const easignore = readFileSync(new URL("../../../.easignore", import.meta.url), "utf8");
  assert.match(easignore, /!\/apps\/mobile\/modules/);
});
