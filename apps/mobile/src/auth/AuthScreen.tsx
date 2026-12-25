import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Linking, Platform, ScrollView,
  StyleSheet, Text, TextInput, useAnimatedValue, useWindowDimensions, View, type TextInputProps } from "react-native";
import { authCodeLength, authPrivacyUrl, authResendDelay, authResendSeconds, authTermsUrl, isAuthEmail, normalizeAuthCode, type AuthStep } from "./auth-flow";
import { CodeEnvelope } from "./CodeEnvelope";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { Button, grow, Icon, Label, Press, Problem, row, Teacher, usePalette } from "../ui";
import { errorText, t, tParts, TranslatedError } from "../i18n/translate";
import { LanguageSwitch } from "../shared/LanguageSwitch";

export type AuthMode = "sign-in" | "sign-up";

const portraits = [
  { light: require("../../assets/ui/auth-portraits/1.png"),
    author: "HagosBeyene", title: "Traditional Habesha clothes", license: "CC BY-SA 4.0", file: "Traditional_Habesha_clothes.jpg" },
  { light: require("../../assets/ui/auth-portraits/2.png"),
    author: "Rod Waddington", title: "Oromo Woman, Ethiopia", license: "CC BY-SA 2.0", file: "Oromo_Woman,_Ethiopia.jpg" },
  { light: require("../../assets/ui/auth-portraits/3.png"),
    author: "Rod Waddington", title: "Tigray Woman, Ethiopia", license: "CC BY-SA 2.0", file: "Tigray_Woman,_Ethiopia.jpg" },
  { light: require("../../assets/ui/auth-portraits/4.png"),
    author: "Steve Evans", title: "Ethiopian man portrait", license: "CC BY 2.0", file: "Ethiopian_man_portrait.jpg" },
  { light: require("../../assets/ui/auth-portraits/5.png"),
    author: "Rod Waddington", title: "Tigray Woman", license: "CC BY-SA 2.0", file: "Tigray_Woman_(37677440942).jpg" },
];
const weave = require("../../assets/ui/auth-portraits/weave.png");
// The dark card's light photo ground: a soft left-to-right fade, drawn with views so no gradient library is needed.
const photoGround = "#dce8d9";
// Overlapping layers, each running to the right edge, so there are no seams; each layer adds just enough to follow a smoothstep curve.
const fadeCount = 48;
const fadeCurve = (t: number) => t * t * (3 - 2 * t);
const fadeSteps = Array.from({ length: fadeCount }, (_, step) => {
  const before = fadeCurve(step / fadeCount), after = fadeCurve((step + 1) / fadeCount);
  return { left: `${(step / fadeCount) * 58}%` as const, opacity: 1 - (1 - after) / (1 - before) };
});
// Noel’s ink, which stays dark on the light green scene in both themes.
const sceneInk = "#173b30";
const googleMark =require("../../assets/ui/auth-portraits/google.png");

function AuthPortrait({ mode, wide }: { mode: AuthMode; wide: boolean }) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const motion = useAnimatedValue(1);
  const [index, setIndex] = useState(mode === "sign-in" ? portraits.length - 1 : 1);
  const portrait = portraits[index];
  // Dark mode keeps the photo on its light ground and fades it into a deep-green card, so the engraving never goes muddy.
  const art = color.dark ? "#24483b" : "#dce8d9";
  const cardInk = color.dark ? "#f3f1e8" : color.ink;

  useEffect(() => {
    if (reduced !== false) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % portraits.length), 7000);
    return () => clearInterval(timer);
  }, [reduced]);

  useEffect(() => {
    motion.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const entrance = Animated.timing(motion, { toValue: 1, duration: 430, useNativeDriver: true });
    entrance.start();
    return () => entrance.stop();
  }, [index, motion, reduced]);

  return <View style={[styles.art, wide && styles.artWide, { backgroundColor: art }]}>
    {color.dark && <View pointerEvents="none" style={[styles.photoGround, wide && styles.photoGroundWide]}>
      {fadeSteps.map(({ left, opacity }, step) => <View key={step} style={[styles.fadeLayer, { left, backgroundColor: photoGround, opacity }]} />)}
    </View>}
    <Animated.View pointerEvents="none" style={[styles.portraitFrame, wide && styles.portraitFrameWide, {
      opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
      transform: [{ translateX: motion.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
    }]}>
      <Image accessible={false} source={portrait.light}
        resizeMode="contain" style={styles.portrait} />
    </Animated.View>
    <Image accessible={false} pointerEvents="none" source={weave} resizeMode="repeat" style={styles.weave} />
    <View style={styles.artCopy} pointerEvents="none">
      <View style={[row, styles.brand]}><Teacher size={28} />
        <Text style={[styles.brandText, { color: cardInk }]}>Fidel<Text style={{ color: color.gold }}>.</Text></Text>
      </View>
      <Text style={[styles.statement, { color: cardInk }]}>{t("Some words\nfeel like home.")}</Text>
    </View>
    <View style={styles.galleryFooter}>
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.dots}>
        {portraits.map(({ file }, position) => <View key={file} style={[styles.dot, {
          backgroundColor: color.ink, opacity: position === index ? 1 : 0.35, width: position === index ? 18 : 5,
        }]} />)}
      </View>
      <Press label={t("Photo: {title} by {author}, {license}, engraved adaptation", portrait)}
        style={styles.credit} onPress={() => {
          void Linking.openURL("https://commons.wikimedia.org/wiki/File:" + portrait.file).catch(() => undefined);
        }}>
        <Label muted size={10}>{t("Photo: {author}", { author: portrait.author })}</Label>
      </Press>
    </View>
  </View>;
}

function AuthField({ label, end, ...input }: TextInputProps & { label: string; end?: ReactNode }) {
  const color = usePalette();
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Label size={13}>{label}</Label>
    <View style={[row, styles.inputRow, { borderColor: focused ? color.gold : color.line, backgroundColor: color.panel }]}>
      <TextInput accessibilityLabel={label} underlineColorAndroid="transparent" placeholderTextColor={color.muted} {...input}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[grow, styles.input, { color: color.ink }]} />
      {end}
    </View>
  </View>;
}

function AuthLink({ title, disabled, onPress, underline = true }: { title: string; disabled?: boolean; onPress: () => void; underline?: boolean }) {
  return <Press label={title} onPress={onPress} disabled={disabled} style={styles.link}>
    <Label size={13} style={underline ? styles.underline : undefined}>{title}</Label>
  </Press>;
}

export function AuthScreen({ mode, step, onContinue, onSwitch, onExit, onEditEmail, onGoogle, onApple, onForgotPassword, onSecurePage, onUseCode, onResend, notice,
  pending, ready = true, error, preview }: {
  mode: AuthMode;
  step: AuthStep;
  onContinue: (email: string, secret: string) => void;
  onSwitch: () => void;
  onExit?: () => void;
  onEditEmail: () => void;
  onGoogle: () => void;
  /** Shown only when passed. Apple sign-in is off until it is set up in Clerk. */
  onApple?: () => void;
  onForgotPassword?: () => void;
  onSecurePage?: () => void;
  onUseCode?: () => void;
  onResend?: () => void;
  notice?: string;
  pending?: "continue" | "google" | "apple" | "other";
  ready?: boolean;
  error?: unknown;
  preview?: boolean;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const entrance = useAnimatedValue(1);
  const { width, height } = useWindowDimensions();
  const wide = width >= 740;
  const signIn = mode === "sign-in";
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);
  const [codeFocused, setCodeFocused] = useState(false);
  // The problem the learner has already answered by typing again.
  const [answered, setAnswered] = useState<unknown>();
  const codeInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [now, setNow] = useState(Date.now);
  const [linkError, setLinkError] = useState<string>();
  const emailStep = step.kind === "email";
  const codeStep = step.kind === "code";
  const newPassword = step.kind === "new-password";
  const deadline = codeStep ? step.sentAt + authResendDelay : 0;
  const remaining = authResendSeconds(deadline, now);
  const disabled = !!pending || !ready;
  const failed = codeStep && !!error && error !== answered;
  const wrongCode = failed && secret.length === authCodeLength;
  const valid = emailStep ? isAuthEmail(email) : codeStep ? secret.length === authCodeLength : secret.length > 0;
  const submit = () => {
    if (!disabled && valid) onContinue(emailStep ? email.trim() : step.email, emailStep ? "" : secret);
  };

  useEffect(() => {
    setSecret("");
    setVisible(false);
    setLinkError(undefined);
  }, [step.kind, deadline]);

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [deadline]);

  // Checking a code closes the keyboard, so bring it back for another try.
  useEffect(() => {
    if (failed) codeInput.current?.focus();
  }, [failed]);

  function changeCode(value: string) {
    // After a wrong code the boxes are full, so the next digit starts a new code.
    const retyped = wrongCode && value.length > secret.length && value.startsWith(secret);
    setAnswered(error);
    setSecret(normalizeAuthCode(retyped ? value.slice(secret.length) : value));
  }

  function openLink(url: string, failure: string) {
    setLinkError(undefined);
    void Linking.openURL(url).catch(() => setLinkError(failure));
  }

  function openMail() {
    setLinkError(undefined);
    const mail = Platform.OS === "ios" ? Linking.openURL("message://").catch(() => Linking.openURL("mailto:")) : Linking.openURL("mailto:");
    void mail.catch(() => setLinkError(t("Couldn’t open a mail app. Open your inbox to find the code.")));
  }

  useEffect(() => {
    entrance.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(entrance, { toValue: 1, duration: 250, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [entrance, reduced, step.kind]);

  return <KeyboardAvoidingView style={[grow, { backgroundColor: color.paper }]} behavior={Platform.OS === "ios" || codeStep ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, wide && emailStep && styles.layoutWide]}>
      {emailStep && <View style={wide && grow}><LanguageSwitch disabled={disabled} /><AuthPortrait mode={mode} wide={wide} /></View>}
      <View style={[styles.access, wide && grow]}>
        {codeStep && <View>
          <CodeEnvelope progress={secret.length / authCodeLength} failed={wrongCode} height={height < 680 ? 104 : height < 780 ? 138 : 184} />
          <Press label={t("Back")} style={styles.codeBack} disabled={disabled} onPress={onEditEmail}>
            <View style={styles.codeBackCircle}><Icon name="back" size={18} tint={sceneInk} /></View>
          </Press>
        </View>}
        {!emailStep && !codeStep && <Press label={t("Back")} style={styles.back} disabled={disabled}
          onPress={onEditEmail}><Icon name="back" /></Press>}
        <Animated.View style={[styles.form, { opacity: entrance, transform: [
          { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
        ] }]}>
          <View style={[styles.intro, codeStep && styles.codeIntro]}>
            <Text accessibilityRole="header" style={[styles.title, (emailStep || codeStep) && styles.center, { color: color.ink }]}>
              {codeStep ? t("Check your email") : newPassword ? t("Choose a new password.") :
                !emailStep ? signIn ? t("Enter your password.") : t("Create a password.") : signIn ? t("Welcome back.") : t("Begin with a hello.")}
            </Text>
            {emailStep ? <Label muted size={15} style={styles.center}>{signIn
              ? t("Pick up right where you left off.") : t("Create your account to start learning.")}</Label>
              : <Press label={t("Edit email address {email}", { email: step.email })} disabled={disabled} onPress={onEditEmail}
                  style={[row, styles.emailChip, codeStep && styles.codeChip, { borderColor: color.line, backgroundColor: color.tint }]}>
                  <Label size={13} numberOfLines={1} style={styles.chipText}>{step.email}</Label><Label size={16}>✎</Label>
                </Press>}
          </View>
          {emailStep && <>
            {onApple && <Press label={t("Continue with Apple")} disabled={disabled} onPress={onApple}
              style={[row, styles.provider, { backgroundColor: color.action, borderColor: color.action }]}>
              {pending === "apple" && <ActivityIndicator color={color.actionInk} />}
              <Label strong style={{ color: color.actionInk }}>{t("Continue with Apple")}</Label>
            </Press>}
            <Press label={t("Continue with Google")} disabled={disabled} onPress={onGoogle}
              style={[row, styles.provider, { borderColor: color.line }]}>
              {pending === "google" ? <ActivityIndicator color={color.ink} /> : <Image accessible={false} source={googleMark} style={styles.googleMark} />}
              <Label strong>{t("Continue with Google")}</Label>
            </Press>
            <View style={row}><View style={[grow, styles.divider, { backgroundColor: color.line }]} />
              <Label muted size={13}>{t("or use email")}</Label><View style={[grow, styles.divider, { backgroundColor: color.line }]} /></View>
          </>}
          {emailStep ? <AuthField key="email" label={t("Email address")} value={email} onChangeText={setEmail}
            placeholder={t("you@email.com")} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address"
            returnKeyType="go" editable={!disabled} onSubmitEditing={submit} /> :
            codeStep ? <View>
              <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.codeRow}>
                {Array.from({ length: authCodeLength }, (_, index) => <View key={index} style={[styles.codeBox, {
                  backgroundColor: color.panel,
                  borderColor: wrongCode ? color.error : codeFocused && index === Math.min(secret.length, authCodeLength - 1) ? color.gold
                    : secret[index] ? color.ink : color.line,
                }]}><Label strong size={23}>{secret[index] ?? ""}</Label></View>)}
              </View>
              <TextInput ref={codeInput} key="code" accessibilityLabel={t("Six-digit verification code")} value={secret}
                onChangeText={changeCode} autoFocus={!preview}
                autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"} keyboardType="number-pad"
                returnKeyType="go" editable={!disabled} onSubmitEditing={submit} caretHidden
                onFocus={() => setCodeFocused(true)} onBlur={() => setCodeFocused(false)} style={styles.codeInput} />
            </View> :
              <AuthField key="password" label={t("Password")} value={secret} onChangeText={setSecret}
                autoFocus={!preview} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete={signIn && !newPassword ? "current-password" : "new-password"}
                returnKeyType="go" editable={!disabled} onSubmitEditing={submit}
                end={<AuthLink title={visible ? t("Hide") : t("Show")} disabled={disabled} onPress={() => setVisible(!visible)} />} />}
          {onForgotPassword && <View style={styles.recover}>
            <AuthLink title={t("Forgot password?")} disabled={disabled} onPress={onForgotPassword} />
          </View>}
          {codeStep ? failed && <View accessibilityRole="alert"><Label size={14} style={[styles.center, { color: color.error }]}>
            {errorText(error, "That didn’t work. Please try again.")}</Label></View> : !!error && <Problem error={error} />}
          {linkError && <Problem error={new TranslatedError(linkError)} />}
          {notice && <View accessibilityLiveRegion="polite"><Label muted size={13} style={codeStep && styles.center}>{notice}</Label></View>}
          <Button title={emailStep ? t("Continue") : codeStep ? t("Verify") : newPassword ? t("Reset password") : signIn ? t("Sign in") : t("Create account")}
            kind="gold" busy={pending === "continue"} disabled={disabled || !valid} onPress={submit} style={styles.continue} />
          {codeStep && <View style={styles.codeLinks}>
            {onResend && (remaining > 0
              ? <Label muted size={13}>{t("Resend in {time}", { time: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` })}</Label>
              : <AuthLink title={t("Resend code")} disabled={disabled} onPress={onResend} />)}
            <AuthLink title={t("Open mail app")} disabled={disabled} onPress={openMail} />
          </View>}
          {onUseCode && <AuthLink title={t("Email me a code instead")} disabled={disabled} onPress={onUseCode} />}
          {onSecurePage && <AuthLink title={t("Continue on Fidel’s secure page")} disabled={disabled} onPress={onSecurePage} />}
        </Animated.View>
        {emailStep && <>
          <View style={styles.inlineLinks}>
            <Label muted size={13}>{signIn ? t("New here?") : t("Already have an account?")}</Label>
            <AuthLink title={signIn ? t("Create an account") : t("Sign in")} disabled={!!pending} onPress={onSwitch} />
          </View>
          {authTermsUrl && authPrivacyUrl && <Text style={[styles.legal, { color: color.muted }]}>
            {tParts("By continuing, you agree to the {terms} and {privacy}.").map((part) => part === "{terms}"
              ? <Text key={part} accessibilityRole="link" style={styles.underline} onPress={() => openLink(authTermsUrl, t("Couldn’t open the Terms."))}>{t("Terms")}</Text>
              : part === "{privacy}"
              ? <Text key={part} accessibilityRole="link" style={styles.underline} onPress={() => openLink(authPrivacyUrl, t("Couldn’t open the Privacy Policy."))}>{t("Privacy Policy")}</Text>
              : part)}
          </Text>}
          {preview && onExit && <View style={styles.previewExit}>
            <AuthLink title="Exit auth preview" onPress={onExit} />
          </View>}
        </>}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: "100%", maxWidth: 510, alignSelf: "center", padding: 16, paddingBottom: 24, gap: 18 },
  layoutWide: { maxWidth: 1010, flexDirection: "row", alignItems: "center", gap: 30, padding: 25 },
  art: { minHeight: 192, borderRadius: 22, overflow: "hidden" },
  artWide: { minHeight: 460 },
  artCopy: { paddingTop: 14, paddingHorizontal: 19, gap: 13 },
  brand: { gap: 5 },
  brandText: { fontFamily: "Merriweather", fontSize: 24, letterSpacing: -0.8 },
  statement: { fontFamily: "Merriweather", fontSize: 21, lineHeight: 25, letterSpacing: -0.55 },
  portraitFrame: { position: "absolute", right: -6, width: "55%", top: 3, bottom: -10 },
  portraitFrameWide: { width: "76%", top: 112, bottom: 18 },
  portrait: { width: "100%", height: "100%" },
  photoGround: { position: "absolute", right: 0, top: 0, bottom: 0, width: "70%" },
  photoGroundWide: { width: "100%", top: "18%" },
  fadeLayer: { position: "absolute", top: 0, bottom: 0, right: 0 },
  weave: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  galleryFooter: { position: "absolute", left: 19, bottom: 3 },
  dots: { ...row, gap: 4, position: "absolute", top: 4 },
  dot: { height: 5, borderRadius: 4 },
  credit: { justifyContent: "flex-end", minHeight: 44 },
  access: { paddingHorizontal: 5, gap: 9 },
  back: { width: 44, height: 44, justifyContent: "center", alignItems: "center" },
  form: { gap: 13 },
  intro: { gap: 7, marginBottom: 5 },
  title: { fontFamily: "Merriweather", fontSize: 25, lineHeight: 33, letterSpacing: -0.55 },
  center: { textAlign: "center" },
  provider: { minHeight: 50, borderWidth: 1, borderRadius: 13, paddingHorizontal: 8, justifyContent: "center" },
  googleMark: { width: 17, height: 17 },
  divider: { height: 1 },
  field: { gap: 6 },
  inputRow: { borderRadius: 13, borderWidth: 1, paddingHorizontal: 12 },
  input: { minHeight: 48, fontFamily: "Manrope", fontSize: 16, paddingVertical: 7 },
  continue: { minHeight: 50, borderRadius: 13 },
  emailChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 13, minHeight: 44, alignSelf: "flex-start", maxWidth: "100%" },
  chipText: { flexShrink: 1 },
  recover: { alignItems: "flex-end", marginTop: -8 },
  codeBack: { position: "absolute", left: 6, top: 6, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  codeBackCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#fff9e9", alignItems: "center", justifyContent: "center" },
  codeIntro: { alignItems: "center", marginTop: 5, marginBottom: 1 },
  codeChip: { alignSelf: "center" },
  codeRow: { flexDirection: "row", gap: 6 },
  codeBox: { flex: 1, minWidth: 0, height: 55, borderWidth: 1.5, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  codeInput: { ...StyleSheet.absoluteFill, color: "transparent", backgroundColor: "transparent", fontSize: 18 },
  codeLinks: { ...row, flexWrap: "wrap", justifyContent: "center", columnGap: 24, minHeight: 44 },
  inlineLinks: { ...row, justifyContent: "center", flexWrap: "wrap", gap: 5 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  underline: { textDecorationLine: "underline" },
  legal: { textAlign: "center", fontFamily: "Manrope", fontSize: 12, lineHeight: 19, paddingTop: 12 },
  previewExit: { alignItems: "center", marginTop: 4 },
});
