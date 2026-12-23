/**
 * Keeps the link that brings the learner back from the Google or Apple page.
 *
 * On Android the browser helper stops listening as soon as the app is in front again. If the link
 * arrives a moment later, sign-in ends as "dismissed" although the learner finished it.
 */
export function watchForReturn(redirectUrl: string, listen: (onUrl: (url: string) => void) => { remove: () => void }) {
  let returned: string | undefined;
  let notify: ((url: string) => void) | undefined;
  const subscription = listen((url) => {
    if (returned || !url.startsWith(redirectUrl)) return;
    returned = url;
    notify?.(url);
  });
  return {
    /** The return link, waiting up to `ms` for a late one. */
    async wait(ms: number) {
      if (returned) return returned;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await new Promise<string | undefined>((resolve) => {
          notify = resolve;
          timer = setTimeout(() => resolve(undefined), ms);
        });
      } finally {
        clearTimeout(timer);
        notify = undefined;
      }
    },
    stop: () => subscription.remove(),
  };
}

type Attempt = {
  createdSessionId: string | null;
  firstFactorVerification: { status: string | null };
  reload: (options: { rotatingTokenNonce: string }) => Promise<unknown>;
};
type Registration = { createdSessionId: string | null; create: (options: { transfer: true }) => Promise<unknown> };

/** Completes a sign-in from its return link, the same way Clerk's own flow does. */
export async function finishFromReturn(url: string, signIn: Attempt, signUp: Registration) {
  const rotatingTokenNonce = new URL(url).searchParams.get("rotating_token_nonce") ?? "";
  await signIn.reload({ rotatingTokenNonce });
  // First time with this account: Clerk turns the sign-in into a new account.
  if (signIn.firstFactorVerification.status === "transferable") await signUp.create({ transfer: true });
  return signUp.createdSessionId ?? signIn.createdSessionId;
}
