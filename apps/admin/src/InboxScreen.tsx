import { useInfiniteQuery } from "@tanstack/react-query";
import { FlatList, Linking, Pressable, RefreshControl, View } from "react-native";
import { describeError, type AdminApi, type FeedbackItem } from "./api";
import { fonts, radius, space, usePalette } from "./theme";
import { Banner, Button, EmptyState, Loading, T } from "./ui";

const categoryNames: Record<FeedbackItem["category"], string> = {
  bug: "Something isn’t working",
  idea: "Idea",
  content: "Word or audio",
  other: "Other",
};

/** Private learner notes, newest first. */
export function InboxScreen({ api }: { api: AdminApi }) {
  const c = usePalette();
  const list = useInfiniteQuery({
    queryKey: ["feedback"],
    queryFn: ({ pageParam }) => api.feedback(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined),
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.sm }}
      renderItem={({ item }) => <Note item={item} />}
      refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} tintColor={c.muted} colors={[c.primary]} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
      ListEmptyComponent={
        list.isPending ? <Loading />
          : list.isError ? (
            <View style={{ gap: space.md }}>
              <Banner kind="error" text={describeError(list.error)} />
              <Button label="Try again" kind="tonal" onPress={() => void list.refetch()} />
            </View>
          )
          : <EmptyState title="No notes yet" body="Feedback learners send from the app shows up here." />
      }
      ListFooterComponent={list.isFetchingNextPage ? <Loading /> : undefined}
    />
  );
}

function Note({ item }: { item: FeedbackItem }) {
  const c = usePalette();
  const when = new Date(item.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
        <T kind="label" color={item.category === "bug" ? c.danger : c.inkSoft} style={{ fontFamily: fonts.semibold }}>{categoryNames[item.category]}</T>
        <T kind="caption" color={c.muted}>{when}</T>
      </View>
      <T kind="body" selectable>{item.message}</T>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, marginTop: 2 }}>
        <T kind="caption" color={c.muted} numberOfLines={1} style={{ flex: 1 }}>{item.page_path}</T>
        {item.email ? (
          <Pressable accessibilityRole="link" accessibilityLabel={`Reply to ${item.email}`} hitSlop={8} onPress={() => void Linking.openURL(`mailto:${item.email}`)}>
            <T kind="label" color={c.primary} style={{ fontFamily: fonts.semibold }}>Reply</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
