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

test("release builds can receive over-the-air updates safely", () => {
  assert.equal(app.updates.url, `https://u.expo.dev/${app.extra.eas.projectId}`);
  // A fingerprint runtime keeps a JavaScript update from reaching a build with different native code.
  assert.deepEqual(app.runtimeVersion, { policy: "fingerprint" });
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8")).build;
  assert.equal(eas["release-apk"].channel, "production");
  assert.equal(eas.production.channel, "production");
  assert.equal(eas["release-apk"].android.buildType, "apk");
  assert.equal(eas.production.android.buildType, "app-bundle");
  assert.notEqual(eas.preview.channel, "production");
});

test("crash reporting is wired into the native build", () => {
  assert.ok(pluginNames.includes("@sentry/react-native"));
  const sentry = app.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === "@sentry/react-native");
  // Source map uploads need to know which Sentry project the build belongs to.
  assert.equal(sentry?.[1].project, "fidel-mobile");
  assert.equal(sentry?.[1].url, "https://de.sentry.io/");
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8")).build;
  assert.equal(eas.base.env?.SENTRY_DISABLE_AUTO_UPLOAD, undefined);
  const easignore = readFileSync(new URL("../../../.easignore", import.meta.url), "utf8");
  assert.match(easignore, /!\/apps\/mobile\/metro\.config\.js/);
});
