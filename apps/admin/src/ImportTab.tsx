import { useMutation, useQueryClient } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { useState } from "react";
import { ActivityIndicator, ScrollView, TextInput, View } from "react-native";
import { describeError, type AdminApi, type SentenceImport } from "./api";
import { Button, Card, Label, Notice, fonts, styles, usePalette } from "./ui";

const COLUMNS = "language_code, sentence, meaning, meaning_amharic, words, other_orders";
const statusLabel = { ready: "Ready", exists: "Already added", problem: "Needs a fix" } as const;

/** Check a sentence CSV against approved words, then import the ready rows as drafts. */
export function ImportTab({ api, goGenerate }: { api: AdminApi; goGenerate: () => void }) {
  const c = usePalette();
  const queryClient = useQueryClient();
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
        void queryClient.invalidateQueries({ queryKey: ["review"] });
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
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Label bold size={17}>Add sentences from a file</Label>
        <Label muted size={14}>Each sentence needs at least three approved words. Imported sentences stay hidden until you generate and approve their voice.</Label>
        <Label muted size={13}>{`Columns: ${COLUMNS}. In words, separate words with | and write dhugi=dhuguu when the sentence uses another form of a dictionary word.`}</Label>
        <View style={styles.row}>
          <Button label={source ? "Choose file" : "Choose CSV file"} kind="primary" disabled={busy} onPress={() => void chooseFile()} style={{ flex: 1 }} />
          <Button label={pasting ? "Hide paste box" : "Paste text"} disabled={busy} onPress={() => setPasting(!pasting)} style={{ flex: 1 }} />
        </View>
        {pasting ? (
          <View style={{ gap: 8 }}>
            <TextInput
              value={pasted}
              onChangeText={setPasted}
              multiline
              placeholder={`${COLUMNS}\n…`}
              placeholderTextColor={c.muted}
              accessibilityLabel="CSV text"
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 140, textAlignVertical: "top", borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, color: c.ink, fontFamily: fonts.body, fontSize: 14 }}
            />
            <Button label="Check pasted rows" disabled={busy || !pasted.trim()} onPress={() => begin("Pasted text", pasted)} />
          </View>
        ) : null}
      </Card>

      {busy ? (
        <View style={styles.row} accessibilityLiveRegion="polite">
          <ActivityIndicator color={c.muted} />
          <Label muted>{`Checking ${source?.name ?? ""}…`}</Label>
        </View>
      ) : null}
      {error ? <Notice kind="error" text={error} /> : null}
      {imported !== null ? (
        <View style={{ gap: 8 }}>
          <Notice kind="ok" text={`Added ${imported} sentence${imported === 1 ? "" : "s"} as drafts. Generate their voice next, then approve each one.`} />
          <Button label="Go to Generate" onPress={goGenerate} />
        </View>
      ) : null}

      {result && source && !busy ? (
        <Card>
          <Label size={14}>{`${source.name}: ${result.ready} ready · ${result.existing} already added · ${result.problems} need a fix`}</Label>
          {imported === null ? (
            <Button
              label={`Import ${result.ready} sentence${result.ready === 1 ? "" : "s"}`}
              kind="primary"
              disabled={result.ready === 0}
              onPress={() => check.mutate({ csv: source.csv, write: true })}
            />
          ) : null}
          {rows.map((row) => (
            <View key={row.line} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, gap: 3 }}>
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <Label muted size={12}>{`Line ${row.line} · ${row.words.length} words`}</Label>
                <Label size={12} style={{ fontFamily: fonts.bold, color: row.status === "ready" ? c.success : row.status === "problem" ? c.error : c.muted }}>{statusLabel[row.status]}</Label>
              </View>
              <Label style={{ fontFamily: fonts.ethiopic, fontSize: 17, lineHeight: 26 }}>{row.sentence}</Label>
              <Label muted size={14}>{row.meaning}</Label>
              {row.problems.map((problem) => <Label key={problem} size={13} style={{ color: c.error }}>{`• ${problem}`}</Label>)}
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}
