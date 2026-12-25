# Setup details

The short version is in the [README](../README.md#run-it-on-your-computer). This page has the sign-in setup and every environment variable.

A variable already set in your terminal or cloud environment wins over the same line in `.env`. Before you run a database command such as `alembic upgrade head`, check which database `DATABASE_URL` points to.

## Clerk authentication

1. Create an application in the [Clerk dashboard](https://dashboard.clerk.com).
2. Copy the **publishable key** to `apps/web/.env`:
   `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...`
3. Copy the **secret key** to `apps/api/.env`: `CLERK_SECRET_KEY=sk_test_...`
4. Set `CLERK_ISSUER` in `apps/api/.env` to the issuer URL shown by Clerk,
   for example `https://your-instance.clerk.accounts.dev`.
5. Add your frontend origin to `CLERK_AUTHORIZED_PARTIES` if you use a custom
   origin. The value is a JSON array.
6. Configure allowed redirect URLs in Clerk for `http://localhost:3000/sign-in`
   and `http://localhost:3000/sign-up` (including their nested paths).

`CLERK_JWT_KEY` is optional and enables offline token verification. The API
fails closed with `503` when Clerk is not configured. All user-facing profile
endpoints require `Authorization: Bearer <Clerk session token>`.

## Environment variables

| Variable | App | Notes |
| --- | --- | --- |
| `VITE_API_URL` | web | Public backend base URL |
| `VITE_CLERK_PUBLISHABLE_KEY` | web | Public Clerk key |
| `VITE_LEADERBOARD_ENABLED` | web | Set to `true` to show leaderboard links on the website |
| `VITE_POSTHOG_PROJECT_TOKEN`, `VITE_POSTHOG_HOST` | web | Optional [usage statistics](posthog.md), production builds only |
| `DATABASE_URL` | api | Postgres connection string |
| `CLERK_SECRET_KEY` | api | Server-only Clerk key |
| `CLERK_ISSUER` | api | Required token issuer |
| `CLERK_JWT_KEY` | api | Optional offline verification key |
| `CLERK_AUTHORIZED_PARTIES` | api | Optional JSON array of origins |
| `CLERK_ALLOW_NATIVE_SESSIONS` | api | Set to `true` on a server used by the phone app when `CLERK_AUTHORIZED_PARTIES` is set |
| `ADMIN_API_KEY` | api | Shared admin dashboard key |
| `ADDIS_API_KEY` | api | Text-to-speech credential |
| `S3_ENDPOINT_URL`, `S3_BUCKET_NAME`, `AWS_REGION` | api | Object storage |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | api | Object storage |
| `AUDIO_BASE_URL` | api | Public audio base URL |
| `CORS_ORIGINS` | api | JSON array of allowed origins |
| `AUDIO_URL_EXPIRES_IN` | api | Presigned URL lifetime (seconds) |
| `FFMPEG_BINARY` | api | Optional path to ffmpeg for admin audio trimming; otherwise uses `ffmpeg` on `PATH` |
| `DEBUG` | api | Defaults to `false` in `.env.example` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | api and scheduled worker | Web Push keypair and contact URI; private key is server-only |

The phone apps have their own settings: see the [mobile guide](../apps/mobile/README.md) and the [admin guide](../apps/admin/README.md).

## Audio trimming

The admin audio trim action requires `ffmpeg` on the API host. Render's native
Python runtime includes it at runtime, so no extra install or environment
variable is needed there. For a custom Docker image, include `ffmpeg` in the
image. A failed trim leaves the approved recording and stored object unchanged.
