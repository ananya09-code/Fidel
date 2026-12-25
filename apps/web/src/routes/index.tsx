
import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@clerk/tanstack-react-start";
import { EditorialLanding } from "@/components/landing-ui/EditorialLanding";
import { AuthLoading } from "@/components/auth/AuthLoading";
import { PageState } from "@/components/common-ui/PageState";
import { usePreferences } from "@/hooks/use-preferences";
import { appEntryState } from "@/lib/first-run";
import { landingHead } from "@/lib/seo";
import { errorText, t } from "@/i18n/translate";

export const Route = createFileRoute("/")({
  head: landingHead,
  component: LandingPage,
});

function LandingPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const preferences = usePreferences();
  const entry = appEntryState(isLoaded, Boolean(isSignedIn), {
    isPending: preferences.isPending,
    isError: preferences.isError,
    onboarding_completed: preferences.data?.onboarding_completed,
  });

  useEffect(() => {
    if (entry === "onboarding") window.location.replace("/onboarding");
    else if (entry === "ready") window.location.replace("/Home");
  }, [entry]);

  const signedOut = isLoaded && !isSignedIn;
  useEffect(() => {
    if (signedOut) delete document.documentElement.dataset.fidelSession;
  }, [signedOut]);

  // Render the landing page on the server and until Clerk answers, so search engines and
  // first-time visitors get real content. Returning learners are covered by the session hint
  // (see sessionHintScript), which swaps the landing for the loading state before first paint.
  if (!isLoaded || entry === "sign-in") {
    return <><EditorialLanding /><div className="landing-session-wait"><AuthLoading /></div></>;
  }
  if (entry === "error") return <main className="app-standalone"><PageState kind="error" title={t("We couldn’t load your setup")} description={errorText(preferences.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void preferences.refetch()} /></main>;
  return <AuthLoading />;
}
