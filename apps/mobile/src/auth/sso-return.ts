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

export type PendingSignIn = { id: string; startedAt: number };
// Clerk's own sign-in attempts do not stay open longer than this.
const pendingForMs = 10 * 60_000;

export function parsePendingSignIn(saved: string | null, now: number): PendingSignIn | undefined {
  try {
    const value = JSON.parse(saved ?? "null") as PendingSignIn | null;
    if (typeof value?.id !== "string" || typeof value.startedAt !== "number") return undefined;
    return now >= value.startedAt && now - value.startedAt < pendingForMs ? value : undefined;
  } catch {
    return undefined;
  }
}

type ClerkReply = { ok: boolean; status: number; payload: unknown };
type ClerkRequest = (init: { method: "GET" | "POST"; path: string; rotatingTokenNonce?: string; body?: { transfer: true } }) => Promise<ClerkReply>;
type AttemptJSON = { created_session_id?: string | null; first_factor_verification?: { status?: string | null } | null };

/**
 * Finishes a sign-in after Android closed the app while the browser was open. It must run before Clerk
 * loads: Clerk would otherwise use its old token, be given an empty one, and lose the finished sign-in.
 */
export async function finishAfterRestart(url: string, pending: PendingSignIn, request: ClerkRequest) {
  const rotatingTokenNonce = new URL(url).searchParams.get("rotating_token_nonce") ?? undefined;
  const attempt = await send(request, { method: "GET", path: `/client/sign_ins/${pending.id}`, rotatingTokenNonce });
  if (attempt?.first_factor_verification?.status !== "transferable") return Boolean(attempt?.created_session_id);
  const account = await send(request, { method: "POST", path: "/client/sign_ups", body: { transfer: true } });
  return Boolean(account?.created_session_id);
}

async function send(request: ClerkRequest, init: Parameters<ClerkRequest>[0]) {
  const reply = await request(init);
  if (!reply.ok) throw new Error(`Clerk answered ${reply.status} while finishing sign-in`);
  return (reply.payload as { response?: AttemptJSON } | null)?.response;
}

/** A short, exact reason for a failed sign-in, safe to show on screen: no tokens or links. */
export function describeFailure(cause: unknown) {
  const { code, message, errors } = (cause ?? {}) as { code?: unknown; message?: unknown; errors?: { code?: string }[] };
  const name = errors?.[0]?.code ?? (typeof code === "string" ? code : "unknown");
  const text = typeof message === "string" ? message.replace(/\S{60,}/g, "…").slice(0, 160) : "";
  return text ? `${name}: ${text}` : name;
}
