import { isClerkAPIResponseError } from "@clerk/expo";
import { useSignInWithGoogle } from "@clerk/expo/google";
import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { useSignIn, useSignUp } from "@clerk/expo/legacy";
import { useEffect, useRef, useState } from "react";
import { requireOptionalNativeModule } from "expo";
import * as Application from "expo-application";
import * as WebBrowser from "expo-web-browser";
import { BackHandler, Linking, Platform } from "react-native";
import { AuthScreen, type AuthMode } from "./AuthScreen";
import { authPrivacyUrl, authTermsUrl, emailAuthFactor, type AuthStep } from "./auth-flow";
import { reportError } from "../monitoring";
import { forgetPendingSignIn, rememberPendingSignIn, ssoRedirectUrl } from "./sso-recovery";
import { useNewVersionNotice } from "../notifications/useNewVersionNotice";
import { describeFailure, finishFromReturn, watchForReturn } from "./sso-return";
import { authErrorText } from "../i18n/labels";
import { t, TranslatedError } from "../i18n/translate";

type PendingAction = "continue" | "google" | "apple" | "other";
// How long to wait for a return link that arrives after the browser has closed.
const lateReturnMs = 2_000;
// Builds before 13 do not contain Google's in-app sign-in.
const googleInApp = Platform.OS === "android" && requireOptionalNativeModule("ClerkGoogleSignIn") !== null;
// Shown with sign-in problems, so a screenshot tells which build it came from.
const buildLabel = `(Fidel ${Application.nativeBuildVersion ?? "?"})`;
type SignInAttempt = NonNullable<ReturnType<typeof useSignIn>["signIn"]>;

export function AccountAccess({ getHostedCallback, problem }: { getHostedCallback: () => string; problem?: string }) {
  const { startHostedAuth } = useHostedAuth();
  const { startGoogleAuthenticationFlow } = useSignInWithGoogle();
  const login = useSignIn();
  const registration = useSignUp();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [step, setStep] = useState<AuthStep>({ kind: "email" });
  const [pending, setPending] = useState<PendingAction>();
  const [notice, setNotice] = useState<string>();
  const [offerHosted, setOfferHosted] = useState(false);
  const [error, setError] = useState<Error>();
  const opening = useRef(false);
  // A learner who cannot sign in on an old build must still hear about a newer one.
  useNewVersionNotice(true);
  const inAppFailed = useRef(false);

  // Clerk's Expo guide: warming Android's custom tab makes the Google page open faster and more reliably.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync().catch(() => undefined);
    return () => { void WebBrowser.coolDownAsync().catch(() => undefined); };
  }, []);

  function clearState() {
    setStep({ kind: "email" });
    setError(undefined);
    setNotice(undefined);
    setOfferHosted(false);
  }

  useEffect(() => {
    if (mode === "sign-in" && step.kind === "email") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!opening.current) {
        if (step.kind === "email") setMode("sign-in");
        clearState();
      }
      return true;
    });
    return () => back.remove();
  }, [mode, step.kind]);

  function useSecurePage(message: string) {
    setOfferHosted(true);
    setNotice(message);
  }

  async function run(kind: PendingAction, action: () => Promise<void>) {
    if (opening.current) return;
    opening.current = true;
    setPending(kind);
    setError(undefined);
    setNotice(undefined);
    try {
      await action();
    } catch (cause) {
      const first = isClerkAPIResponseError(cause) ? cause.errors[0] : undefined;
      if (first?.code === "native_api_disabled") {
        setError(new Error("Mobile sign-in hasn’t been enabled for Fidel in Clerk yet."));
      } else {
        setError(new TranslatedError(authErrorText(first)));
      }
      setOfferHosted(true);
    } finally {
      opening.current = false;
      setPending(undefined);
    }
  }

  async function sendSignInCode(email: string, attempt: SignInAttempt | undefined = login.signIn) {
    if (!attempt) return false;
    const factor = attempt.supportedFirstFactors?.find((item) => item.strategy === "email_code");
    if (!factor) {
      useSecurePage(t("Open Fidel’s secure page to choose another sign-in method."));
      return false;
    }
    await attempt.prepareFirstFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId });
    setStep({ kind: "code", email, sentAt: Date.now() });
    return true;
  }

  async function sendRecoveryCode(email: string) {
    if (!login.isLoaded) return;
    const attempt = await login.signIn.create({ strategy: "reset_password_email_code", identifier: email });
    if (attempt.status === "needs_first_factor") setStep({ kind: "code", email, recovery: true, sentAt: Date.now() });
    else useSecurePage(t("Continue on Fidel’s secure page to reset your password."));
  }

  async function submitSignIn(email: string, secret: string) {
    if (!login.isLoaded) return;
    let attempt: SignInAttempt;
    switch (step.kind) {
      case "password":
        attempt = await login.signIn.attemptFirstFactor({ strategy: "password", password: secret });
        break;
      case "code":
        attempt = await login.signIn.attemptFirstFactor({
          strategy: step.recovery ? "reset_password_email_code" : "email_code", code: secret,
        });
        break;
      case "new-password":
        attempt = await login.signIn.resetPassword({ password: secret, signOutOfOtherSessions: true });
        break;
      case "email":
        attempt = await login.signIn.create({ identifier: email });
        break;
    }
    if (attempt.status === "complete" && attempt.createdSessionId) {
      await login.setActive({ session: attempt.createdSessionId });
    } else if (step.kind === "code" && step.recovery && attempt.status === "needs_new_password") {
      setStep({ kind: "new-password", email });
    } else if (step.kind === "email" && attempt.status === "needs_first_factor") {
      const factor = emailAuthFactor(attempt.supportedFirstFactors ?? []);
      if (factor === "password") setStep({ kind: "password", email });
      else if (factor === "email_code") await sendSignInCode(email, attempt);
      else useSecurePage(t("Open Fidel’s secure page to choose another sign-in method."));
    } else {
      useSecurePage(t("Your account needs another verification step. Continue on Fidel’s secure page."));
    }
  }

  async function submitSignUp(email: string, secret: string) {
    if (!registration.isLoaded) return;
    const signUp = registration.signUp;
    const attempt = step.kind === "password" ? await signUp.update({ password: secret })
      : step.kind === "code" ? await signUp.attemptEmailAddressVerification({ code: secret })
        : await signUp.create({ emailAddress: email, ...(authTermsUrl && authPrivacyUrl ? { legalAccepted: true } : {}) });
    if (attempt.status === "complete" && attempt.createdSessionId) {
      await registration.setActive({ session: attempt.createdSessionId });
    } else if (step.kind === "email" && attempt.missingFields.includes("password")) {
      setStep({ kind: "password", email });
    } else if (step.kind !== "code" && attempt.unverifiedFields.includes("email_address")) {
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStep({ kind: "code", email, sentAt: Date.now() });
    } else {
      useSecurePage(t("One more account step is required. Continue on Fidel’s secure page."));
    }
  }

  // Signs in on Google's sheet inside Fidel, so Android has no reason to close the app midway.
  function startGoogle() {
    // The browser is the backup, for example on phones without Google Play services.
    if (!googleInApp || inAppFailed.current) return startProvider("google");
    return run("google", async () => {
      try {
        const { createdSessionId, setActive } = await startGoogleAuthenticationFlow();
        if (createdSessionId && setActive) await setActive({ session: createdSessionId });
        else setNotice(t("Google sign-in closed before it finished. {buildLabel}", { buildLabel }));
      } catch (cause) {
        reportError(cause, "google-sign-in:in-app");
        inAppFailed.current = true;
        useSecurePage(`Google sign-in didn’t work inside Fidel. Continue with the same email address, or tap Google again to use the browser. ${buildLabel}\n${describeFailure(cause)}`);
      }
    });
  }

  function startProvider(provider: "google" | "apple") {
    return run(provider, async () => {
      if (!login.isLoaded || !registration.isLoaded) return;
      const { signIn, setActive } = login;
      const redirectUrl = ssoRedirectUrl();
      // Names the step that failed, on screen and in the error report.
      let at = "start";
      const back = watchForReturn(redirectUrl, (onUrl) => Linking.addEventListener("url", ({ url }) => onUrl(url)));
      try {
        const openedBy = await Linking.getInitialURL();
        await signIn.create({ strategy: provider === "google" ? "oauth_google" : "oauth_apple", redirectUrl });
        const page = signIn.firstFactorVerification.externalVerificationRedirectURL;
        if (!page || !signIn.id) throw new Error("Clerk gave no sign-in page");
        at = "browser";
        await rememberPendingSignIn(signIn.id);
        const result = await WebBrowser.openAuthSessionAsync(page.toString(), redirectUrl);
        at = "return";
        let url = result.type === "success" ? result.url : await back.wait(lateReturnMs);
        if (!url) {
          // Android may have rebuilt the screen: the link then opened it instead of arriving as an event.
          const reopenedBy = await Linking.getInitialURL();
          if (reopenedBy !== openedBy && reopenedBy?.startsWith(redirectUrl)) url = reopenedBy;
        }
        if (!url) {
          reportError(new Error("Sign-in page closed without a return link"), `${provider}-sign-in:return`);
          useSecurePage(t("Sign-in closed before it finished. Try again, or continue with the same email address. (return) {buildLabel}", { buildLabel }));
          return;
        }
        at = "finish";
        const session = await finishFromReturn(url, signIn, registration.signUp);
        if (!session) {
          reportError(new Error("Sign-in returned without a session"), `${provider}-sign-in:finish`);
          useSecurePage(t("Continue on Fidel’s secure page to finish signing in. (finish) {buildLabel}", { buildLabel }));
          return;
        }
        at = "activate";
        await setActive({ session });
      } catch (cause) {
        reportError(cause, `${provider}-sign-in:${at}`);
        setNotice(t("Sign-in stopped before it finished. ({at}) {buildLabel}", { at, buildLabel }));
        throw cause;
      } finally {
        back.stop();
        await forgetPendingSignIn();
      }
    });
  }

  return <AuthScreen key={mode} mode={mode} step={step} pending={pending} error={error} notice={notice ?? problem}
    ready={mode === "sign-in" ? login.isLoaded : registration.isLoaded}
    onContinue={(email, secret) => void run("continue", () => mode === "sign-in"
      ? submitSignIn(email, secret) : submitSignUp(email, secret))}
    onGoogle={() => void startGoogle()}
    onEditEmail={clearState}
    onForgotPassword={mode === "sign-in" && step.kind === "password"
      ? () => void run("other", () => sendRecoveryCode(step.email)) : undefined}
    onSecurePage={offerHosted
      ? () => void run("other", async () => { await startHostedAuth({ mode, redirectUrl: getHostedCallback() }); })
      : undefined}
    onUseCode={mode === "sign-in" && step.kind === "password" && login.signIn?.supportedFirstFactors?.some(({ strategy }) => strategy === "email_code")
      ? () => void run("other", async () => { await sendSignInCode(step.email); })
      : undefined}
    onResend={step.kind === "code" ? () => void run("other", async () => {
      if (mode === "sign-in") {
        if (step.recovery) await sendRecoveryCode(step.email);
        else if (await sendSignInCode(step.email)) setNotice(t("A new code was sent."));
      } else if (registration.isLoaded) {
        await registration.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
        setStep({ ...step, sentAt: Date.now() });
        setNotice(t("A new code was sent."));
      }
    }) : undefined}
    onSwitch={() => { clearState(); setMode(mode === "sign-in" ? "sign-up" : "sign-in"); }} />;
}
