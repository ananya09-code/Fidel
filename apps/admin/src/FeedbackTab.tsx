import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, View } from "react-native";
import { describeError, type AdminApi, type FeedbackItem } from "./api";
import { Button, Card, Label, Notice, fonts, styles, usePalette } from "./ui";

const categoryNames: Record<FeedbackItem["category"], string> = {
  bug: "Something isn’t working",
  idea: "Idea",
  content: "Word or audio",
  other: "Other",
};

/** Private learner notes, newest first. */
export function FeedbackTab({ api }: { api: AdminApi }) {
  const c = usePalette();
  const list = useInfiniteQuery({
    queryKey: ["feedback"],
    queryFn: ({ pageParam }) => api.feedback(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined),
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const total = list.data?.pages[0]?.total;

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      ListHeaderComponent={total !== undefined ? <Label muted size={14}>{`${total} note${total === 1 ? "" : "s"}`}</Label> : undefined}
      renderItem={({ item }) => <FeedbackCard item={item} />}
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
          : <Label muted style={{ textAlign: "center", marginTop: 24 }}>No feedback yet.</Label>
      }
      ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={c.muted} /> : undefined}
    />
  );
}

function FeedbackCard({ item }: { item: FeedbackItem }) {
  const c = usePalette();
  return (
    <Card>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
        <Label bold size={14}>{categoryNames[item.category]}</Label>
        <Label muted size={12}>{new Date(item.created_at).toLocaleString()}</Label>
      </View>
      <Label style={{ lineHeight: 22 }}>{item.message}</Label>
      <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 4 }}>
        <Label muted size={12}>{`Page: ${item.page_path}`}</Label>
        {item.email ? (
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`mailto:${item.email}`)}>
            <Label size={13} style={{ fontFamily: fonts.bold, textDecorationLine: "underline" }}>{`Reply to ${item.email}`}</Label>
          </Pressable>
        ) : <Label muted size={12}>Contact not requested</Label>}
      </View>
    </Card>
  );
}
