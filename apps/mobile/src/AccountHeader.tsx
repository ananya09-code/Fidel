import { useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, Label, Press, row, Teacher, usePalette } from "./ui";

export function AccountHeader({ displayName, email, imageUrl, onHome, onProfile, onSettings,
  onTour, onUpdates, onSignOut }: {
  displayName?: string; email?: string; imageUrl?: string;
  onHome: () => void; onProfile?: () => void; onSettings?: () => void;
  onTour?: () => void; onUpdates?: () => void; onSignOut?: () => Promise<void> | void;
}) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const initials = displayName?.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "F";
  const choose = (action?: () => void) => { setOpen(false); action?.(); };
  const item = (label: string, action: () => void, icon?: "profile" | "settings") =>
    <Press key={label} label={label} onPress={() => choose(action)}
      style={[row, { minHeight: 44, paddingHorizontal: 14, gap: 12 }]}>
      {icon ? <Icon name={icon} size={16} tint={color.muted} /> :
        <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1,
          borderColor: color.muted, alignItems: "center", justifyContent: "center" }}>
          <Label muted size={11}>?</Label>
        </View>}
      <Label size={13}>{label}</Label>
    </Press>;
  return <View style={[row, { flex: 1, minHeight: 56, justifyContent: "space-between" }]}>
    <Press label="Fidel home" onPress={onHome} style={[row, { minHeight: 44, gap: 5 }]}>
      <Teacher size={28} />
      <Label size={19} strong>Fidel<Label size={19} strong style={{ color: color.gold }}>.</Label></Label>
    </Press>
    {onProfile && onSettings && <>
      <Press label="Open profile menu" expanded={open} onPress={() => { setError(undefined); setOpen(true); }}
        style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        {imageUrl ? <Image source={{ uri: imageUrl }} style={{ width: 32, height: 32, borderRadius: 16 }} /> :
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color.action,
            alignItems: "center", justifyContent: "center" }}>
            <Label size={15} strong style={{ color: color.actionInk }}>{initials}</Label>
          </View>}
      </Press>
      <Modal transparent visible={open} animationType="none" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1 }}>
          <Pressable accessibilityLabel="Close profile menu" onPress={() => setOpen(false)}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
          <View style={{ alignSelf: "flex-end", width: 232, marginTop: 4, marginRight: 14,
            borderWidth: 1, borderColor: color.line, borderRadius: 9,
            backgroundColor: color.panel, paddingVertical: 5, elevation: 8,
            shadowColor: "#000", shadowOpacity: 0.13, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
            <View style={{ paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}>
              <Label size={12}>{displayName || "Fidel learner"}</Label>
              {email && <Label size={11} muted>{email}</Label>}
            </View>
            <View style={{ borderTopWidth: 1, borderColor: color.line, marginVertical: 4 }} />
            {item("My profile", onProfile, "profile")}
            {item("Settings", onSettings, "settings")}
            <View style={{ borderTopWidth: 1, borderColor: color.line, marginVertical: 4 }} />
            {onTour && item("Take the tour", onTour)}
            {onUpdates && item("What’s new", onUpdates)}
            {onSignOut && <>
              <View style={{ borderTopWidth: 1, borderColor: color.line, marginVertical: 4 }} />
              <Press label="Sign out" onPress={() => { void Promise.resolve(onSignOut()).then(() => setOpen(false))
                .catch(() => setError("Couldn’t sign out. Try again.")); }}
                style={[row, { minHeight: 44, paddingHorizontal: 14, gap: 12 }]}>
                <Icon name="back" size={16} tint={color.muted} /><Label size={13}>Sign out</Label>
              </Press>
            </>}
            {error && <View style={{ padding: 10 }}><Label size={11} style={{ color: color.error }}>{error}</Label></View>}
          </View>
        </SafeAreaView>
      </Modal>
    </>}
  </View>;
}
