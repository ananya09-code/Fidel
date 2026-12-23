export type AuthStep =
  | { kind: "email" }
  | { kind: "password" | "new-password"; email: string }
  | { kind: "code"; email: string; sentAt: number; recovery?: boolean };

export function isAuthEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function emailAuthFactor(factors: readonly { strategy: string }[]) {
  if (factors.some(({ strategy }) => strategy === "password")) return "password";
  if (factors.some(({ strategy }) => strategy === "email_code")) return "email_code";
  return null;
}

export const authCodeLength = 6;
export const authResendDelay = 60_000;
// Fidel's published policies. An Expo environment can point them elsewhere.
export const authTermsUrl = process.env.EXPO_PUBLIC_TERMS_URL?.trim() || "https://fidelapp.et/terms";
export const authPrivacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || "https://fidelapp.et/privacy";

export function normalizeAuthCode(value: string) {
  return value.replace(/\D/g, "").slice(0, authCodeLength);
}

export function authResendSeconds(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
