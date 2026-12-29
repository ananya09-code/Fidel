import { useSyncExternalStore } from "react";

export type Platform = "android" | "ios" | "desktop";

/** Which kind of device is reading, from its user agent. */
export function platformFromAgent(agent: string, touchPoints = 0): Platform {
  if (/android/i.test(agent)) return "android";
  if (/iphone|ipad|ipod/i.test(agent) || (/macintosh/i.test(agent) && touchPoints > 1)) return "ios";
  return "desktop";
}

const noSubscription = () => () => {};
const detect = () => platformFromAgent(navigator.userAgent, navigator.maxTouchPoints);

/** The visitor's device; null on the server so hydration matches. */
export function usePlatform(): Platform | null {
  return useSyncExternalStore(noSubscription, detect, () => null);
}

/**
 * Whether the page is open inside another Android app, such as TikTok, LinkedIn or Facebook.
 * Many of those built-in browsers ignore file downloads, so the app has to be fetched from a real browser.
 */
export function isInAppBrowser(agent: string): boolean {
  return /android/i.test(agent) && /; wv\)|\bFB(?:AN|AV|_IAB)\b|Instagram|musical_ly|BytedanceWebview|TikTok|\btrill_|LinkedInApp|Telegram|Snapchat|Twitter|Pinterest|WhatsApp|MicroMessenger|\bLine\//i.test(agent);
}

/**
 * Apps known to block links that open another browser (LinkedIn and Snapchat) or to do it unreliably (TikTok).
 * There, the page points at the app's own menu instead of trying a link that does nothing.
 */
export function blocksOpeningChrome(agent: string): boolean {
  return /android/i.test(agent) && /LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|\btrill_/i.test(agent);
}

const detectBlocked = () => blocksOpeningChrome(navigator.userAgent);
export function useBlocksOpeningChrome(): boolean {
  return useSyncExternalStore(noSubscription, detectBlocked, () => false);
}

const detectInApp = () => isInAppBrowser(navigator.userAgent);

/** True inside another app's built-in browser; false on the server so hydration matches. */
export function useInAppBrowser(): boolean {
  return useSyncExternalStore(noSubscription, detectInApp, () => false);
}

/** An Android link that opens an https page in Chrome instead of the app the visitor is in. */
export function openInChromeUrl(url: string): string {
  return `intent://${url.replace(/^https:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`;
}
