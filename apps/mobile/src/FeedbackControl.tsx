import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { submitFeedback, type FeedbackCategory, type FeedbackSubmission } from "@/lib/api/feedback";
import { ApiError, type ApiToken } from "./api";
import { feedbackMessageLimit, feedbackSubmission } from "./feedback-form";
import { Button, Copy, grow, Icon, IconButton, Label, Press, row, Teacher, Title, usePalette } from "./ui";

const categories = {
  bug: "Something isn’t working",
  idea: "I have an idea",
  content: "A word or audio needs attention",
  other: "Something else",
} satisfies Record<FeedbackCategory, string>;
const categoryOptions = Object.keys(categories) as FeedbackCategory[];

export function FeedbackControl({ token, pagePath }: { token?: ApiToken; pagePath: string }) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("idea");
  const [categoryOpen, setCategoryOpen] = useState(false);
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
    ? mutation.error.message : "We couldn’t save your note. Please try again.";

  function reset() {
    mutation.reset();
    setCategory("idea");
    setNote("");
    setContactAllowed(false);
  }

  function close() {
    if (pending || submitting.current) return;
    setOpen(false);
    setCategoryOpen(false);
    setNoteFocused(false);
    if (mutation.isSuccess) reset();
  }

  function send() {
    if (!token || !body || pending || submitting.current) return;
    submitting.current = true;
    Keyboard.dismiss();
    setCategoryOpen(false);
    mutation.mutate({ session: token, body });
  }

  return <>
    <IconButton name="feedback" label="Give feedback" onPress={() => setOpen(true)} />
    {open && <Modal transparent onRequestClose={close}>
      <SafeAreaProvider style={styles.overlay}>
        <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={close} />
        <KeyboardAvoidingView style={styles.panel} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <SafeAreaView style={[styles.panelBody, { backgroundColor: color.paper }]} accessibilityViewIsModal onAccessibilityEscape={close}>
            <View style={styles.panelHeader}>
              <Teacher size={47} />
              <IconButton name="close" label="Close feedback" onPress={close} disabled={pending} />
            </View>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {mutation.isSuccess ? <View style={styles.intro} accessibilityLiveRegion="polite">
                <View style={[styles.sentIcon, { backgroundColor: color.gold }]}><Icon name="check" size={25} tint={color.goldInk} /></View>
                <Title>Thank you for helping Fidel grow.</Title>
                <Copy>Your note is saved. We read every piece of feedback.</Copy>
                <Button title="Send another note" onPress={reset} style={styles.action} />
              </View> : <>
                <View style={styles.intro}>
                  <View style={[styles.rule, { backgroundColor: color.gold }]} />
                  <Title>Help shape Fidel.</Title>
                  <Copy>Found something we can improve? Tell us in your own words.</Copy>
                </View>
                <View style={styles.field}>
                  <Label strong size={13}>What’s on your mind?</Label>
                  <Press label={`What’s on your mind? ${categories[category]}`} expanded={categoryOpen} disabled={pending}
                    onPress={() => { Keyboard.dismiss(); setCategoryOpen(!categoryOpen); }}
                    style={[row, styles.selector, { borderColor: color.line, backgroundColor: color.panel }]}>
                    <Label style={grow}>{categories[category]}</Label>
                    <View style={{ transform: [{ rotate: categoryOpen ? "-90deg" : "90deg" }] }}><Icon name="chevron" size={16} /></View>
                  </Press>
                  {categoryOpen && <View style={[styles.options, { borderColor: color.line, backgroundColor: color.panel }]}>
                    {categoryOptions.map((value) => <Press key={value} selected={category === value} label={categories[value]}
                      onPress={() => { setCategory(value); setCategoryOpen(false); }}
                      style={[row, styles.option, category === value && { backgroundColor: color.tint }]}>
                      <Label style={grow}>{categories[value]}</Label>
                      {category === value && <Icon name="check" size={17} />}
                    </Press>)}
                  </View>}
                </View>
                <View style={styles.field}>
                  <Label strong size={13}>Your note</Label>
                  <TextInput multiline accessibilityLabel="Your note" accessibilityHint="Write 10 to 3000 characters"
                    editable={!pending} value={note} onChangeText={setNote} maxLength={feedbackMessageLimit}
                    placeholder="What happened, or what would make learning better?" placeholderTextColor={color.muted}
                    onFocus={() => { setNoteFocused(true); setCategoryOpen(false); }} onBlur={() => setNoteFocused(false)}
                    style={[styles.note, { borderColor: noteFocused ? color.ink : color.line, borderWidth: noteFocused ? 2 : 1, color: color.ink, backgroundColor: color.panel }]} />
                  <View style={[row, styles.meta]}>
                    <Label muted size={12} style={grow}>The page you’re on is included automatically.</Label>
                    <Label muted size={12}>{note.length}/{feedbackMessageLimit}</Label>
                  </View>
                </View>
                <Press checkRole="checkbox" checked={contactAllowed} disabled={pending}
                  label="You may email me about this note. We’ll use your Fidel account email only if you choose this."
                  onPress={() => setContactAllowed(!contactAllowed)} style={[row, styles.contact]}>
                  <View style={[styles.checkbox, { borderColor: contactAllowed ? color.gold : color.muted, backgroundColor: contactAllowed ? color.gold : "transparent" }]}>
                    {contactAllowed && <Icon name="check" size={13} tint={color.goldInk} />}
                  </View>
                  <View style={grow}>
                    <Label size={13}>You may email me about this note.</Label>
                    <Label muted size={12}>We’ll use your Fidel account email only if you choose this.</Label>
                  </View>
                </Press>
                {mutation.isError && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{failure}</Label></View>}
                {!token && <Label muted size={13}>Design preview. Sending feedback requires a signed-in Fidel build.</Label>}
                <Button primary title={pending ? "Sending…" : "Send feedback"} onPress={send}
                  busy={pending} disabled={!body || !token} style={styles.action} />
              </>}
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>}
  </>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: "flex-end", backgroundColor: "rgba(13, 33, 25, 0.66)" },
  panel: { flex: 1, width: "100%", maxWidth: 480 },
  panelBody: { flex: 1 },
  panelHeader: { ...row, justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 22, paddingTop: 20 },
  content: { padding: 22, paddingBottom: 32, gap: 21 },
  intro: { gap: 10 },
  rule: { width: 46, height: 4, marginBottom: 5 },
  field: { gap: 7 },
  selector: { minHeight: 48, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 7, borderWidth: 1 },
  options: { borderRadius: 7, borderWidth: 1 },
  option: { minHeight: 47, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 6 },
  note: { minHeight: 155, padding: 12, borderRadius: 7, fontFamily: "Manrope", fontSize: 15, textAlignVertical: "top" },
  meta: { alignItems: "flex-start" },
  contact: { minHeight: 44, alignItems: "flex-start" },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  action: { alignSelf: "flex-start", minWidth: 160 },
  sentIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 8 },
});
