const { withMainActivity } = require("expo/config-plugins");

const marker = "// fidel: keep the return link";
const override = `
  ${marker}
  // If Android closed Fidel while the browser was open, the link arrives before React Native is ready
  // and Expo drops it. Keeping it on the activity lets Linking.getInitialURL() read it afterwards.
  override fun onNewIntent(intent: android.content.Intent) {
    if (intent.data?.host == "sso-callback") setIntent(intent)
    super.onNewIntent(intent)
  }
`;

function keepReturnLink(source) {
  if (source.includes(marker)) return source;
  const start = /class MainActivity\s*:\s*ReactActivity\(\)\s*\{\n/;
  if (!start.test(source) || source.includes("fun onNewIntent")) {
    throw new Error("with-return-link: MainActivity changed. Update plugins/with-return-link.js.");
  }
  return source.replace(start, (match) => match + override.slice(1) + "\n");
}

module.exports = (config) => withMainActivity(config, (mod) => {
  mod.modResults.contents = keepReturnLink(mod.modResults.contents);
  return mod;
});
module.exports.keepReturnLink = keepReturnLink;
