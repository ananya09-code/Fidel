import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { submitFeedback, type FeedbackCategory, type FeedbackSubmission } from "@/lib/api/feedback";
import { ApiError, type ApiToken } from "../api";
import { feedbackMessageLimit, feedbackSubmission } from "./feedback-form";
import { Button, grow, Icon, IconButton, Label, Press, row, usePalette, type IconName } from "../ui";
import { errorText, msg, t } from "../i18n/translate";

const categories = {
  bug: { title: msg("Something’s broken"), short: msg("Bug"), icon: "alert" },
  idea: { title: msg("I have an idea"), short: msg("Idea"), icon: "help" },
  content: { title: msg("A word or audio needs attention"), short: msg("Word or audio"), icon: "volume" },
  other: { title: msg("Something else"), short: msg("Other"), icon: "feedback" },
} satisfies Record<FeedbackCategory, { title: string; short: string; icon: IconName }>;
const categoryOptions = Object.keys(categories) as FeedbackCategory[];

export function FeedbackControl({ token, pagePath, trigger }: { token?: ApiToken; pagePath: string; trigger?: (open: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    {trigger ? trigger(() => setOpen(true)) : <IconButton name="feedback" label={t("Give feedback")} onPress={() => setOpen(true)} />}
    {open && <Modal transparent statusBarTranslucent animationType="slide" onRequestClose={() => setOpen(false)}>
      <SafeAreaProvider>
        <FeedbackSheet token={token} pagePath={pagePath} onClose={() => setOpen(false)} />
      </SafeAreaProvider>
    </Modal>}
  </>;
}

function FeedbackSheet({ token, pagePath, onClose }: { token?: ApiToken; pagePath: string; onClose: () => void }) {
  const color = usePalette();
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<FeedbackCategory>("idea");
  const [note, setNote] = useState("");
  const [contactAllowed, setContactAllowed] = useState(false);
  const [noteFocused, setNoteFocused] = useState(false);
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ session, body }: { session: ApiToken; body: FeedbackSubmission }) => submitFeedback(session, body),
    onSettled: () => { submitting.current = false; },
  });
  const body = feedbackSubmission(category, note, pagePath, contactAllowed);
  const pending = mutation.isPending;
  const failure = mutation.error instanceof ApiError && mutation.error.status === 429
    ? errorText(mutation.error, "We couldn’t save your note. Please try again.") : t("We couldn’t save your note. Please try again.");
  const tooShort = note.trim().length > 0 && !body;

  function reset() {
    mutation.reset();
    setCategory("idea");
    setNote("");
    setContactAllowed(false);
  }

  function close() {
    if (pending || submitting.current) return;
    onClose();
  }

  function send() {
    if (!token || !body || pending || submitting.current) return;
    submitting.current = true;
    Keyboard.dismiss();
    mutation.mutate({ session: token, body });
  }

  return <View style={styles.overlay}>
    <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={close} />
    <KeyboardAvoidingView behavior="padding" style={styles.avoid} pointerEvents="box-none">
      <View accessibilityViewIsModal onAccessibilityEscape={close}
        style={[styles.sheet, { backgroundColor: color.paper, borderColor: color.line, paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={[styles.handle, { backgroundColor: color.line }]} />
        <View style={[row, styles.header]}>
          <Text style={[styles.kicker, { color: color.muted }]}>{t("SEND FEEDBACK")}</Text>
          <IconButton name="close" label={t("Close feedback")} onPress={close} disabled={pending} />
        </View>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {mutation.isSuccess ? <View style={styles.sent} accessibilityLiveRegion="polite">
            <View style={[styles.sentIcon, { backgroundColor: color.gold }]}><Icon name="check" size={26} tint={color.goldInk} /></View>
            <Text accessibilityRole="header" style={[styles.title, styles.center, { color: color.ink }]}>{t("Thank you.")}</Text>
            <Label muted size={14} style={styles.center}>{t("Your note is saved, and we read every one. It helps Fidel grow.")}</Label>
            <View style={[row, styles.sentActions]}>
              <Button title={t("Send another")} kind="quiet" onPress={reset} />
              <Button primary title={t("Done")} onPress={close} style={styles.done} />
            </View>
          </View> : <>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{t("Help shape Fidel")}</Text>
              <Label muted size={14}>{t("Found something to fix, or have an idea? Tell us in your own words.")}</Label>
            </View>

            <View accessibilityRole="radiogroup" accessibilityLabel={t("What’s it about?")} style={styles.field}>
              <Label strong size={13}>{t("What’s it about?")}</Label>
              <View style={styles.chips}>
                {categoryOptions.map((value) => {
                  const chosen = category === value;
                  return <Press key={value} selected={chosen} disabled={pending} label={t(categories[value].title)}
                    onPress={() => setCategory(value)}
                    style={[row, styles.chip, { borderColor: chosen ? color.gold : color.line, backgroundColor: chosen ? color.tint : color.panel, borderWidth: chosen ? 2 : 1 }]}>
                    <View style={[styles.chipIcon, { backgroundColor: chosen ? color.gold : color.tint }]}>
                      <Icon name={categories[value].icon} size={14} tint={chosen ? color.goldInk : color.ink} />
                    </View>
                    <Label size={13} strong={chosen} numberOfLines={1} style={styles.chipText}>{t(categories[value].short)}</Label>
                  </Press>;
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Label strong size={13}>{t("Your note")}</Label>
              <TextInput multiline accessibilityLabel={t("Your note")} accessibilityHint={t("Write 10 to 3000 characters")}
                editable={!pending} value={note} onChangeText={setNote} maxLength={feedbackMessageLimit}
                placeholder={category === "content" ? t("Which word, and what sounds or reads wrong?") : category === "bug" ? t("What happened, and what did you expect?") : t("What would make learning better?")}
                placeholderTextColor={color.muted}
                onFocus={() => setNoteFocused(true)} onBlur={() => setNoteFocused(false)}
                style={[styles.note, { borderColor: noteFocused ? color.gold : color.line, color: color.ink, backgroundColor: color.panel }]} />
              <View style={[row, styles.meta]}>
                <Label muted size={12} style={grow}>{tooShort ? t("A few more words, please (10 characters at least).") : t("We include the page you’re on.")}</Label>
                <Label muted size={12}>{note.length}/{feedbackMessageLimit}</Label>
              </View>
            </View>

            <Press checkRole="checkbox" checked={contactAllowed} disabled={pending}
              label={t("You may email me about this note. We’ll use your Fidel account email only if you choose this.")}
              onPress={() => setContactAllowed(!contactAllowed)}
              style={[row, styles.contact, { backgroundColor: color.panel, borderColor: color.line }]}>
              <View style={[styles.checkbox, { borderColor: contactAllowed ? color.gold : color.muted, backgroundColor: contactAllowed ? color.gold : "transparent" }]}>
                {contactAllowed && <Icon name="check" size={13} tint={color.goldInk} />}
              </View>
              <View style={grow}>
                <Label size={13}>{t("You can email me about this")}</Label>
                <Label muted size={12}>{t("Only if you tick this, using your Fidel account email.")}</Label>
              </View>
            </Press>

            {mutation.isError && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{failure}</Label></View>}
            {!token && <Label muted size={13}>Design preview. You need a signed-in Fidel build to send feedback.</Label>}
            <Button primary title={pending ? t("Sending…") : t("Send feedback")} icon={pending ? undefined : "arrow"} onPress={send}
              busy={pending} disabled={!body || !token} style={styles.send} />
          </>}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </View>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(7, 18, 12, 0.55)" },
  avoid: { width: "100%", alignItems: "center" },
  sheet: { width: "100%", maxWidth: 520, maxHeight: "92%", borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginTop: 9 },
  header: { justifyContent: "space-between", paddingLeft: 20, paddingRight: 8, paddingTop: 2 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  content: { paddingHorizontal: 20, paddingBottom: 6, gap: 18 },
  intro: { gap: 4 },
  title: { fontFamily: "Merriweather", fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
  center: { textAlign: "center" },
  field: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexGrow: 1, flexBasis: "46%", minHeight: 48, paddingHorizontal: 10, borderRadius: 16, gap: 9 },
  chipIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  chipText: { flexShrink: 1 },
  note: { minHeight: 120, maxHeight: 220, padding: 14, borderRadius: 16, borderWidth: 1.5, fontFamily: "Manrope", fontSize: 15, lineHeight: 21, textAlignVertical: "top" },
  meta: { alignItems: "flex-start" },
  contact: { minHeight: 56, alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  send: { alignSelf: "stretch", minHeight: 52, borderRadius: 16 },
  sent: { alignItems: "center", gap: 8, paddingTop: 10, paddingBottom: 6 },
  sentIcon: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  sentActions: { gap: 8, marginTop: 10 },
  done: { minWidth: 120 },
});
