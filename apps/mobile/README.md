# Fidel mobile

This Expo app is for private testing. It uses the same Fidel API, account, approved audio, and saved progress as the website. Lesson sessions contain up to ten words. Larger lessons can take several sessions.

## Run on your phone

1. From the repository root, run `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local` in this directory and enter the publishable key for the Clerk instance you intend to test. Use the same instance as the API. Keep the Clerk secret key on the API server.
3. From the repository root, run `pnpm --filter @fidel/mobile start` and open it with a compatible Expo Go client. Keep the development computer running and on the same network as the phone. For Expo Go sign-in, use a Clerk development instance and an API configured for that instance. Use a registered Fidel build for production sign-in.

For a self-contained Android build, run EAS CLI from this directory. Sign in with `eas login`, link the project with `eas init`, and set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the Expo project's `preview` environment. Run `eas build --platform android --profile preview` to create an installable APK. The root `.easignore` limits uploads to the mobile source and the shared web API code it imports. For an account-only test link, disable unauthenticated access to internal builds in the Expo project’s settings.

For a local APK, generate the Android project with `expo prebuild --platform android` and run Gradle’s `:app:assembleRelease` task with the required SDK and Java configured. Expo’s generated release configuration uses its debug signing key for local testing.

Clerk requires its Native API to be enabled in the chosen instance. Register package and bundle ID `et.fidelapp.mobile` in that instance when preparing the standalone app. For an API with `CLERK_AUTHORIZED_PARTIES` configured, deploy this branch’s API code and enable `CLERK_ALLOW_NATIVE_SESSIONS=true` on the test API. It verifies the Clerk signature and issuer and enforces the existing allowlist on tokens with a browser origin. See the [Clerk hosted authentication guide](https://clerk.com/docs/expo/guides/account-portal/hosted-auth) for callback requirements.

## Full-screen alarm (Android)

Settings › Alarm turns on a daily alarm at the saved Reminder time, on the weekdays you pick. It rings like a clock alarm and opens a full-screen page with Noel, today's reason, and one of your words with its recording. The buttons are Start lesson, Snooze and Done for today. Once today's goal is met and no quiz is due, today's alarm is skipped.

The alarm needs a development or EAS build; Expo Go and iOS show an explanation instead. On Android 13 and newer the app asks for notifications. On Android 14 and newer, the learner must allow "Alarms & reminders" and "Full-screen notifications" from the links in Settings › Alarm; without full-screen access the alarm arrives as a normal notification. While the phone is unlocked and in use, Android shows a banner instead of the full screen.

Use "Test: ring in 1 minute" in Settings › Alarm, then try the phone locked, unlocked, after a restart, with battery saver on and with each permission turned off. `pnpm --filter @fidel/mobile test` runs the scheduling tests.

The API needs migration `0016_mobile_alarms` before the alarm settings can be saved. Apply it only to the test database used for this build.

## Week of testing

- Use an existing Fidel account and verify the selected language, theme, and goal match the web.
- Play and pause pronunciation. Close the app during a lesson, then resume it from Home.
- Finish a practice session and verify its progress on the website.
- Complete a review and switch courses to check that statistics and review words follow your selected language.
