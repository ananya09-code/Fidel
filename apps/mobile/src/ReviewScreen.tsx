import { useState } from "react";
import { View } from "react-native";
import type { ReviewOverview, SpacedReviewOverview } from "@/lib/api/reviews";
import { topicName } from "./LearnerScreens";
import { Audio, Button, Card, Copy, grow, Icon, Label, PageHeading, Press, row, Teacher, usePalette, WordText } from "./ui";

type Props = {
  overview: ReviewOverview;
  spaced: SpacedReviewOverview;
  starting: boolean;
  onStartReview: () => void;
  onStartQuiz: () => void;
  goLearn: () => void;
  goDictionary: () => void;
};

function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ReviewScreen({ overview, spaced, starting, onStartReview, onStartQuiz, goLearn, goDictionary }: Props) {
  const color = usePalette();
  const [hideMeanings, setHideMeanings] = useState(false);
  const [showAllWords, setShowAllWords] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const queue = overview.queue;
  const enoughWords = spaced.scheduled_count >= 2;
  const due = enoughWords ? spaced.due_count : 0;
  const questionCount = Math.min(10, due);
  const nextQuiz = spaced.next_review_at ? shortDate(spaced.next_review_at) : null;
  const topics = new Set(queue.map((word) => word.category)).size;

  return <View style={{ gap: 24 }}>
    <PageHeading title="Review" detail="Bring familiar words back to mind." />

    <View style={{ padding: 20, borderRadius: 8, backgroundColor: color.tint, gap: 17 }}>
      <View style={{ gap: 7 }}>
        <Label size={25} strong style={{ letterSpacing: -0.6 }}>Quiz yourself.</Label>
        <Label muted size={13}>{!enoughWords
          ? "Learn at least two words. Your first quiz opens 3 days after learning."
          : due ? "How much do you remember? Try a mix of words you’ve learned."
            : nextQuiz ? `You’re all caught up. Your next quiz opens ${nextQuiz}.`
              : "Keep learning. A new quiz appears when your words are ready."}</Label>
      </View>
      <Label size={12}>Multiple choice  ·  Saved as you go</Label>
      <Press label="When do I get a quiz?" onPress={() => setShowSchedule(!showSchedule)} expanded={showSchedule}
        style={[row, { alignSelf: "flex-start", minHeight: 44, gap: 7 }]}>
        <Label size={13} muted>{showSchedule ? "▾" : "▸"} When do I get a quiz?</Label>
      </Press>
      {showSchedule && <Label size={12} muted>Words return after 3 days, then 2 weeks, 1 month, 3 months, 6 months and 1 year as you remember them. Missed words return after 1 day.</Label>}
      <View style={[row, { alignItems: "flex-end", justifyContent: "space-between", gap: 15 }]}>
        <View style={[row, { alignItems: "flex-end", gap: 8, flex: 1 }]}>
          <Label size={40} strong style={{ lineHeight: 43 }}>{questionCount}</Label>
          <Label size={12} style={{ paddingBottom: 4, flexShrink: 1 }}>{questionCount === 1 ? "question" : "questions"} ready</Label>
        </View>
        {due > 0 && <Button title="Start quiz" icon="arrow" onPress={onStartQuiz} busy={starting} style={{ minWidth: 124 }} />}
      </View>
      {!due && <Button title="Learn more words" icon="arrow" onPress={goLearn} style={{ alignSelf: "flex-start" }} />}
    </View>

    <View style={{ padding: 20, borderRadius: 8, backgroundColor: color.tint, gap: 17 }}>
      <View style={[row, { alignItems: "flex-start", gap: 14 }]}>
        <Teacher size={52} />
        <View style={[grow, { gap: 6 }]}>
          <Label size={21} strong style={{ lineHeight: 27, letterSpacing: -0.45 }}>{queue.length
            ? `${queue.length} ${queue.length === 1 ? "word" : "words"} to reconnect with`
            : "A little room for new words"}</Label>
          <Label size={13} muted>{queue.length
            ? "A short practice with words that need another look."
            : "No words are waiting for review. Keep learning and come back when you need a refresher."}</Label>
        </View>
      </View>
      <Button kind="gold" title={queue.length ? "Start review" : "Explore lessons"} icon="arrow"
        busy={queue.length > 0 && starting} onPress={queue.length ? onStartReview : goLearn} />
    </View>

    <View style={{ gap: 13 }}>
      <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
        <View style={grow}>
          <Label size={17} strong>Words to revisit</Label>
          <Label size={12} muted>{queue.length
            ? `${queue.length} in the next review · ${topics} ${topics === 1 ? "topic" : "topics"}`
            : "Your review queue is clear"}</Label>
        </View>
        {queue.length > 0 && <Press label={hideMeanings ? "Show meanings" : "Hide meanings"}
          onPress={() => setHideMeanings(!hideMeanings)} selected={hideMeanings} style={{ minHeight: 44, justifyContent: "center" }}>
          <Label size={12} style={{ textDecorationLine: "underline", textDecorationColor: color.gold }}>{hideMeanings ? "Show meanings" : "Hide meanings"}</Label>
        </Press>}
      </View>
      {queue.length ? <View style={{ borderTopWidth: 1, borderColor: color.line }}>
        {queue.slice(0, showAllWords ? undefined : 6).map((word) => <View key={word.id}
          style={{ borderBottomWidth: 1, borderColor: color.line, paddingVertical: 15, gap: 9 }}>
          <View style={[row, { justifyContent: "space-between" }]}>
            <View style={grow}><WordText size={21}>{word.text}</WordText><Label size={11} muted>{topicName(word.category)}</Label></View>
            {word.audio_url && <Audio key={word.id} url={word.audio_url} compact label={word.text} />}
          </View>
          {hideMeanings ? <Label size={12} muted>Can you remember it?</Label> :
            <View style={[row, { alignItems: "flex-start", gap: 14 }]}>
              <View style={grow}><Label size={11} muted>English</Label><Label size={13}>{word.meaning}</Label></View>
              <View style={grow}><Label size={11} muted>Amharic</Label><WordText size={13}>{word.amharic ?? "Translation unavailable"}</WordText></View>
            </View>}
        </View>)}
        {queue.length > 6 && <Press label={showAllWords ? "Show fewer words" : `Show all ${queue.length} words`}
          expanded={showAllWords} onPress={() => setShowAllWords(!showAllWords)} style={{ minHeight: 44, justifyContent: "center" }}>
          <Label size={13} style={{ textDecorationLine: "underline" }}>{showAllWords ? "Show fewer words" : `Show all ${queue.length} words`}</Label>
        </Press>}
      </View> : <Card style={{ padding: 20, borderRadius: 8, gap: 9 }}>
        <Label strong>Nothing to revisit right now.</Label>
        <Copy>Words you mark for review in the Dictionary will appear here.</Copy>
        <Press label="Find a word" onPress={goDictionary} style={[row, { alignSelf: "flex-start", minHeight: 44, gap: 7 }]}>
          <Label size={13} style={{ textDecorationLine: "underline" }}>Find a word</Label><Icon name="arrow" size={15} />
        </Press>
      </Card>}
    </View>

    <View style={{ padding: 20, borderRadius: 8, backgroundColor: color.tint, gap: 12 }}>
      <Label size={17} strong>Recent practice</Label>
      <Label size={12} muted>Your latest completed sessions</Label>
      {overview.history.length ? <View style={{ borderTopWidth: 1, borderColor: color.line }}>
        {overview.history.slice(0, showAllHistory ? undefined : 4).map((item) => <View key={item.id}
          style={[row, { justifyContent: "space-between", borderBottomWidth: 1, borderColor: color.line, paddingVertical: 14 }]}>
          <View style={grow}><Label size={13}>{shortDate(item.completed_at)}</Label><Label size={11} muted>{item.total_count} {item.total_count === 1 ? "word" : "words"} practised</Label></View>
          <View style={{ alignItems: "flex-end" }}><Label size={18} strong>{item.correct_count}/{item.total_count}</Label>
            <Label size={11} muted>{Math.round(item.correct_count / item.total_count * 100)}% correct</Label></View>
        </View>)}
        {overview.history.length > 4 && <Press label={showAllHistory ? "Show fewer sessions" : "Show all recent sessions"}
          expanded={showAllHistory} onPress={() => setShowAllHistory(!showAllHistory)} style={{ minHeight: 44, justifyContent: "center" }}>
          <Label size={13} style={{ textDecorationLine: "underline" }}>{showAllHistory ? "Show fewer sessions" : "Show all recent sessions"}</Label>
        </Press>}
      </View> : <View style={{ paddingTop: 4, gap: 4 }}><Label>Your first review goes here.</Label><Copy>Finish a session to see how it went.</Copy></View>}
    </View>
  </View>;
}
