# Fidel Admin

A separate Android app for the admin work that used to need the web review page: generating voices with Addis AI, reviewing, approving, rejecting, regenerating and trimming recordings, importing sentence CSVs, and reading learner feedback. It installs next to Fidel (`et.fidelapp.admin`) and is never shipped to learners.

It uses the same API endpoints as `/admin/audio-review` and `/admin/feedback`, so there are no server changes. It unlocks with the server's `ADMIN_API_KEY`, which is kept in the phone's secure storage and never bundled into the build.

## Screens

- **Review**: recordings by status (to review, approved, rejected, failed) or by batch. Play, approve, reject with a reason, regenerate, retry failed, and trim approved clips.
- **Generate**: pick a language and voice (for example `om-hawi`), choose words, phrases or sentences, start a batch, follow its progress or stop it, and open recent batches.
- **Sentences**: choose a CSV file (or paste its text), check every row against approved words, then import the ready rows as drafts.
- **Feedback**: the private learner feedback inbox.

Trimming is touch-first: play the clip, tap **Start here** and **End here** at the right moments, nudge each edge by 0.05 s, and preview before saving.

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
