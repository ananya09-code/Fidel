import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import type { LearningPathResponse, ProgressSummary } from "@/lib/api/learning";
import { learningLanguages } from "@/lib/languages";
import { Character } from "./Character";
import { Rise } from "./HomeScreen";
import { Button, Icon, Label, Press, row, usePalette } from "./ui";

type Props = {
  path: LearningPathResponse;
  progress: ProgressSummary;
  openLesson: (id: string) => void;
  goReview: () => void;
  goQuest: () => void;
};

const village = { light: require("../assets/quest/village.png"), dark: require("../assets/quest/village-dark.png") };

export function LearnScreen({ path, progress, openLesson, goReview, goQuest }: Props) {
  const color = usePalette();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const lessons = path.levels.flatMap((level) => level.lessons);
  const completed = new Set(progress.completed_lesson_keys);
  const finished = lessons.filter((lesson) => completed.has(lesson.id)).length;
  const attempt = progress.in_progress.find((item) => lessons.some((lesson) => lesson.id === item.lesson_key) && !completed.has(item.lesson_key));
  const next = lessons.find((lesson) => lesson.id === attempt?.lesson_key) ?? lessons.find((lesson) => !completed.has(lesson.id));
  const currentLevel = next ? path.levels.find((level) => level.lessons.some((lesson) => lesson.id === next.id)) : undefined;
  const levelPosition = next && currentLevel ? currentLevel.lessons.findIndex((lesson) => lesson.id === next.id) + 1 : 0;
  const gold = color.gold;
  const percent = lessons.length ? Math.round(finished / lessons.length * 100) : 0;
  const attemptFraction = attempt?.question_count ? Math.min(1, attempt.question_index / attempt.question_count) : 0;

  return <View style={{ gap: 16 }}>
    <Rise order={0}>
      <View style={{ gap: 10, paddingBottom: 2 }}>
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>Your learning path</Text>
          <Label muted size={13}>{learningLanguages[path.language_code].name} · One conversation at a time.</Label>
        </View>
        {lessons.length > 0 && <View style={[row, { gap: 12 }]}>
          <View accessibilityRole="progressbar" accessibilityLabel={`${finished} of ${lessons.length} lessons completed`}
            accessibilityValue={{ min: 0, max: lessons.length, now: finished }} style={[styles.track, { backgroundColor: color.line }]}>
            <View style={[styles.fill, { width: `${percent}%`, backgroundColor: gold }]} />
          </View>
          <Label muted size={12} style={{ fontVariant: ["tabular-nums"] }}>{finished}/{lessons.length} lessons</Label>
        </View>}
      </View>
    </Rise>

    {!lessons.length ? <View style={{ paddingVertical: 24 }}><Label>No lessons are available for this language yet.</Label></View> : <>
      <Rise order={1}>
        {/* Learn's own look: a light card with the path itself as beads, rather than Home's woven green banner. */}
        <View style={[styles.hero, { backgroundColor: color.tint, borderColor: color.line }]}>
          {currentLevel && <View accessible accessibilityLabel={`${currentLevel.title}: lesson ${levelPosition} of ${currentLevel.lessons.length}`} style={[row, styles.beads]}>
            {currentLevel.lessons.map((lesson, at) => {
              const state = completed.has(lesson.id) ? "done" : lesson.id === next?.id ? "active" : "locked";
              return <View key={lesson.id} style={[row, { flex: at ? 1 : 0, gap: 0 }]}>
                {at > 0 && <View style={[styles.beadLine, { backgroundColor: state === "locked" ? color.line : state === "done" ? color.success : gold }]} />}
                <View style={[styles.bead, state === "active" && styles.beadActive, {
                  backgroundColor: state === "done" ? color.success : state === "active" ? gold : color.panel,
                  borderColor: state === "locked" ? color.line : state === "done" ? color.success : color.panel,
                }]}>{state === "done" && <Icon name="check" size={10} tint={color.paper} />}</View>
              </View>;
            })}
          </View>}
          <View style={[row, { alignItems: "flex-start", gap: 12 }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={[styles.eyebrow, { color: color.muted }]}>
                {next ? `${attempt ? "CONTINUE" : "UP NEXT"} · ${currentLevel?.title.toUpperCase() ?? ""} ${levelPosition} OF ${currentLevel?.lessons.length ?? lessons.length}` : "PATH COMPLETE"}
              </Text>
              <Text accessibilityRole="header" style={[styles.heroTitle, { color: color.ink }]}>{next?.title ?? "Look how far you’ve come."}</Text>
              <Label size={13} muted>
                {next ? `${next.word_count} ${next.word_count === 1 ? "word" : "words"}${attempt ? ` · ${attempt.question_index} of ${attempt.question_count} questions done` : ` · ${next.subtitle}`}`
                  : "Keep familiar words fresh with a review."}
              </Label>
            </View>
            <Character language={path.language_code} topic={next?.title} width={56} />
          </View>
          {attempt && <View accessibilityRole="progressbar" accessibilityLabel="Lesson progress"
            accessibilityValue={{ min: 0, max: Math.max(1, attempt.question_count), now: Math.min(attempt.question_index, attempt.question_count) }}
            style={[styles.heroTrack, { backgroundColor: color.line }]}>
            <View style={[styles.heroFill, { width: `${Math.max(4, attemptFraction * 100)}%`, backgroundColor: gold }]} />
          </View>}
          <Button kind="gold" title={next ? attempt ? "Continue lesson" : "Start lesson" : "Review words"}
            onPress={() => next ? openLesson(next.id) : goReview()} style={styles.heroButton} />
        </View>
      </Rise>

      <Rise order={2}>
        <Press label="Fidel Quest. The village is waiting. Use your words in short conversations" onPress={goQuest}
          style={[row, styles.quest, { backgroundColor: color.tint }]}>
          <Image accessible={false} source={color.dark ? village.dark : village.light} style={styles.village} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Label strong size={14}>Fidel Quest · The village is waiting</Label>
            <Label muted size={12}>Use your words in short conversations. Each new word opens another door.</Label>
          </View>
          <Icon name="arrow" size={17} />
        </Press>
      </Rise>

      {path.levels.map((level, levelIndex) => {
        const done = level.lessons.filter((lesson) => completed.has(lesson.id)).length;
        const complete = done === level.lessons.length && done > 0;
        const active = level.lessons.some((lesson) => lesson.id === next?.id);
        const open = expanded[level.id] ?? (active || (!next && done > 0));
        return <Rise key={level.id} order={3 + levelIndex}>
          <View style={[styles.level, { backgroundColor: color.panel, borderColor: active ? gold : color.line }]}>
            <Press label={`${level.title}, ${done} of ${level.lessons.length} completed`} expanded={open} onPress={() => setExpanded({ ...expanded, [level.id]: !open })}
              style={[row, { minHeight: 76, paddingHorizontal: 16, gap: 12 }]}>
              <View style={[styles.levelMark, { borderColor: complete ? color.success : active ? gold : color.line, backgroundColor: complete ? color.success : "transparent" }]}>
                {active && !complete && <View style={[styles.levelDot, { backgroundColor: gold }]} />}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text accessibilityRole="header" style={[styles.levelTitle, { color: color.ink }]}>{level.title}</Text>
                <Label muted size={12}>{level.subtitle} · {level.total_words} words</Label>
              </View>
              <Label muted size={13} style={{ fontVariant: ["tabular-nums"] }}>{done}/{level.lessons.length}</Label>
              <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}><Icon name="chevron" size={18} /></View>
            </Press>
            {open && <View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 14 }}>
              {level.lessons.map((lesson, index) => {
                const state = completed.has(lesson.id) ? "done" : lesson.id === next?.id ? "active" : "locked";
                const shifted = index % 2 === 1;
                const body = <>
                  <View style={[styles.nodeHalo, state === "active" && { backgroundColor: color.dark ? "rgba(233,160,51,0.2)" : "rgba(233,160,51,0.22)" }]}>
                    <View style={[styles.node, { backgroundColor: state === "active" ? gold : state === "done" ? color.success : color.tint,
                      borderColor: state === "locked" ? color.line : "transparent" }]}>
                      <Icon name={state === "done" ? "check" : state === "active" ? "play" : "lock"} size={19}
                        tint={state === "done" ? color.paper : state === "active" ? color.goldInk : color.muted} />
                    </View>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <View style={[row, { gap: 8 }]}>
                      <Label strong size={15} style={{ flexShrink: 1, opacity: state === "locked" ? 0.7 : 1 }}>{lesson.title}</Label>
                      {state === "active" && <View style={[styles.pill, { backgroundColor: gold }]}><Text style={[styles.pillText, { color: color.goldInk }]}>UP NEXT</Text></View>}
                    </View>
                    <Label muted size={13}>{lesson.subtitle}</Label>
                    <Label muted size={12}>{lesson.word_count} {lesson.word_count === 1 ? "word" : "words"} · {state === "done" ? "Completed · tap to practise" : state === "active" ? "Ready when you are" : "Finish earlier lessons to unlock"}</Label>
                  </View>
                  {state !== "locked" && <Icon name="arrow" size={18} tint={state === "active" ? color.ink : color.muted} />}
                </>;
                return <View key={lesson.id}>
                  {state === "locked" ? <View accessible accessibilityLabel={`${lesson.title}, locked`} style={[row, styles.lesson, { paddingLeft: shifted ? 34 : 4 }]}>{body}</View>
                    : <Press label={`${state === "done" ? "Practise" : "Start"} ${lesson.title}`} onPress={() => openLesson(lesson.id)}
                      style={[row, styles.lesson, { paddingLeft: shifted ? 34 : 4 }, state === "active" && { backgroundColor: color.tint }]}>{body}</Press>}
                  {index < level.lessons.length - 1 && <View accessible={false} style={styles.trail}>
                    {Array.from({ length: 12 }, (_, dot) => {
                      const t = dot / 11;
                      const curve = t * t * (3 - 2 * t);
                      const x = shifted ? 62 - 34 * curve : 28 + 34 * curve;
                      return <View key={dot} style={{ position: "absolute", left: x - 2, top: t * 50, width: 4, height: 4, borderRadius: 2,
                        backgroundColor: state === "done" ? gold : color.muted, opacity: state === "done" ? 0.9 : 0.35 }} />;
                    })}
                  </View>}
                </View>;
              })}
            </View>}
          </View>
        </Rise>;
      })}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  title: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 14, overflow: "hidden" },
  beads: { gap: 0, paddingVertical: 2 },
  beadLine: { flex: 1, height: 2, borderRadius: 1, marginHorizontal: 3 },
  bead: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  beadActive: { width: 22, height: 22, borderRadius: 11, borderWidth: 4 },
  eyebrow: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  heroTitle: { fontFamily: "Merriweather", fontSize: 27, lineHeight: 36, letterSpacing: -0.6 },
  heroTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  heroFill: { height: 6, borderRadius: 3 },
  heroButton: { width: "100%", minHeight: 52, borderRadius: 14 },
  quest: { borderRadius: 18, padding: 12, gap: 12 },
  village: { width: 58, height: 58, borderRadius: 12 },
  level: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  levelMark: { width: 18, height: 18, margin: 3, borderRadius: 3, borderWidth: 2, transform: [{ rotate: "45deg" }], alignItems: "center", justifyContent: "center" },
  levelDot: { width: 6, height: 6, borderRadius: 1 },
  levelTitle: { fontFamily: "Merriweather", fontSize: 17, lineHeight: 24 },
  lesson: { minHeight: 76, gap: 12, paddingRight: 8, borderRadius: 14 },
  nodeHalo: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center" },
  node: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  pill: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  pillText: { fontFamily: "ManropeBold", fontSize: 10, letterSpacing: 0.8 },
  trail: { height: 54, width: 96, marginTop: -12, marginBottom: -12 },
});
