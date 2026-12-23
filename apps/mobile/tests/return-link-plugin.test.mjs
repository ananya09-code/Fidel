import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { keepReturnLink } = createRequire(import.meta.url)("../plugins/with-return-link.js");
const activity = "class MainActivity : ReactActivity() {\n  override fun getMainComponentName(): String = \"main\"\n}\n";

test("the Android build keeps a return link that arrives during startup", () => {
  const changed = keepReturnLink(activity);
  assert.match(changed, /ReactActivity\(\) \{\n  \/\/ fidel[\s\S]*setIntent\(intent\)\n    super\.onNewIntent\(intent\)/);
  assert.equal(keepReturnLink(changed), changed);
  assert.throws(() => keepReturnLink("class Other {}"), /MainActivity changed/);
});
