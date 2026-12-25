import { getClerkInstance } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { makeRedirectUri } from "expo-auth-session";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import { publicKey } from "../appConfig";
import { reportError } from "../monitoring";
import { finishAfterRestart, parsePendingSignIn } from "./sso-return";
import { t } from "../i18n/translate.ts";

const key = "fidel.pending-sign-in";
const recoverForMs = 12_000;
// True while this run of the app is waiting for the browser, so it can finish the sign-in itself.
let waitingForBrowser = false;

export const ssoRedirectUrl = () => makeRedirectUri({ path: "sso-callback" });

export async function rememberPendingSignIn(id: string) {
  waitingForBrowser = true;
  await SecureStore.setItemAsync(key, JSON.stringify({ id, startedAt: Date.now() })).catch(() => undefined);
}

export async function forgetPendingSignIn() {
  waitingForBrowser = false;
  await SecureStore.deleteItemAsync(key).catch(() => undefined);
}

function within<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([work, new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Finishing sign-in took too long")), ms);
  })]).finally(() => clearTimeout(timer));
}

async function recover(): Promise<string | undefined> {
  if (Platform.OS !== "android" || waitingForBrowser || !publicKey) return undefined;
  const pending = parsePendingSignIn(await SecureStore.getItemAsync(key).catch(() => null), Date.now());
  if (!pending) return undefined;
  await forgetPendingSignIn();
  try {
    const url = await within(Linking.getInitialURL(), 2_000);
    if (!url?.startsWith(ssoRedirectUrl())) return t("Fidel restarted while you were signing in. Please try again. (restart-no-link)");
    const clerk = getClerkInstance({ publishableKey: publicKey, tokenCache }) as unknown as {
      getFapiClient: () => { request: Parameters<typeof finishAfterRestart>[2] };
    };
    if (await within(finishAfterRestart(url, pending, (init) => clerk.getFapiClient().request(init)), recoverForMs)) return undefined;
    throw new Error("Sign-in returned without a session");
  } catch (cause) {
    reportError(cause, "sign-in:restart");
    return t("Fidel restarted while you were signing in and couldn’t finish. Please try again. (restart)");
  }
}

/** Finishes an interrupted sign-in before Clerk starts. `done` is true at once when there is nothing to finish. */
export function useSignInRecovery() {
  const [state, setState] = useState<{ done: boolean; problem?: string }>({ done: false });
  useEffect(() => {
    let current = true;
    void recover().catch(() => undefined).then((problem) => { if (current) setState({ done: true, problem }); });
    return () => { current = false; };
  }, []);
  return state;
}
