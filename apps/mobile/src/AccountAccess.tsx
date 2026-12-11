import { isClerkAPIResponseError, useSSO } from "@clerk/expo";
import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { useSignIn, useSignUp } from "@clerk/expo/legacy";
import { useEffect, useRef, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { BackHandler, Linking, Platform } from "react-native";
import { AuthScreen, type AuthMode } from "./AuthScreen";
import { emailAuthFactor, type AuthStep } from "./auth-flow";

type PendingAction = "continue" | "google" | "other";
type SignInAttempt = NonNullable<ReturnType<typeof useSignIn>["signIn"]>;

export function AccountAccess({ getHostedCallback }: { getHostedCallback: () => string }) {
  const { startHostedAuth } = useHostedAuth();
  const { startSSOFlow } = useSSO();
  const login = useSignIn();
  const registration = useSignUp();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [step, setStep] = useState<AuthStep>({ kind: "email" });
  const [pending, setPending] = useState<PendingAction>();
  const [notice, setNotice] = useState<string>();
  const [offerHosted, setOfferHosted] = useState(false);
  const [error, setError] = useState<Error>();
  const opening = useRef(false);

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
        setError(new Error(first?.longMessage ?? first?.message ?? "We couldn’t finish that step. Please try again."));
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
      useSecurePage("Open Fidel’s secure page to choose another sign-in method.");
      return false;
    }
    await attempt.prepareFirstFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId });
    setStep({ kind: "code", email });
    return true;
  }

  async function submitSignIn(email: string, secret: string) {
    if (!login.isLoaded) return;
    const attempt = step.kind === "password"
      ? await login.signIn.attemptFirstFactor({ strategy: "password", password: secret })
      : step.kind === "code"
        ? await login.signIn.attemptFirstFactor({ strategy: "email_code", code: secret })
        : await login.signIn.create({ identifier: email });
    if (attempt.status === "complete" && attempt.createdSessionId) {
      await login.setActive({ session: attempt.createdSessionId });
    } else if (step.kind === "email" && attempt.status === "needs_first_factor") {
      const factor = emailAuthFactor(attempt.supportedFirstFactors ?? []);
      if (factor === "password") setStep({ kind: "password", email });
      else if (factor === "email_code") await sendSignInCode(email, attempt);
      else useSecurePage("Open Fidel’s secure page to choose another sign-in method.");
    } else {
      useSecurePage("Your account needs another verification step. Continue on Fidel’s secure page.");
    }
  }

  async function submitSignUp(email: string, secret: string) {
    if (!registration.isLoaded) return;
    const signUp = registration.signUp;
    const attempt = step.kind === "password" ? await signUp.update({ password: secret })
      : step.kind === "code" ? await signUp.attemptEmailAddressVerification({ code: secret })
        : await signUp.create({ emailAddress: email });
    if (attempt.status === "complete" && attempt.createdSessionId) {
      await registration.setActive({ session: attempt.createdSessionId });
    } else if (step.kind === "email" && attempt.missingFields.includes("password")) {
      setStep({ kind: "password", email });
    } else if (step.kind !== "code" && attempt.unverifiedFields.includes("email_address")) {
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStep({ kind: "code", email });
    } else {
      useSecurePage("One more account step is required. Continue on Fidel’s secure page.");
    }
  }

  return <AuthScreen key={mode} mode={mode} step={step} pending={pending} error={error} notice={notice}
    ready={mode === "sign-in" ? login.isLoaded : registration.isLoaded}
    onContinue={(email, secret) => void run("continue", () => mode === "sign-in"
      ? submitSignIn(email, secret) : submitSignUp(email, secret))}
    onGoogle={() => void run("google", async () => {
      const result = await startSSOFlow({ strategy: "oauth_google" });
      if (result.createdSessionId && result.setActive) await result.setActive({ session: result.createdSessionId });
      else if (result.authSessionResult?.type === "success") useSecurePage("Continue on Fidel’s secure page to finish signing in.");
    })}
    onExit={() => void Linking.openURL("https://fidel.vercel.app").catch(() => setError(new Error("Couldn’t open Fidel’s website.")))}
    onEditEmail={clearState}
    onSecurePage={offerHosted || (mode === "sign-in" && step.kind === "password")
      ? () => void run("other", async () => { await startHostedAuth({ mode, redirectUrl: getHostedCallback() }); })
      : undefined}
    onUseCode={mode === "sign-in" && step.kind === "password" && login.signIn?.supportedFirstFactors?.some(({ strategy }) => strategy === "email_code")
      ? () => void run("other", async () => { await sendSignInCode(step.email); })
      : undefined}
    onResend={step.kind === "code" ? () => void run("other", async () => {
      if (mode === "sign-in") {
        if (await sendSignInCode(step.email)) setNotice("A new code was sent.");
      } else if (registration.isLoaded) {
        await registration.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
        setNotice("A new code was sent.");
      }
    }) : undefined}
    onSwitch={() => { clearState(); setMode(mode === "sign-in" ? "sign-up" : "sign-in"); }} />;
}
