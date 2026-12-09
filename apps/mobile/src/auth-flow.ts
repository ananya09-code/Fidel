export type AuthStep =
  | { kind: "email" }
  | { kind: "password" | "code"; email: string };

export function isAuthEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function emailAuthFactor(factors: readonly { strategy: string }[]) {
  if (factors.some(({ strategy }) => strategy === "password")) return "password";
  if (factors.some(({ strategy }) => strategy === "email_code")) return "email_code";
  return null;
}
