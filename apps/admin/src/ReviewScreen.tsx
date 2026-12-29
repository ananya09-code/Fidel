import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { describeError, englishMeaning, type AdminApi, type Language, type Recording } from "./api";
import { usePlayback } from "./audio";
import { RecordingSheet } from "./RecordingSheet";
import { radius, space, usePalette } from "./theme";
import { Banner, Button, EmptyState, Icon, IconButton, Loading, Segmented, T, Word } from "./ui";

export type ReviewFilter = "pending" | "approved" | "rejected" | "failed";
const PAGE_SIZE = 20;

export function ReviewScreen({ api, language, filter, setFilter, batchId, clearBatch }: {
  api: AdminApi;
  language: Language;
  filter: ReviewFilter;
  setFilter: (value: ReviewFilter) => void;
  batchId: string | null;
  clearBatch: () => void;
}) {
  const c = usePalette();
  const client = useQueryClient();
  const [open, setOpen] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [retrying, setRetrying] = useState(false);

  const summary = useQuery({ queryKey: ["review", "summary", language], queryFn: () => api.summary(language), retry: false });
  const list = useInfiniteQuery({
    queryKey: ["review", "recordings", language, filter, batchId],
    queryFn: ({ pageParam }) => api.recordings({ language, status: filter, batchId: batchId ?? undefined }, pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.total_pages ? last.page + 1 : undefined),
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const counts = summary.data;

  async function retryAll() {
    setRetrying(true);
    setNotice(null);
    try {
      const ids = items.filter((item) => item.status === "failed").map((item) => item.id);
      await api.retry(ids);
      setNotice({ kind: "ok", text: `Trying ${ids.length} again. They move to To review when they're ready.` });
      void client.invalidateQueries({ queryKey: ["review"] });
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setRetrying(false);
    }
  }

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.sm }}>
      <Segmented<ReviewFilter>
        value={filter}
        onChange={setFilter}
        size="sm"
        options={[
          { value: "pending", label: "To review", count: counts?.pending },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Rejected" },
          { value: "failed", label: "Failed", count: counts?.failed || undefined },
        ]}
      />
      {batchId ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: c.accentSoft, borderRadius: radius.pill, paddingLeft: space.lg, paddingRight: 4, minHeight: 40 }}>
          <T kind="label" style={{ flex: 1 }}>{`One batch · ${batchId.slice(0, 8)}`}</T>
          <IconButton icon="close" label="Show every batch" size={34} onPress={clearBatch} />
        </View>
      ) : null}
      {filter === "failed" && items.length > 0 ? <Button label={`Try all ${items.length} again`} kind="tonal" busy={retrying} onPress={() => void retryAll()} /> : null}
      {notice ? <Banner kind={notice.kind} text={notice.text} onClose={() => setNotice(null)} /> : null}
    </View>
  );

  return (
    <>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl }}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <Row recording={item} first={index === 0} last={index === items.length - 1} onOpen={() => setOpen(index)} />
        )}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => { void list.refetch(); void summary.refetch(); }} tintColor={c.muted} colors={[c.primary]} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
        ListEmptyComponent={
          list.isPending ? <Loading />
            : list.isError ? (
              <View style={{ gap: space.md, paddingTop: space.lg }}>
                <Banner kind="error" text={describeError(list.error)} />
                <Button label="Try again" kind="tonal" onPress={() => void list.refetch()} />
              </View>
            )
            : filter === "pending"
              ? <EmptyState title="All caught up" body="Nothing is waiting for review in this language. Make more under Voices." />
              : <EmptyState title="Nothing here" body={`No ${filter} recordings${batchId ? " in this batch" : ""}.`} />
        }
        ListFooterComponent={list.isFetchingNextPage ? <Loading /> : undefined}
      />
      {open !== null ? <RecordingSheet api={api} queue={items} startIndex={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Row({ recording, first, last, onOpen }: { recording: Recording; first: boolean; last: boolean; onOpen: () => void }) {
  const c = usePalette();
  const playback = usePlayback();
  const meaning = englishMeaning(recording);
  const isCurrent = playback.currentId === recording.id;
  const playing = isCurrent && playback.playing;
  const failed = recording.status === "failed";

  return (
    <View style={{
      backgroundColor: c.surface,
      borderTopLeftRadius: first ? radius.lg : 0, borderTopRightRadius: first ? radius.lg : 0,
      borderBottomLeftRadius: last ? radius.lg : 0, borderBottomRightRadius: last ? radius.lg : 0,
      overflow: "hidden",
    }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${recording.text}${meaning ? `, ${meaning}` : ""}. Open to review`}
        android_ripple={{ color: c.sunken }}
        style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingLeft: space.md, paddingRight: space.lg, minHeight: 72 }}
      >
        {recording.has_audio ? (
          <IconButton
            icon={playing ? "pause" : "play"}
            label={playing ? `Pause ${recording.text}` : `Play ${recording.text}`}
            tone="soft"
            busy={playback.loadingId === recording.id}
            onPress={() => playback.toggle(recording.id)}
          />
        ) : (
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.dangerSoft, alignItems: "center", justifyContent: "center" }}>
            <Icon name="alert" size={20} color={c.danger} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Word text={recording.text} size={17} numberOfLines={1} />
          <T kind="caption" color={failed ? c.danger : c.muted} numberOfLines={1}>
            {failed ? (recording.generation_error ?? "Generation failed") : [meaning, recording.attempt > 1 ? `take ${recording.attempt}` : null].filter(Boolean).join("  ·  ") || recording.speaker_id || ""}
          </T>
        </View>
        <View style={{ transform: [{ rotate: "-90deg" }] }}>
          <Icon name="chevron" size={18} color={c.muted} />
        </View>
      </Pressable>
      {!last ? <View style={{ height: 1, backgroundColor: c.line, marginLeft: 72 }} /> : null}
    </View>
  );
}
