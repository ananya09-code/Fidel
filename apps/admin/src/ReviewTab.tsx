import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, View } from "react-native";
import { describeError, type AdminApi, type Language, type Recording } from "./api";
import { RecordingCard, type CardAction } from "./RecordingCard";
import { Button, Chip, Label, Notice, styles, usePalette } from "./ui";

export const statusFilters = [
  { value: "pending", label: "To review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "failed", label: "Failed" },
  { value: "", label: "All" },
] as const;

const PAGE_SIZE = 15;

const successText: Record<CardAction, string> = {
  approve: "Approved. Learners will hear it now.",
  reject: "Rejected.",
  regenerate: "A new recording is being made. It replaces this one when it's ready.",
  retry: "Trying that one again.",
  trim: "Trimmed clip published. The original is kept in history.",
};

export function ReviewTab({ api, language, status, setStatus, batchId, clearBatch }: {
  api: AdminApi;
  language: Language;
  status: string;
  setStatus: (value: string) => void;
  batchId: string | null;
  clearBatch: () => void;
}) {
  const c = usePalette();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const list = useInfiniteQuery({
    queryKey: ["review", "recordings", language, status, batchId],
    queryFn: ({ pageParam }) => api.recordings({ language, status: status || undefined, batchId: batchId ?? undefined }, pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.total_pages ? last.page + 1 : undefined),
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;
  const failedHere = items.filter((item) => item.status === "failed").map((item) => item.id);

  async function run(recording: Recording, action: CardAction, reason?: string) {
    setBusyId(recording.id);
    setNotice(null);
    try {
      if (action === "approve") await api.approve(recording.id);
      else if (action === "reject") await api.reject(recording.id, reason);
      else if (action === "regenerate") await api.regenerate(recording.id);
      else await api.retry([recording.id]);
      setNotice({ kind: "ok", text: successText[action] });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function trim(recording: Recording, startMs: number, endMs: number): Promise<boolean> {
    setBusyId(recording.id);
    setNotice(null);
    try {
      await api.trim(recording.id, startMs, endMs);
      setNotice({ kind: "ok", text: successText.trim });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
      return true;
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function retryAll() {
    setNotice(null);
    try {
      await api.retry(failedHere);
      setNotice({ kind: "ok", text: `Trying ${failedHere.length} failed recording${failedHere.length === 1 ? "" : "s"} again.` });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    }
  }

  const header = (
    <View style={{ gap: 12, paddingBottom: 4 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {statusFilters.map((filter) => (
          <Chip key={filter.value || "all"} label={filter.label} selected={status === filter.value} onPress={() => setStatus(filter.value)} />
        ))}
      </ScrollView>
      {batchId ? (
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Label muted size={14}>Showing batch {batchId.slice(0, 8)}</Label>
          <Button label="Show all batches" onPress={clearBatch} style={{ minHeight: 36 }} />
        </View>
      ) : null}
      {list.isSuccess ? <Label muted size={14}>{total} recording{total === 1 ? "" : "s"}</Label> : null}
      {status === "failed" && failedHere.length > 0 ? (
        <Button label={`Try all ${failedHere.length} again`} onPress={() => void retryAll()} />
      ) : null}
      {notice ? <Notice kind={notice.kind} text={notice.text} onClose={() => setNotice(null)} /> : null}
    </View>
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      ListHeaderComponent={header}
      renderItem={({ item }) => <RecordingCard api={api} recording={item} busy={busyId === item.id} onAction={(r, a, why) => void run(r, a, why)} onTrim={trim} />}
      refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} tintColor={c.muted} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
      ListEmptyComponent={
        list.isPending ? <ActivityIndicator color={c.muted} style={{ marginTop: 32 }} />
          : list.isError ? (
            <View style={{ gap: 10 }}>
              <Notice kind="error" text={describeError(list.error)} />
              <Button label="Try again" onPress={() => void list.refetch()} />
            </View>
          )
          : <Label muted style={{ textAlign: "center", marginTop: 24 }}>{status === "pending" ? "Nothing waiting for review. Nice." : "No recordings here."}</Label>
      }
      ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={c.muted} /> : undefined}
    />
  );
}
