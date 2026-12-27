import { Analytics } from "@/components/analytics/Analytics";
import { VercelWebAnalytics } from "@/components/analytics/VercelWebAnalytics";

import {
  HeadContent,
  Link,
  Scripts,
  Outlet,
  createRootRoute,
} from "@tanstack/react-router";
import { ClerkProvider } from "@clerk/tanstack-react-start";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import { FidelTeacherMark } from "@/components/common-ui/FidelTeacherMark";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { PageState } from "@/components/common-ui/PageState";
import { AuthLoading } from "@/components/auth/AuthLoading";
import { InstallFidelProvider } from "@/components/install/InstallFidel";
import { PreferenceThemeSync, ThemeProvider } from "@/components/theme/ThemeProvider";
import { themeInitScript } from "@/lib/theme";
import { clerkFormRequested } from "@/lib/clerk-assets";
import { defaultSeoMeta, sessionHintScript } from "@/lib/seo";

import { clerkAmharic } from "@/i18n/clerk-am";
import "@/i18n/app-language";
import "../styles.css";
import manropeLatin from "@/assets/fonts/manrope-latin.woff2?url";
import { currentLanguage, t } from "@/i18n/translate";
import { AccountLanguageSync } from "@/components/language/AccountLanguageSync";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#173a40" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Fidel" },
      ...defaultSeoMeta,
    ],
    links: [
      { rel: "preload", href: manropeLatin, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/fidel-icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/fidel-icon-180.png", sizes: "180x180" },
    ],
  }),
  component: RootComponent,
  pendingComponent: AuthLoading,
  notFoundComponent: () => <main className="app-standalone"><span className="app-standalone-noel" aria-hidden="true"><NoelGuide step={4} /></span><h1>{t("That page wandered off.")}</h1><p>{t("Let’s find your way back.")}</p><Link to="/" className="app-primary">{t("Back to Fidel")}</Link></main>,
  errorComponent: ({ reset }) => <main className="app-standalone"><h1>{t("A small pause.")}</h1><PageState kind="error" title={t("We couldn’t open this page")} description={t("Please try again.")} actionLabel={t("Try again")} onAction={reset} /><Link to="/" className="app-text-link">{t("Back to Fidel")}</Link></main>,
});

function RootComponent() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  const clerkKey =
    typeof publishableKey === "string" && publishableKey.trim().length > 0
      ? publishableKey
      : null;

  const clerkText = currentLanguage() === "am" ? clerkAmharic : {};

  return (
    <html lang={currentLanguage()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: sessionHintScript }} />
        <HeadContent />
      </head>

      <body>
        {clerkKey ? (
          <ClerkProvider publishableKey={clerkKey} prefetchUI={clerkFormRequested ? undefined : false} localization={{
            ...clerkText,
            signIn: { ...clerkText.signIn, start: { ...clerkText.signIn?.start, title: t("Welcome back."), subtitle: t("Sign in to continue learning.") } },
            signUp: { ...clerkText.signUp, start: { ...clerkText.signUp?.start, title: t("Begin with a hello."), subtitle: t("Create your Fidel account.") } },
          }}>
            <QueryClientProvider client={queryClient}>
              <ThemeProvider>
                <PreferenceThemeSync />
                <AccountLanguageSync />
                <Analytics />
                <InstallFidelProvider><Outlet /></InstallFidelProvider>
              </ThemeProvider>
            </QueryClientProvider>
          </ClerkProvider>
        ) : (
          <MissingClerkConfig />
        )}

        <VercelWebAnalytics />
        <Scripts />
      </body>
    </html>
  );
}

function MissingClerkConfig() {
  return <main className="app-standalone"><FidelTeacherMark className="auth-wait-teacher" /><h1>{t("Fidel needs a moment of setup.")}</h1><PageState kind="error" title={t("Sign-in is not configured")} description={t("Add the Clerk publishable key to the web environment, then restart the app.")} /></main>;
}
