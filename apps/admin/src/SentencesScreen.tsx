import { useMutation, useQueryClient } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { useState } from "react";
import { ActivityIndicator, ScrollView, TextInput, View } from "react-native";
import { describeError, type AdminApi, type SentenceImport } from "./api";
import { fonts, radius, space, usePalette } from "./theme";
import { Banner, Button, Divider, Group, SectionLabel, T, Word } from "./ui";

const COLUMNS = "language_code, sentence, meaning, meaning_amharic, words, other_orders";
const statusLabel = { ready: "Ready", exists: "Already added", problem: "Needs a fix" } as const;

/** Check a sentence CSV against approved words, then import the ready rows as drafts. */
export function SentencesScreen({ api, goVoices }: { api: AdminApi; goVoices: () => void }) {
  const c = usePalette();
  const client = useQueryClient();
  const [source, setSource] = useState<{ name: string; csv: string } | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [result, setResult] = useState<SentenceImport | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useMutation({
    mutationFn: ({ csv, write }: { csv: string; write: boolean }) => api.importSentences(csv, write),
    onSuccess: (data, { write }) => {
      setResult(data);
      setError(null);
      if (write) {
        setImported(data.imported);
        void client.invalidateQueries({ queryKey: ["review"] });
      }
    },
    onError: (cause) => setError(describeError(cause)),
  });

  function begin(name: string, csv: string) {
    setResult(null);
    setImported(null);
    setError(null);
    setSource({ name, csv });
    check.mutate({ csv, write: false });
  }

  async function chooseFile() {
    setError(null);
    try {
      const picked = await File.pickFileAsync({ mimeTypes: ["text/csv", "text/comma-separated-values", "text/plain", "application/vnd.ms-excel"] });
      if (picked.canceled || !picked.result) return;
      begin(picked.result.name || "file.csv", await picked.result.text());
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  const rows = result ? [...result.rows].sort((a, b) => Number(b.status === "problem") - Number(a.status === "problem") || a.line - b.line) : [];
  const busy = check.isPending;

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: space.md }}>
        <T kind="body" color={c.inkSoft}>
          Add sentences from a CSV file. Each one needs at least three approved words, and stays hidden from learners until its voice is approved.
        </T>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button label={source ? "Choose another" : "Choose CSV file"} disabled={busy} onPress={() => void chooseFile()} style={{ flex: 3 }} />
          <Button label={pasting ? "Close" : "Paste"} kind="tonal" disabled={busy} onPress={() => setPasting(!pasting)} style={{ flex: 2 }} />
        </View>
        {pasting ? (
          <View style={{ gap: space.sm }}>
            <TextInput
              value={pasted}
              onChangeText={setPasted}
              multiline
              placeholder={COLUMNS}
              placeholderTextColor={c.muted}
              accessibilityLabel="CSV text"
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 160, textAlignVertical: "top", borderRadius: radius.md, backgroundColor: c.surface, padding: space.lg, color: c.ink, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}
            />
            <Button label="Check these rows" kind="tonal" disabled={busy || !pasted.trim()} onPress={() => begin("Pasted text", pasted)} />
          </View>
        ) : null}
      </View>

      {busy ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={c.muted} />
          <T kind="body" color={c.muted}>{`Checking ${source?.name ?? ""}…`}</T>
        </View>
      ) : null}
      {error ? <Banner kind="error" text={error} /> : null}
      {imported !== null ? (
        <View style={{ gap: space.sm }}>
          <Banner kind="ok" text={`Added ${imported} sentence${imported === 1 ? "" : "s"} as drafts. Make their voice next, then approve each one.`} />
          <Button label="Make their voice" kind="tonal" onPress={goVoices} />
        </View>
      ) : null}

      {result && source && !busy ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{source.name}</SectionLabel>
          <Group style={{ flexDirection: "row", paddingVertical: space.lg }}>
            <Count value={result.ready} label="Ready" color={c.success} />
            <View style={{ width: 1, backgroundColor: c.line }} />
            <Count value={result.existing} label="Already added" color={c.muted} />
            <View style={{ width: 1, backgroundColor: c.line }} />
            <Count value={result.problems} label="Need a fix" color={result.problems ? c.danger : c.muted} />
          </Group>
          {imported === null ? (
            <Button
              label={result.ready ? `Import ${result.ready} sentence${result.ready === 1 ? "" : "s"}` : "Nothing ready to import"}
              disabled={result.ready === 0}
              onPress={() => check.mutate({ csv: source.csv, write: true })}
            />
          ) : null}
          <Group style={{ marginTop: space.sm }}>
            {rows.map((row, i) => (
              <View key={row.line}>
                {i > 0 ? <Divider inset={space.lg} /> : null}
                <View style={{ padding: space.lg, gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <T kind="caption" color={c.muted}>{`Line ${row.line} · ${row.words.length} words`}</T>
                    <T kind="label" color={row.status === "ready" ? c.success : row.status === "problem" ? c.danger : c.muted} style={{ fontFamily: fonts.semibold }}>{statusLabel[row.status]}</T>
                  </View>
                  <Word text={row.sentence} size={17} />
                  <T kind="body" color={c.muted}>{row.meaning}</T>
                  {row.problems.map((problem) => <T key={problem} kind="label" color={c.danger}>{problem}</T>)}
                </View>
              </View>
            ))}
          </Group>
        </View>
      ) : null}

      {!result && !busy ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>File format</SectionLabel>
          <Group style={{ padding: space.lg, gap: space.sm }}>
            <T kind="label" selectable style={{ fontFamily: fonts.medium }}>{COLUMNS}</T>
            <T kind="caption" color={c.muted}>In words, separate words with | and write dhugi=dhuguu when the sentence uses another form of a dictionary word.</T>
          </Group>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Count({ value, label, color }: { value: number; label: string; color: string }) {
  const c = usePalette();
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <T kind="number" color={color}>{value}</T>
      <T kind="caption" color={c.muted}>{label}</T>
    </View>
  );
}
