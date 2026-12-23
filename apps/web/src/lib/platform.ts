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
