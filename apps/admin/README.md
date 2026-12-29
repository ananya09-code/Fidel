# Fidel Admin

A separate Android app for the admin work that used to need the web review page: generating voices with Addis AI, reviewing, approving, rejecting, regenerating and trimming recordings, importing sentence CSVs, and reading learner feedback. It installs next to Fidel (`et.fidelapp.admin`) and is never shipped to learners.

It uses the same API endpoints as `/admin/audio-review` and `/admin/feedback`, so there are no server changes. It unlocks with the server's `ADMIN_API_KEY`, which is kept in the phone's secure storage and never bundled into the build.

## Screens

- **Review**: recordings by status (to review, approved, rejected, failed) or by batch. Tap one to open a full-screen review: play, approve, reject in one tap, make a new take, or trim. Approve and reject move straight on to the next recording.
- **Voices**: pick a language and voice (for example `om-hawi`), choose words, phrases or sentences, start a batch, follow its progress or stop it, and open recent batches.
- **Sentences**: choose a CSV file (or paste its text), check every row against approved words, then import the ready rows as drafts.
- **Inbox**: the private learner feedback inbox.
- **Settings** (gear icon): System, Light or Dark appearance, and lock.

Trimming works on pending and approved recordings. Drag the gold edges of the timeline, or nudge each edge by 0.05 s or set it to the playhead. A pending trim is saved as a new take that stays in review (or use **Save trim and approve**); an approved trim is published right away. Either way the original stays in history.

Type is Geist with Noto Sans Ethiopic for Ge'ez script; both are bundled under the SIL Open Font License (see `assets/fonts/LICENSE.txt`).

## Run it in development

From the repository root:

```sh
pnpm install
EXPO_PUBLIC_API_URL=https://<your-api> pnpm --filter @fidel/admin start
```

## Build the APK

From `apps/admin`, once:

```sh
eas login
eas init                # creates the "fidel-admin" Expo project and adds its id to app.json
eas update:configure    # optional: enables over-the-air updates for later fixes
```

Set `EXPO_PUBLIC_API_URL` in the Expo project's `production` environment (the same API address as the Fidel app). Then:

```sh
eas build --platform android --profile apk
```

Install the APK from the link EAS gives you. Raise `version` and `android.versionCode` in `app.json` before each new build.

## Checks

```sh
pnpm --filter @fidel/admin typecheck
pnpm --filter @fidel/admin test
```

## Over-the-air updates

Builds from 1.1.1 on check for updates on the `production` channel when the app opens. A change that only touches JavaScript can ship with `npx eas-cli update --channel production --environment production --message "..."` from this folder. A change to native code or app.json changes the runtime fingerprint and needs a new APK.
