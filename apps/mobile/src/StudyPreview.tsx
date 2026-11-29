import { useState } from "react";
import { View } from "react-native";
import { MatchingRound, type MatchingWord } from "./MatchingRound";
import { Choices, Meanings, StudyCard, StudyHeader } from "./Study";
import { StudyFeedback } from "./StudyFeedback";
import { Button, Heading, Label, Press, row, Teacher, usePalette, WordText } from "./ui";

const words: MatchingWord[] = [
  { id: "bishaan", text: "bishaan", meaning: "water", amharic: "ውሃ" },
  { id: "buna", text: "buna", meaning: "coffee", amharic: "ቡና" },
  { id: "galatoomi", text: "galatoomi", meaning: "thank you", amharic: "አመሰግናለሁ" },
  { id: "mana", text: "mana", meaning: "house", amharic: "ቤት" },
  { id: "nyaata", text: "nyaata", meaning: "food", amharic: "ምግብ" },
];

/** Visual sample only. The signed-in Lesson uses the same study components and saves to the API. */
export function StudyPreview({ onBack }: { onBack: () => void }) {
  const color = usePalette();
  const [stage, setStage] = useState<"setup" | "cards" | "milestone" | "choice" | "matching" | "done">("setup");
  const [index, setIndex] = useState(0);
  const [limit, setLimit] = useState(5);
  const [direction, setDirection] = useState(1);
  const [selected, setSelected] = useState<string>();
  const [matchAnswers, setMatchAnswers] = useState<Record<string, boolean>>({});
  const word = words[index];
  const score = Number(selected === words[0].id) + Object.values(matchAnswers).filter(Boolean).length;
  const missed = [selected !== words[0].id ? words[0] : null,
    ...words.slice(1, 4).filter((entry) => matchAnswers[entry.id] === false)].filter((entry) => !!entry);
  if (stage === "setup") return <View style={{ padding: 20, gap: 24, borderRadius: 8, backgroundColor: color.tint }}>
    <View style={{ gap: 12 }}><Teacher size={72} /><Heading>Everyday</Heading>
      <Label muted size={13}>Meet the words, hear how they sound, then put your memory to work.</Label></View>
    <View style={{ gap: 12 }}>
      <View><Label strong size={13}>Words in this session</Label><Label muted size={12}>{words.length} words available · sample</Label></View>
      <View style={[row, { flexWrap: "wrap", gap: 8 }]}>{[2, 3, 4, 5].map((count) =>
      <Press key={count} label={`${count} words`} selected={limit === count} onPress={() => setLimit(count)}
        style={{ width: "48%", minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 6,
          borderWidth: limit === count ? 2 : 1, borderColor: limit === count ? color.gold : color.line,
          backgroundColor: color.paper }}>
        <View style={row}><Label size={20}>{count}</Label><Label size={12}>words</Label></View>
      </Press>)}</View>
    </View>
    <Button title="Start learning" kind="gold" icon="arrow" onPress={() => setStage("cards")} />
  </View>;
  if (stage === "milestone") return <View style={{ padding: 20, gap: 24, borderRadius: 8, backgroundColor: color.tint }}>
    <View style={{ gap: 14 }}><Teacher size={72} /><Heading>Words met. Time to practise.</Heading>
      <Label muted size={13}>You explored {limit} words in Everyday. Now see what you remember.</Label></View>
    <View style={{ gap: 10 }}><Button title="Continue to practice" kind="gold" icon="arrow" onPress={() => { setIndex(0); setStage("choice"); }} />
      <Button title="Look through the cards again" onPress={() => { setIndex(0); setStage("cards"); }} />
      <Button title="Back to lessons" kind="quiet" onPress={onBack} /></View>
  </View>;
  if (stage === "done") return <View style={{ padding: 20, gap: 18, borderRadius: 8, backgroundColor: color.tint }}>
    <View style={[row, { borderBottomWidth: 1, borderColor: color.line, paddingBottom: 14 }]}>
      <Teacher size={32} /><Label muted size={12}>Sample practice finished. No progress was saved.</Label>
    </View>
    <Heading>{score === 4 ? "Every word remembered." : "A little more familiar."}</Heading>
    <Label muted size={13}>{score === 4 ? "You recalled every word in this practice." : "Keep coming back. Familiarity grows with practice."}</Label>
    <View style={[row, { borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingVertical: 14 }]}>
      {([["Correct", `${score}/4`], ["Accuracy", `${Math.round(score / 4 * 100)}%`], ["To revisit", String(missed.length)]] as const).map(([label, value]) =>
        <View key={label} style={{ flex: 1 }}><Label muted size={11}>{label}</Label><Label size={21}>{value}</Label></View>)}
    </View>
    {!!missed.length && <View style={{ gap: 7 }}><Label strong size={13}>Words to revisit</Label>
      {missed.map((entry) => <View key={entry.id} style={[row, { justifyContent: "space-between", borderBottomWidth: 1,
        borderColor: color.line, paddingVertical: 8 }]}><WordText size={13}>{entry.text}</WordText>
        <View style={{ alignItems: "flex-end" }}><Label muted size={12}>{entry.meaning}</Label>
          <WordText size={11}>{entry.amharic ?? "Translation unavailable"}</WordText></View></View>)}
    </View>}
    <Button title="Back to learning" onPress={onBack} />
  </View>;
  if (stage === "matching") return <View style={{ gap: 16 }}>
    <StudyHeader title="Match the pairs" detail="Everyday words · sample" value={1} total={4} />
    <MatchingRound language="om" words={words.slice(1, 4)} initialAnswers={{}}
      onAnswer={async (wordId, selectedId) => setMatchAnswers((previous) =>
        wordId in previous ? previous : { ...previous, [wordId]: wordId === selectedId })}
      onComplete={() => setStage("done")} continueLabel="See my results" />
  </View>;
  if (stage === "choice") return <View style={{ gap: 16 }}>
    <StudyHeader title="Find the matching word" detail="Everyday words · sample" value={1} total={4} />
    {selected && <StudyFeedback language="om" event={{ id: selected, turn: 1,
      outcome: selected === word.id ? "correct" : "incorrect" }}>
      <Label size={13}>{word.meaning} — {word.text}</Label><WordText size={13}>{word.amharic ?? "Translation unavailable"}</WordText>
    </StudyFeedback>}
    <View style={{ padding: 20, backgroundColor: color.tint, borderRadius: 8 }}>
      <Meanings meaning={word.meaning} amharic={word.amharic} />
    </View>
    <Choices options={words.slice(0, 4)} pending={!!selected} answered={!!selected} correctId={word.id} selectedId={selected}
      choose={(option) => setSelected(option.id)} />
    <Button title="Continue" kind="gold" icon="arrow" disabled={!selected} onPress={() => setStage("matching")} />
  </View>;
  return <View style={{ gap: 16 }}>
    <StudyHeader title="Your vocabulary" detail="Everyday words · sample" value={index + 1} total={limit} />
    <StudyCard transitionKey={word.id} direction={direction}
      previous={index > 0 ? () => { setDirection(-1); setIndex(index - 1); } : undefined}
      next={index < limit - 1 ? () => { setDirection(1); setIndex(index + 1); } : undefined}>
      <WordText size={35} style={{ textAlign: "center" }}>{word.text}</WordText>
      <Meanings meaning={word.meaning} amharic={word.amharic} />
      <Label muted size={12}>No approved recording in this sample.</Label>
    </StudyCard>
    <View style={row}>
      <Button title="Previous" icon="back" disabled={index === 0} style={{ flex: 1 }}
        onPress={() => { setDirection(-1); setIndex(index - 1); }} />
      <Button title={index === limit - 1 ? "Finish cards" : "Next word"} kind="gold" icon="arrow"
        style={{ flex: 1 }} onPress={() => { if (index === limit - 1) { setStage("milestone"); }
          else { setDirection(1); setIndex(index + 1); } }} />
    </View>
    <Label muted size={12} style={{ textAlign: "center" }}>Swipe the card or use the buttons.</Label>
  </View>;
}
