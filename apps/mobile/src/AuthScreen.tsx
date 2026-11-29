import { useSSO } from "@clerk/expo";
import { useSignIn, useSignUp } from "@clerk/expo/legacy";
import { makeRedirectUri } from "expo-auth-session";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Image, Linking, ScrollView, TextInput, useWindowDimensions, View } from "react-native";
import { authFrames } from "./authFrames";
import { AuthWeave } from "./AuthWeave";
import { Button, Label, Press, Teacher, usePalette } from "./ui";

type Mode = "sign-in" | "sign-up";
type Step = "email" | "password" | "verify";
const portraits = [
  { author: "HagosBeyene", link: "https://commons.wikimedia.org/wiki/File:Traditional_Habesha_clothes.jpg", word: "ሰላም", language: "Amharic" },
  { author: "Rod Waddington", link: "https://commons.wikimedia.org/wiki/File:Oromo_Woman,_Ethiopia.jpg", word: "Akkam", language: "Afaan Oromoo" },
  { author: "Rod Waddington", link: "https://commons.wikimedia.org/wiki/File:Tigray_Woman,_Ethiopia.jpg", word: "ሰላም", language: "Tigrinya" },
  { author: "Steve Evans", link: "https://commons.wikimedia.org/wiki/File:Ethiopian_man_portrait.jpg", word: "አመሰግናለሁ", language: "Amharic" },
  { author: "Rod Waddington", link: "https://commons.wikimedia.org/wiki/File:Tigray_Woman_(37677440942).jpg", word: "የቐንየለይ", language: "Tigrinya" },
] as const;

function message(error: unknown) {
  if (error && typeof error === "object" && "errors" in error && Array.isArray(error.errors)) {
    return error.errors.map((entry: { longMessage?: string; message?: string }) => entry.longMessage || entry.message).filter(Boolean).join(" ");
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function Portrait() {
  const color = usePalette();
  const { height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [frame, setFrame] = useState(authFrames[0].length - 1);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value); });
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; listener.remove(); };
  }, []);
  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % portraits.length), 5000);
    return () => clearInterval(timer);
  }, [reduceMotion]);
  useEffect(() => {
    if (reduceMotion) { setFrame(authFrames[index].length - 1); return; }
    setFrame(0);
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      setFrame(step);
      if (step >= authFrames[index].length - 1) clearInterval(timer);
    }, 95);
    return () => clearInterval(timer);
  }, [index, reduceMotion]);
  const item = portraits[index];
  return <View style={{ height: Math.max(236, Math.min(290, height * 0.29)), marginHorizontal: 13, marginTop: 8, borderRadius: 16, overflow: "hidden", backgroundColor: "#dce8d9" }}>
    <View style={{ flex: 1, overflow: "hidden" }}>
      <AuthWeave />
      <Image source={authFrames[index][frame]} resizeMode="contain" accessibilityLabel={`Engraved portrait representing ${item.language}`}
        style={{ position: "absolute", right: 0, bottom: 0, width: "53%", height: "100%" }} />
      <View style={{ position: "absolute", left: 20, top: 13, bottom: 10, justifyContent: "space-between", width: "52%" }}>
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Teacher size={26} />
            <Label strong size={22} style={{ fontFamily: "AuthSerif", letterSpacing: -1 }}>Fidel<Label strong size={21} style={{ color: color.gold }}>.</Label></Label></View>
          <Label strong size={22} style={{ marginTop: 16, lineHeight: 25, letterSpacing: -0.6, fontFamily: "AuthSerif" }}>Some words{"\n"}feel like home.</Label>
        </View>
        <Label muted size={9} style={{ textDecorationLine: "underline" }}>Photo: {item.author}</Label>
      </View>
    </View>
    <View style={{ position: "absolute", right: 15, bottom: 11, flexDirection: "row", gap: 6 }}>
      <Press label="Previous portrait" onPress={() => setIndex((index + portraits.length - 1) % portraits.length)}
        style={{ width: 41, height: 41, borderRadius: 22, borderWidth: 1, borderColor: color.ink, backgroundColor: "#dce8d9", alignItems: "center", justifyContent: "center" }}><Label size={21}>‹</Label></Press>
      <Press label="Next portrait" onPress={() => setIndex((index + 1) % portraits.length)}
        style={{ width: 41, height: 41, borderRadius: 22, borderWidth: 1, borderColor: color.ink, backgroundColor: "#dce8d9", alignItems: "center", justifyContent: "center" }}><Label size={21}>›</Label></Press>
    </View>
  </View>;
}

export function AuthView({ preview = false, onPreviewEnter }: { preview?: boolean; onPreviewEnter?: () => void }) {
  const color = usePalette();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const signIn = useSignIn();
  const signUp = useSignUp();
  const { startSSOFlow } = useSSO();
  const switchMode = () => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setStep("email"); setError(""); };
  async function continueWithGoogle() {
    if (preview) { setError("Google sign-in is available in the installed Fidel app. This Expo Go screen previews the design."); return; }
    setBusy(true); setError("");
    try {
      const result = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: makeRedirectUri({ scheme: "et.fidelapp.mobile", path: "sso-callback" }),
      });
      if (result.createdSessionId) await result.setActive?.({ session: result.createdSessionId });
      else if (result.authSessionResult?.type !== "cancel" && result.authSessionResult?.type !== "dismiss")
        throw new Error("Google sign-in did not finish. Please try again.");
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  async function submit() {
    if (preview) { onPreviewEnter?.(); return; }
    if (!email.trim()) { setError("Enter your email address."); return; }
    if (step === "email") { setStep("password"); setError(""); return; }
    if (!password && step === "password") { setError("Enter your password."); return; }
    setBusy(true); setError("");
    try {
      if (mode === "sign-in") {
        if (!signIn.isLoaded) throw new Error("Sign in is still loading.");
        if (step === "password") {
          const result = await signIn.signIn.create({ identifier: email.trim(), password });
          if (result.status === "complete" && result.createdSessionId) await signIn.setActive({ session: result.createdSessionId });
          else if (result.status === "needs_second_factor") {
            await signIn.signIn.prepareSecondFactor({ strategy: "email_code" }); setStep("verify");
          } else throw new Error("This account needs another sign-in step. Please check your Clerk account settings.");
        } else {
          const result = await signIn.signIn.attemptSecondFactor({ strategy: "email_code", code: code.trim() });
          if (result.status === "complete" && result.createdSessionId) await signIn.setActive({ session: result.createdSessionId });
          else throw new Error("The code could not be verified.");
        }
      } else {
        if (!signUp.isLoaded) throw new Error("Sign up is still loading.");
        if (step === "password") {
          await signUp.signUp.create({ emailAddress: email.trim(), password });
          await signUp.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
          setStep("verify");
        } else {
          const result = await signUp.signUp.attemptEmailAddressVerification({ code: code.trim() });
          if (result.status === "complete" && result.createdSessionId) await signUp.setActive({ session: result.createdSessionId });
          else throw new Error("The code could not be verified.");
        }
      }
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  const field = { minHeight: 46, borderWidth: 1, borderColor: color.line, borderRadius: 6, paddingHorizontal: 12,
    color: color.ink, backgroundColor: color.panel, fontFamily: "Manrope", fontSize: 16 } as const;
  return <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: "#fbfcf9" }} contentContainerStyle={{ width: "100%", maxWidth: 580,
    alignSelf: "center", flexGrow: 1, backgroundColor: "#fbfcf9" }}>
    <Portrait />
    <View style={{ paddingHorizontal: 33, paddingTop: 15, paddingBottom: 18, backgroundColor: "#fbfcf9" }}>
      <Press label="Back to Fidel website" onPress={() => { void Linking.openURL("https://fidelapp.et"); }} style={{ alignSelf: "flex-end", minHeight: 34, justifyContent: "center" }}>
        <Label size={11}>Back to Fidel  ↗</Label>
      </Press>
      <View style={{ alignItems: "center", marginTop: 11, marginBottom: 28 }}>
        <Label size={26} strong style={{ fontFamily: "AuthSerif", letterSpacing: -1, textAlign: "center", lineHeight: 32 }}>
          {step === "verify" ? "Check your email." : mode === "sign-in" ? "Welcome back." : "Begin with a hello."}
        </Label>
        <Label muted size={13} style={{ textAlign: "center" }}>
          {step === "verify" ? `Enter the code sent to ${email}.` : mode === "sign-in" ? "Sign in to continue learning." : "Create an account to keep your progress."}
        </Label>
      </View>
      <View style={{ gap: 18 }}>
        {step === "email" && <>
          <Press label="Continue with Google" disabled={busy} onPress={() => { void continueWithGoogle(); }}
            style={{ minHeight: 46, borderWidth: 1, borderColor: color.line, borderRadius: 6, backgroundColor: "#fbfcf9", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 12 }}>
            <Label strong size={18} style={{ color: "#4285f4" }}>G</Label><Label size={13}>Continue with Google</Label>
          </Press>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ height: 1, flex: 1, backgroundColor: color.line }} /><Label muted size={12}>or</Label><View style={{ height: 1, flex: 1, backgroundColor: color.line }} />
          </View>
        </>}
        {step === "email" ? <View style={{ gap: 7 }}><Label size={12}>Email address</Label><TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail}
          placeholder="Enter your email address" placeholderTextColor={color.muted} style={field} accessibilityLabel="Email address" onSubmitEditing={() => { void submit(); }} returnKeyType="next" /></View> :
          step === "password" ? <View style={{ gap: 7 }}><Label size={12}>Password</Label><TextInput autoCapitalize="none" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} secureTextEntry value={password} onChangeText={setPassword}
            placeholder="Enter your password" placeholderTextColor={color.muted} style={field} accessibilityLabel="Password" onSubmitEditing={() => { void submit(); }} returnKeyType="go" />
            <Press label="Use a different email" onPress={() => setStep("email")} style={{ alignSelf: "flex-end", minHeight: 32, justifyContent: "center" }}><Label muted size={11}>{email} · Change</Label></Press></View> :
          <View style={{ gap: 7 }}><Label size={12}>Email code</Label><TextInput autoComplete="one-time-code" keyboardType="number-pad" value={code} onChangeText={setCode}
            placeholder="Enter your code" placeholderTextColor={color.muted} style={field} accessibilityLabel="Email verification code" /></View>}
        {!!error && <Label size={13} style={{ color: color.error }} >{error}</Label>}
        <Button title={step === "email" ? "Continue" : step === "verify" ? "Verify and continue" : preview ? "Explore sample lessons" : mode === "sign-in" ? "Sign in" : "Create account"}
          primary busy={busy} disabled={busy} onPress={() => { void submit(); }} style={{ minHeight: 47, borderRadius: 6, marginTop: 7 }} />
        <Press label={mode === "sign-in" ? "Create an account" : "Sign in instead"} onPress={switchMode} style={{ alignItems: "center", padding: 12 }}>
          <Label muted size={12}>{mode === "sign-in" ? "Don’t have an account?  " : "Already have an account?  "}
            <Label size={12} style={{ textDecorationLine: "underline", textDecorationColor: "#c85d22" }}>{mode === "sign-in" ? "Sign up" : "Sign in"}</Label></Label>
        </Press>
      </View>
      {preview && <Label muted size={10} style={{ textAlign: "center", marginTop: 12 }}>Expo Go preview · sample lessons only</Label>}
      <View style={{ alignItems: "center", gap: 2, marginTop: 22 }}><Label muted size={10}>Amharic · Afaan Oromoo · Tigrinya</Label>
        <Label muted size={10}>Learn a little. Keep it for a lifetime.</Label></View>
    </View>
  </ScrollView>;
}
