import * as Application from "expo-application";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { Alert, Linking, Platform } from "react-native";
import { latestReleaseUrl, parseLatestRelease, shouldOfferRelease } from "./new-version-plan";

const dismissedKey = "fidel.release-dismissed";

function readDismissed() {
  try {
    const value = JSON.parse(SecureStore.getItem(dismissedKey) ?? "null") as { versionCode?: unknown; at?: unknown } | null;
    return value && Number.isInteger(value.versionCode) && typeof value.at === "number"
      ? { versionCode: value.versionCode as number, at: value.at }
      : undefined;
  } catch {
    return undefined;
  }
}

/** Once per launch, offers a newer downloadable Android build if fidelapp.et announces one. */
export function useNewVersionNotice(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "android" || __DEV__) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch(latestReleaseUrl, { headers: { "Cache-Control": "no-cache" } });
        if (!response.ok) return;
        const latest = parseLatestRelease(await response.json());
        const installed = Number(Application.nativeBuildVersion);
        if (!active || !latest || !shouldOfferRelease(latest, installed, readDismissed(), Date.now())) return;
        Alert.alert(
          "A new version of Fidel is ready",
          latest.notes || `Fidel ${latest.version} is ready to download. Your progress stays with your account.`,
          [
            { text: "Later", style: "cancel", onPress: () => {
              void SecureStore.setItemAsync(dismissedKey, JSON.stringify({ versionCode: latest.versionCode, at: Date.now() })).catch(() => undefined);
            } },
            { text: "Download", onPress: () => { void Linking.openURL(latest.url).catch(() => undefined); } },
          ],
        );
      } catch {
        // Offline or the file is missing: try again next launch.
      }
    })();
    return () => { active = false; };
  }, [enabled]);
}
