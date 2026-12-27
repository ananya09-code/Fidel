import { hasSessionHint } from "./seo.ts";

// Clerk's prebuilt sign-in form is about 500 KB. Only the auth pages show it, and the
// landing page fetches it early for visitors who are about to open one of them.
export function wantsClerkForm(pathname: string, cookie: string) {
  const path = pathname.toLowerCase();
  if (/^\/sign-(in|up)(\/|$)/.test(path)) return true;
  return path === "/" && !hasSessionHint(cookie);
}

// Clerk reads this choice once, when the page first loads.
export const clerkFormRequested =
  typeof window === "undefined" || wantsClerkForm(window.location.pathname, document.cookie);

/** The Clerk host inside a publishable key, such as clerk.fidelapp.et. */
export function clerkHost(publishableKey: unknown) {
  if (typeof publishableKey !== "string") return undefined;
  try {
    const host = atob(publishableKey.trim().split("_")[2] ?? "");
    return /^[a-z0-9.-]+\$$/i.test(host) ? host.slice(0, -1) : undefined;
  } catch {
    return undefined;
  }
}

/** Head links that let Clerk and the API start connecting before the app's own code runs. */
export function accountLinks(
  { form = false } = {},
  publishableKey: unknown = import.meta.env?.VITE_CLERK_PUBLISHABLE_KEY,
  apiUrl: unknown = import.meta.env?.VITE_API_URL,
) {
  const host = clerkHost(publishableKey);
  const links = [];
  if (host) {
    links.push(
      // These must stay the addresses the Clerk SDK asks for; clerk-assets.test.mjs compares them.
      { rel: "preload", as: "script", href: `https://${host}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, crossOrigin: "anonymous" as const },
      { rel: "preconnect", href: `https://${host}` },
    );
    if (form) links.push({ rel: "preload", as: "script", href: `https://${host}/npm/@clerk/ui@1/dist/ui.browser.js`, crossOrigin: "anonymous" as const });
  }
  if (typeof apiUrl === "string" && /^https:\/\//.test(apiUrl)) {
    links.push({ rel: "preconnect", href: new URL(apiUrl).origin, crossOrigin: "anonymous" as const });
  }
  return links;
}
