import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Linking, Platform, ScrollView,
  StyleSheet, Text, TextInput, useAnimatedValue, useWindowDimensions, View, type TextInputProps } from "react-native";
import { isAuthEmail, type AuthStep } from "./auth-flow";
import { useReducedLessonMotion } from "./lesson-motion";
import { Button, grow, Icon, Label, Press, Problem, row, Teacher, usePalette } from "./ui";

export type AuthMode = "sign-in" | "sign-up";

const portraits = [
  { light: require("../assets/ui/auth-portraits/1.png"), dark: require("../assets/ui/auth-portraits/1-dark.png"),
    author: "HagosBeyene", title: "Traditional Habesha clothes", license: "CC BY-SA 4.0", file: "Traditional_Habesha_clothes.jpg" },
  { light: require("../assets/ui/auth-portraits/2.png"), dark: require("../assets/ui/auth-portraits/2-dark.png"),
    author: "Rod Waddington", title: "Oromo Woman, Ethiopia", license: "CC BY-SA 2.0", file: "Oromo_Woman,_Ethiopia.jpg" },
  { light: require("../assets/ui/auth-portraits/3.png"), dark: require("../assets/ui/auth-portraits/3-dark.png"),
    author: "Rod Waddington", title: "Tigray Woman, Ethiopia", license: "CC BY-SA 2.0", file: "Tigray_Woman,_Ethiopia.jpg" },
  { light: require("../assets/ui/auth-portraits/4.png"), dark: require("../assets/ui/auth-portraits/4-dark.png"),
    author: "Steve Evans", title: "Ethiopian man portrait", license: "CC BY 2.0", file: "Ethiopian_man_portrait.jpg" },
  { light: require("../assets/ui/auth-portraits/5.png"), dark: require("../assets/ui/auth-portraits/5-dark.png"),
    author: "Rod Waddington", title: "Tigray Woman", license: "CC BY-SA 2.0", file: "Tigray_Woman_(37677440942).jpg" },
];
const weave = require("../assets/ui/auth-portraits/weave.png");
const googleMark = require("../assets/ui/auth-portraits/google.png");

function AuthPortrait({ mode, wide }: { mode: AuthMode; wide: boolean }) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const motion = useAnimatedValue(1);
  const [index, setIndex] = useState(mode === "sign-in" ? portraits.length - 1 : 1);
  const portrait = portraits[index];
  const art = color.dark ? "#26382c" : "#dce8d9";

  useEffect(() => {
    motion.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const entrance = Animated.timing(motion, { toValue: 1, duration: 430, useNativeDriver: true });
    entrance.start();
    return () => entrance.stop();
  }, [index, motion, reduced]);

  const changePortrait = (direction: -1 | 1) => setIndex((current) => (current + direction + portraits.length) % portraits.length);
  return <View style={[styles.art, wide && styles.artWide, { backgroundColor: art }]}>
    <Animated.View pointerEvents="none" style={[styles.portraitFrame, wide && styles.portraitFrameWide, {
      opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
      transform: [{ translateX: motion.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
    }]}>
      <Image accessible accessibilityLabel={"Engraved portrait: " + portrait.title} source={color.dark ? portrait.dark : portrait.light}
        resizeMode="contain" style={styles.portrait} />
    </Animated.View>
    <Image accessible={false} pointerEvents="none" source={weave} resizeMode="repeat" style={[styles.weave, color.dark && { opacity: 0.65 }]} />
    <View style={styles.artCopy} pointerEvents="none">
      <View style={[row, styles.brand]}><Teacher size={28} />
        <Text style={[styles.brandText, { color: color.ink }]}>Fidel<Text style={{ color: color.gold }}>.</Text></Text>
      </View>
      <Text style={[styles.statement, { color: color.ink }]}>Some words{"\n"}feel like home.</Text>
    </View>
    <View style={[row, styles.galleryFooter]}>
      <Press label={"Photo: " + portrait.title + " by " + portrait.author + ", " + portrait.license + ", engraved adaptation"}
        style={[grow, styles.credit]} onPress={() => {
          void Linking.openURL("https://commons.wikimedia.org/wiki/File:" + portrait.file).catch(() => undefined);
        }}>
        <Label muted size={10}>Photo: {portrait.author}</Label>
      </Press>
      {([-1, 1] as const).map((direction) => <Press key={direction} label={direction < 0 ? "Previous portrait" : "Next portrait"}
        style={[styles.galleryButton, { borderColor: color.ink, backgroundColor: art }]} onPress={() => changePortrait(direction)}>
        <View style={{ transform: [{ rotate: direction < 0 ? "90deg" : "-90deg" }] }}><Icon name="chevron" size={17} /></View>
      </Press>)}
    </View>
  </View>;
}

function AuthField({ label, end, ...input }: TextInputProps & { label: string; end?: ReactNode }) {
  const color = usePalette();
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Label size={13}>{label}</Label>
    <View style={[row, styles.inputRow, { borderColor: focused ? color.action : color.line, backgroundColor: color.panel }]}>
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

export function AuthScreen({ mode, step, onContinue, onSwitch, onExit, onEditEmail, onGoogle, onSecurePage, onUseCode, onResend, notice,
  pending, ready = true, error, preview }: {
  mode: AuthMode;
  step: AuthStep;
  onContinue: (email: string, secret: string) => void;
  onSwitch: () => void;
  onExit: () => void;
  onEditEmail: () => void;
  onGoogle: () => void;
  onSecurePage?: () => void;
  onUseCode?: () => void;
  onResend?: () => void;
  notice?: string;
  pending?: "continue" | "google" | "other";
  ready?: boolean;
  error?: unknown;
  preview?: boolean;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const entrance = useAnimatedValue(1);
  const { width } = useWindowDimensions();
  const wide = width >= 740;
  const signIn = mode === "sign-in";
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);
  const emailStep = step.kind === "email";
  const codeStep = step.kind === "code";
  const disabled = !!pending || !ready;
  const valid = emailStep ? isAuthEmail(email) : codeStep ? secret.length === 6 : secret.length > 0;
  const submit = () => {
    if (!disabled && (preview || valid)) onContinue(emailStep ? email.trim() : step.email, emailStep ? "" : secret);
  };

  useEffect(() => {
    setSecret("");
    setVisible(false);
  }, [step.kind]);

  useEffect(() => {
    entrance.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(entrance, { toValue: 1, duration: 250, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [entrance, reduced, step.kind]);

  return <KeyboardAvoidingView style={[grow, { backgroundColor: color.paper }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, wide && styles.layoutWide]}>
      <View style={wide && grow}><AuthPortrait mode={mode} wide={wide} /></View>
      <View style={[styles.access, wide && grow]}>
        <View style={[row, styles.exit]}>
          {preview && <Label muted size={11} style={grow}>Design preview</Label>}
          <AuthLink title="Back to Fidel ↗" underline={false} onPress={onExit} disabled={!!pending} />
        </View>
        <Animated.View style={[styles.form, { opacity: entrance, transform: [
          { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
        ] }]}>
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>
              {codeStep ? "Check your email." : !emailStep ? signIn ? "Enter your password." : "Create a password." : signIn ? "Welcome back." : "Begin with a hello."}
            </Text>
            <Label muted size={14} style={styles.center}>{emailStep
              ? signIn ? "Sign in to continue learning." : "Create your account to start learning."
              : codeStep && preview ? "This is a sample verification screen." : step.email}</Label>
          </View>
          {emailStep && <>
            <Press label="Continue with Google" disabled={disabled} onPress={onGoogle}
              style={[row, styles.google, { borderColor: color.line }]}>
              {pending === "google" ? <ActivityIndicator color={color.ink} /> : <Image accessible={false} source={googleMark} style={styles.googleMark} />}
              <Label>Continue with Google</Label>
            </Press>
            <View style={row}><View style={[grow, styles.divider, { backgroundColor: color.line }]} />
              <Label muted size={13}>or</Label><View style={[grow, styles.divider, { backgroundColor: color.line }]} /></View>
          </>}
          {emailStep ? <AuthField key="email" label="Email address" value={email} onChangeText={setEmail}
            autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address"
            returnKeyType="go" editable={!disabled} onSubmitEditing={submit} /> :
            codeStep ? <AuthField key="code" label="Verification code" value={secret} onChangeText={(value) => setSecret(value.replace(/\D/g, ""))}
              autoFocus={!preview} autoComplete="one-time-code" keyboardType="number-pad" maxLength={6} returnKeyType="go" editable={!disabled} onSubmitEditing={submit} /> :
              <AuthField key="password" label="Password" value={secret} onChangeText={setSecret}
                autoFocus={!preview} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete={signIn ? "current-password" : "new-password"}
                returnKeyType="go" editable={!disabled} onSubmitEditing={submit}
                end={<AuthLink title={visible ? "Hide" : "Show"} disabled={disabled} onPress={() => setVisible(!visible)} />} />}
          {!!error && <Problem error={error} />}
          {notice && <View accessibilityLiveRegion="polite"><Label muted size={13}>{notice}</Label></View>}
          <Button title={emailStep ? "Continue" : codeStep ? "Verify email" : signIn ? "Sign in" : "Create account"}
            primary busy={pending === "continue"} disabled={disabled || (!preview && !valid)} onPress={submit} style={styles.continue} />
          {!emailStep && <View style={styles.inlineLinks}>
            <AuthLink title="Use a different email" disabled={disabled} onPress={onEditEmail} />
            {onUseCode && <AuthLink title="Email me a code instead" disabled={disabled} onPress={onUseCode} />}
            {onResend && <AuthLink title="Resend code" disabled={disabled} onPress={onResend} />}
          </View>}
          {onSecurePage && <AuthLink title={signIn && step.kind === "password" && !notice && !error ? "Forgot password?" : "Continue on Fidel’s secure page"}
            disabled={disabled} onPress={onSecurePage} />}
        </Animated.View>
        <View style={styles.inlineLinks}>
          <Label muted size={13}>{signIn ? "Don’t have an account?" : "Already have an account?"}</Label>
          <AuthLink title={signIn ? "Sign up" : "Sign in"} disabled={!!pending} onPress={onSwitch} />
        </View>
        <View style={styles.footer}>
          <Label muted size={11} style={styles.center}>Amharic · Afaan Oromoo · Tigrinya</Label>
          <Label muted size={11} style={styles.center}>Learn a little. Keep it for a lifetime.</Label>
        </View>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 1010, alignSelf: "center", padding: 12, paddingBottom: 34, gap: 13 },
  layoutWide: { flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 30, padding: 25 },
  art: { minHeight: 250, borderRadius: 16, overflow: "hidden" },
  artWide: { minHeight: 460 },
  artCopy: { paddingTop: 14, paddingHorizontal: 19, gap: 13 },
  brand: { gap: 5 },
  brandText: { fontFamily: "Merriweather", fontSize: 24, letterSpacing: -0.8 },
  statement: { fontFamily: "Merriweather", fontSize: 21, lineHeight: 25, letterSpacing: -0.55 },
  portraitFrame: { position: "absolute", right: -4, width: "58%", top: 10, bottom: 10 },
  portraitFrameWide: { width: "76%", top: 112, bottom: 18 },
  portrait: { width: "100%", height: "100%" },
  weave: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  galleryFooter: { position: "absolute", left: 19, right: 14, bottom: 10, gap: 6, alignItems: "flex-end" },
  galleryButton: { minWidth: 44, minHeight: 44, borderWidth: 1, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  credit: { justifyContent: "flex-end", minHeight: 44 },
  access: { paddingHorizontal: 20, gap: 12 },
  exit: { justifyContent: "flex-end" },
  form: { gap: 18 },
  intro: { gap: 4, marginBottom: 5 },
  title: { fontFamily: "Merriweather", fontSize: 24, lineHeight: 31, letterSpacing: -0.55, textAlign: "center" },
  center: { textAlign: "center" },
  google: { minHeight: 46, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8, justifyContent: "center" },
  googleMark: { width: 17, height: 17 },
  divider: { height: 1 },
  field: { gap: 6 },
  inputRow: { borderRadius: 7, borderWidth: 1, paddingHorizontal: 12 },
  input: { minHeight: 45, fontFamily: "Manrope", fontSize: 16, paddingVertical: 7 },
  continue: { minHeight: 46, borderRadius: 7 },
  inlineLinks: { ...row, justifyContent: "center", flexWrap: "wrap", gap: 5 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  underline: { textDecorationLine: "underline" },
  footer: { gap: 1, marginTop: 12 },
});
