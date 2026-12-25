# Web reminders

This page covers reminders sent to web browsers. The Android app plans its own reminders on the phone and does not use this service.

Fidel offers daily word-goal, due-quiz, and streak reminders in Settings. A learner
must enable notifications on each device; the browser permission prompt appears
only after that button is pressed. iPhone and iPad require the Home Screen app.
The service worker handles push only and does not cache lessons for offline use.

Before enabling notifications in a deployed environment, verify its Alembic head
and apply `0012_push_notifications` using the normal reviewed migration process.
Generate a stable VAPID keypair with [py-vapid](https://github.com/web-push-libs/vapid/tree/main/python)
outside the repository. Set `VAPID_PUBLIC_KEY` to its application server key,
`VAPID_PRIVATE_KEY` to its base64url DER private key, and `VAPID_SUBJECT` to a
`mailto:` contact. Keep the private key in server secrets and give the same three
values to the API and scheduled worker. Rotating the pair requires users to
subscribe again.

Run `uv run python -m app.services.notification_delivery` from `apps/api` every
hour on a trusted scheduled service with the API's database and VAPID environment.
The worker uses each learner's timezone and reminder time, sends at most one
relevant message per device and local day, and removes expired subscriptions.
The web service alone does not run the schedule.

For the free GitHub Actions scheduler, `.github/workflows/notification-delivery.yml`
runs at minute 17 of every UTC hour on `main`. Configure the `notification-worker`
GitHub environment with `DATABASE_URL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
and `VAPID_SUBJECT` as environment secrets. Use the same database URL and VAPID
values as the Render API; replacing the VAPID pair invalidates existing device
subscriptions. Restrict this environment to the `main` branch. After the secrets
are in place, set the repository Actions variable `NOTIFICATION_WORKER_ENABLED`
to `true` and trigger the workflow manually once to check its run log. Until
then, scheduled jobs are skipped. GitHub may delay or drop scheduled runs, and
automatically disables schedules in public repositories after 60 days without
repository activity.
