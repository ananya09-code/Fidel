import { createFileRoute } from "@tanstack/react-router";

import { PageState } from "@/components/common-ui/PageState";
import { SentenceSession } from "@/components/learn-ui/sentences/SentenceSession";
import { usePreferences } from "@/hooks/use-preferences";
import { useSentences } from "@/hooks/use-sentences";
import { characterForTopic } from "@/lib/character-cast";
import { errorText, t } from "@/i18n/translate";

export const Route = createFileRoute("/_app/review_/sentences")({ component: SentencesPage });

function SentencesPage() {
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  const sentences = useSentences(languageCode);
  if (preferences.isPending || (languageCode && sentences.isPending)) return <PageState kind="loading" title={t("Loading your sentences")} />;
  if (preferences.isError || sentences.isError || !languageCode || !sentences.data) {
    return <PageState kind="error" title={t("Couldn't load your sentences")} description={errorText(preferences.error ?? sentences.error, "Please try again.")}
      actionLabel={t("Try again")} onAction={() => { void preferences.refetch(); void sentences.refetch(); }} />;
  }
  return <SentenceSession exercises={sentences.data.exercises} character={characterForTopic(languageCode, "coffee")} />;
}
