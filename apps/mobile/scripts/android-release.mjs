// Keeps the Android version number and the download page in step. Used by .github/workflows/release-android.yml.
//   node apps/mobile/scripts/android-release.mjs prepare            pick the next build number, write app.json
//   node apps/mobile/scripts/android-release.mjs publish            write app.json, the download page and latest.json
// Input comes from environment variables: VERSION, NOTES, VERSION_CODE, APK_URL, APK_BYTES.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const versionPattern = /^\d+\.\d+\.\d+$/;

function compareVersions(a, b) {
  const [left, right] = [a, b].map(value => value.split(".").map(Number));
  for (let index = 0; index < 3; index += 1) if (left[index] !== right[index]) return left[index] - right[index];
  return 0;
}

function replaceOnce(text, pattern, replacement) {
  if ([...text.matchAll(new RegExp(pattern, "gm"))].length !== 1) throw new Error(`Expected exactly one match for ${pattern}`);
  return text.replace(new RegExp(pattern, "m"), () => replacement);
}

/** The next build number is above every number used so far, wherever it was written. */
export function planRelease({ appJson, latestJson, page, version, notes }) {
  const app = JSON.parse(appJson).expo;
  const latest = JSON.parse(latestJson);
  const offered = Number(page.match(/^ {2}versionCode: (\d+),$/m)?.[1]);
  if (!Number.isInteger(offered)) throw new Error("The download page has no versionCode.");
  const next = version?.trim() || app.version;
  if (!versionPattern.test(next)) throw new Error(`"${next}" is not a version like 1.0.1.`);
  if (compareVersions(next, app.version) < 0) throw new Error(`Version ${next} is older than ${app.version}.`);
  const text = notes?.trim().replace(/\s+/g, " ") ?? "";
  if (!text || text.length > 300) throw new Error("Write what is new in 1 to 300 characters.");
  return { version: next, versionCode: Math.max(app.android.versionCode, latest.versionCode, offered) + 1, notes: text };
}

export function writeAppJson(appJson, { version, versionCode }) {
  const text = replaceOnce(appJson, '^ {4}"version": "[^"]*",$', `    "version": "${version}",`);
  return replaceOnce(text, '^ {6}"versionCode": \\d+,$', `      "versionCode": ${versionCode},`);
}

export function writePage(page, { version, versionCode, url, bytes }) {
  const current = Number(page.match(/^ {2}versionCode: (\d+),$/m)?.[1]);
  if (!(versionCode > current)) throw new Error(`Build ${versionCode} is not newer than build ${current} on the download page.`);
  if (!/^https:\/\/github\.com\/[\w./-]+\.apk$/.test(url)) throw new Error("The APK link is not a GitHub release link.");
  if (!(bytes > 0)) throw new Error("The APK size is missing.");
  let text = replaceOnce(page, '^ {2}version: "[^"]*",$', `  version: "${version}",`);
  text = replaceOnce(text, "^ {2}versionCode: \\d+,$", `  versionCode: ${versionCode},`);
  text = replaceOnce(text, '^ {2}apkUrl: "[^"]*",$', `  apkUrl: "${url}",`);
  return replaceOnce(text, '^ {2}apkSize: "[^"]*",$', `  apkSize: "${Math.round(bytes / 1e6)} MB",`);
}

export function writeLatest({ version, versionCode, notes }) {
  return `${JSON.stringify({ versionCode, version, url: "https://fidelapp.et/download", notes }, null, 2)}\n`;
}

function main(command) {
  const root = new URL("../../../", import.meta.url);
  const paths = {
    app: new URL("apps/mobile/app.json", root),
    latest: new URL("apps/web/public/android/latest.json", root),
    page: new URL("apps/web/src/lib/android-release.ts", root),
  };
  const read = path => readFileSync(path, "utf8");
  const { VERSION, NOTES, VERSION_CODE, APK_URL, APK_BYTES, GITHUB_OUTPUT } = process.env;
  const plan = planRelease({ appJson: read(paths.app), latestJson: read(paths.latest), page: read(paths.page), version: VERSION, notes: NOTES });
  if (command === "prepare") {
    writeFileSync(paths.app, writeAppJson(read(paths.app), plan));
    const output = `version=${plan.version}\nversion_code=${plan.versionCode}\n`;
    if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, output);
    process.stdout.write(output);
  } else if (command === "publish") {
    const release = { ...plan, versionCode: Number(VERSION_CODE), url: APK_URL, bytes: Number(APK_BYTES) };
    if (!Number.isInteger(release.versionCode)) throw new Error("VERSION_CODE is missing.");
    const page = writePage(read(paths.page), release);
    writeFileSync(paths.app, writeAppJson(read(paths.app), release));
    writeFileSync(paths.page, page);
    writeFileSync(paths.latest, writeLatest(release));
  } else throw new Error("Use prepare or publish.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
