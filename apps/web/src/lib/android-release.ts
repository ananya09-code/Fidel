/**
 * The Android build offered at /download. Keep `public/android/latest.json` in step:
 * the app reads that file to tell learners a newer build is ready.
 */
export const androidRelease = {
  version: "1.0.0",
  versionCode: 12,
  /** Direct link to the APK file. Swap for Fidel's own storage before launch. */
  apkUrl: "",
  /** Shown beside the button once known, e.g. "38 MB". */
  apkSize: "",
  minAndroid: "Android 7.0",
};
