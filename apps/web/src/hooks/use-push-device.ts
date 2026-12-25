import { useEffect, useState } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import {
  getPushConfig,
  getPushSubscriptions,
  savePushSubscription,
  type DeviceSubscription,
} from "@/lib/api/notifications";
import { disablePushOnThisDevice } from "@/lib/push-device";

function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(bytes, (character) => character.charCodeAt(0));
}

function usesKey(
  subscription: PushSubscription,
  key: Uint8Array<ArrayBuffer>,
): boolean {
  const saved = subscription.options.applicationServerKey;
  if (!saved) return false;
  const bytes = new Uint8Array(saved);
  return (
    bytes.length === key.length &&
    bytes.every((byte, index) => byte === key[index])
  );
}

function pushError(cause: unknown): string {
  const message =
    cause instanceof Error ? cause.message : "Couldn't update notifications.";
  if (/registration failed.*push service error/i.test(message)) {
    return "Your browser couldn't connect to its push service. If you use Brave, turn on ‘Use Google services for push messaging’ in Privacy and security, then try again. Otherwise, check your connection or try another browser.";
  }
  return message;
}

function payload(subscription: PushSubscription): DeviceSubscription {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth)
    throw new Error("This browser did not provide valid push keys.");
  return {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  };
}

/** Whether this browser receives reminders, and the switch for it. */
export function usePushDevice() {
  const { getToken, userId } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [available, setAvailable] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const supported =
      typeof window !== "undefined" &&
      window.isSecureContext &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    void Promise.resolve().then(() => {
      if (live) {
        setAvailable(supported);
        if (!supported) setChecked(true);
      }
    });
    if (!supported || !userId) return;
    void (async () => {
      try {
        const [config, saved, registration] = await Promise.all([
          getPushConfig(getToken),
          getPushSubscriptions(getToken),
          navigator.serviceWorker.getRegistration("/"),
        ]);
        const current = await registration?.pushManager.getSubscription();
        if (live) {
          setConfigured(Boolean(config.public_key));
          setEnabled(
            Boolean(current && saved.endpoints.includes(current.endpoint)),
          );
        }
      } catch (cause) {
        if (live)
          setError(
            cause instanceof Error
              ? cause.message
              : "Couldn't check notifications.",
          );
      } finally {
        if (live) setChecked(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [getToken, userId]);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      if (enabled) {
        await disablePushOnThisDevice(getToken);
        setEnabled(false);
      } else {
        if (Notification.permission === "denied")
          throw new Error(
            "Notifications are blocked in your browser settings.",
          );
        const permission = await Notification.requestPermission();
        if (permission !== "granted")
          throw new Error(
            "Allow notifications in your browser to use this feature.",
          );
        const config = await getPushConfig(getToken);
        if (!config.public_key)
          throw new Error("Notifications are not available yet.");
        const key = decodeKey(config.public_key);
        if (key.length !== 65 || key[0] !== 4)
          throw new Error(
            "The notification key is invalid. Please try again later.",
          );
        await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        if (existing && !usesKey(existing, key)) await existing.unsubscribe();
        const subscription =
          existing && usesKey(existing, key)
            ? existing
            : await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: key,
              });
        try {
          await savePushSubscription(getToken, payload(subscription));
        } catch (cause) {
          if (subscription !== existing) await subscription.unsubscribe();
          throw cause;
        }
        setEnabled(true);
      }
    } catch (cause) {
      setError(pushError(cause));
    } finally {
      setBusy(false);
    }
  }

  return { enabled, available, configured, checked, busy, error, toggle };
}
