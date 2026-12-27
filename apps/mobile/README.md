# Fidel mobile

This Expo app is Fidel's Android app. It uses the same Fidel API, account, approved audio, and saved progress as the website. Lesson sessions contain up to ten words. Larger lessons can take several sessions.

## Where things live

`src` has one folder per part of the app:

- `auth`: sign-in, sign-up and returning from Google or Apple.
- `startup`: launch screen, first-time setup and the app tour.
- `home`, `quest`, `dictionary`, `leaderboard`: those screens. `home/LearnerScreens.tsx` loads the data for both Home and Learn.
- `lesson`: the Learn tab and lesson sessions. `lesson/Study.tsx` also runs review sessions.
- `review`: the Review tab and the flashcards. The deck’s rules are shared with the website in `apps/web/src/lib/deck-state.ts`.
- `profile`: Profile and Settings.
- `alarms`, `notifications`: phone alarms, reminders, the notifications page and the new-version notice.
- `i18n`: the app's own language, separate from the one being learned. See [Text and languages](#text-and-languages).
- `shared`: pieces used by several screens, such as the header and bottom navigation.
- `previews`: sample data and design previews for Expo Go.

`App.tsx` holds startup and navigation, and `ui.tsx` the common controls. Keep `api.ts` and `analytics.ts` directly in `src`: `tsconfig.json` points the shared website code at them.

## Text and languages

Write text in English and wrap it in `t`, or `tn` when it depends on a count. The English is the key, and it is also what shows when a translation is missing.

```ts
t("Start lesson")
t("Hello, {name}", { name })
tn(words, "{count} word", "{count} words")
```

- Wrap constants defined outside a component in `msg`, and pass them to `t` where they are shown.
- Show errors with `errorText`. The error itself keeps its English message for crash reports.
- Keep anything saved on the server in English.

Amharic goes in `i18n/am.ts`. Learners can choose a language once it is listed in `appLanguages` in `i18n/translate.ts`, and from then on `tests/translate.test.mjs` fails if any text is missing from its list. The App language setting stays hidden while only English is listed.

## Run on your phone

1. From the repository root, run `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local` in this directory and enter the publishable key for the Clerk instance you intend to test. Use the same instance as the API. Keep the Clerk secret key on the API server.
3. From the repository root, run `pnpm --filter @fidel/mobile start` and open it with a compatible Expo Go client. Keep the development computer running and on the same network as the phone. For Expo Go sign-in, use a Clerk development instance and an API configured for that instance. Use a registered Fidel build for production sign-in.

For a self-contained Android build, run EAS CLI from this directory. Sign in with `eas login`, link the project with `eas init`, and set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the Expo project's `preview` environment. Run `eas build --platform android --profile preview` to create an installable APK. The root `.easignore` limits uploads to the mobile source and the shared web API code it imports. For an account-only test link, disable unauthenticated access to internal builds in the Expo project’s settings.

For a local APK, generate the Android project with `expo prebuild --platform android` and run Gradle’s `:app:assembleRelease` task with the required SDK and Java configured. Expo’s generated release configuration uses its debug signing key for local testing.

Clerk requires its Native API to be enabled in the chosen instance. Register package and bundle ID `et.fidelapp.mobile` in that instance when preparing the standalone app. For an API with `CLERK_AUTHORIZED_PARTIES` configured, deploy this branch’s API code and enable `CLERK_ALLOW_NATIVE_SESSIONS=true` on the test API. It verifies the Clerk signature and issuer and enforces the existing allowlist on tokens with a browser origin. See the [Clerk hosted authentication guide](https://clerk.com/docs/expo/guides/account-portal/hosted-auth) for callback requirements.

For **Continue with Google** in an installed Fidel build, enable Google in the same Clerk instance and allow the Expo OAuth redirect URI `et.fidelapp.mobile://sso-callback`. The Expo Go design preview uses sample interactions.

Enable Apple in the same Clerk instance to support **Continue with Apple**. Set `EXPO_PUBLIC_TERMS_URL` and `EXPO_PUBLIC_PRIVACY_URL` to Fidel’s published policy URLs to display the consent links on the email entry screens.

## Release builds

`eas.json` has three build profiles:

- `preview`: test APKs on the `preview` update channel, using the Expo `preview` environment.
- `release-apk`: the APK people download from fidelapp.et, on the `production` channel, using the Expo `production` environment.
- `production`: the Play Store bundle (AAB), on the same `production` channel and environment.

All profiles sign with the same Android key, which EAS keeps for the project. Use that same key for Play App Signing, so the Play version installs over the downloaded APK. Keep a backup of it from `eas credentials`.

### Release the download APK

Run the **Release Android app** workflow from the repository's Actions tab (`.github/workflows/release-android.yml`). **Test only**, the default, checks the setup, the Expo key and the approval step without building or publishing. **Release a new version** takes the next build number, builds the `release-apk` profile on Expo, checks the version and signing key, then waits. Install the build from Expo's Builds page, test it, then approve or reject the run. After approval it publishes that exact file on GitHub releases and commits the new version to `app.json`, `apps/web/src/lib/android-release.ts` and `apps/web/public/android/latest.json`. Don't edit those version numbers by hand.

It needs two GitHub environments, both limited to `main`: `android-build`, with the secret `EXPO_TOKEN`, and `android-release`, with the owner as required reviewer. The repository has to stay public, because the download link is a GitHub release. The logs are public too, so never print keys or build links in them.

### Over-the-air updates

Release builds check for an update each time they open, download it in the background, and use it on the next launch. Publish a JavaScript-only fix with `eas update --channel production --environment production --message "<what changed>"`. The runtime version comes from the native fingerprint, so an update only reaches builds with the same native code. A change to native code, permissions or `app.json` plugins needs a new build.

### Crash reports

Release builds send crashes, errors, logs and one in ten performance traces to the `fidel-mobile` project in the `ananya-mengistu` Sentry organization (EU region). The DSN is built in; set `EXPO_PUBLIC_SENTRY_DSN` in an Expo environment to point at another project, or to `off` to stop reports. Development builds and Expo Go send nothing, and no email, name, IP address or screen recording is sent.

Release builds upload their source maps to Sentry, so stack traces are readable. The upload uses the secret `SENTRY_AUTH_TOKEN` (a Sentry organization token) stored in the Expo `production` and `preview` environments. If uploads ever need to stop, set `SENTRY_DISABLE_AUTO_UPLOAD=true` in the build profile.

After an over-the-air update, upload its source maps from this directory with `SENTRY_AUTH_TOKEN=<token> npx sentry-expo-upload-sourcemaps dist`.

## Week of testing

- Use an existing Fidel account and verify the selected language, theme, and goal match the web.
- Play and pause pronunciation. Close the app during a lesson, then resume it from Home.
- Finish a practice session and verify its progress on the website.
- Complete a review and switch courses to check that statistics and review words follow your selected language.
