// Expo's default Metro setup, with Sentry's debug IDs so crash reports can be
// matched to the uploaded source maps.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
