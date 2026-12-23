/**
 * The Android build offered at /download. Keep `public/android/latest.json` in step:
 * the app reads that file to tell learners a newer build is ready.
 */
export const androidRelease = {
  version: "1.0.0",
  versionCode: 13,
  /** Direct link to the APK file, in the public fidel-downloads bucket. */
  apkUrl: "https://br-floral-rain-b5mr73of.storage.c-7.us-east-2.aws.neon.tech/fidel-downloads/android/fidel-1.0.0-13.apk",
  /** Shown beside the button once known, e.g. "38 MB". */
  apkSize: "82 MB",
  minAndroid: "Android 7.0",
};
