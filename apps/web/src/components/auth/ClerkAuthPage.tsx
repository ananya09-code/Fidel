import { useEffect } from "react";
import { SignIn, SignUp, useAuth } from "@clerk/tanstack-react-start";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { getPostAuthTarget } from "@/lib/auth-redirect";
import { clerkFormRequested } from "@/lib/clerk-assets";
import { t } from "@/i18n/translate";

const appearance = {
  layout: {
    // Social sign-in (Google) first, email underneath.
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    // The orange "Development mode" badge only appears with development keys
    // and reads as "is this site real?" to learners.
    unsafe_disableDevelopmentModeWarnings: true,
  },
  variables: {
    colorPrimary: "var(--auth-action)",
    colorPrimaryForeground: "var(--auth-action-text)",
    colorForeground: "var(--auth-ink)",
    colorMutedForeground: "var(--auth-muted)",
    colorBackground: "var(--auth-paper)",
    colorInput: "var(--auth-input)",
    colorInputForeground: "var(--auth-ink)",
    borderRadius: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    fontSize: "1rem",
  },
  elements: {
    rootBox: "auth-clerk-root",
    cardBox: "auth-clerk-box",
    card: "auth-clerk-card",
    headerTitle: "auth-clerk-title",
    headerSubtitle: "auth-clerk-subtitle",
    formButtonPrimary: "auth-clerk-primary",
    buttonArrowIcon: "auth-clerk-arrow",
    socialButtonsBlockButton: "auth-clerk-social",
    formFieldInput: "auth-clerk-input",
    footerActionLink: "auth-clerk-link",
    footer: "auth-clerk-footer",
    dividerLine: "auth-clerk-divider",
    dividerText: "auth-clerk-muted",
  },
} as const;

type ClerkAuthPageProps = {
  mode: "sign-in" | "sign-up";
  redirect?: string;
};

export function ClerkAuthPage({ mode, redirect }: ClerkAuthPageProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const isSignIn = mode === "sign-in";
  // Every auth method enters the same saved-preferences gate in the app shell.
  const fallback = "/Home";
  const target = getPostAuthTarget(redirect);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      window.location.replace(target);
    }
  }, [isLoaded, isSignedIn, target]);

  // Reached from a page that skipped Clerk's form, such as after signing out: load it fresh.
  useEffect(() => {
    if (!clerkFormRequested) window.location.reload();
  }, []);

  const alternatePath = isSignIn ? "/sign-up" : "/sign-in";
  const alternateUrl =
    target === fallback
      ? alternatePath
      : `${alternatePath}?redirect=${encodeURIComponent(target)}`;

  // Same shape and position as the Clerk form, so nothing jumps when it mounts.
  const loading = (
    <div className="auth-form-loading" role="status">
      <h1>{isSignIn ? t("Welcome back.") : t("Begin with a hello.")}</h1>
      <p>{isSignIn ? t("Sign in to continue learning.") : t("Create your Fidel account.")}</p>
      <span className="auth-skeleton" />
      <span className="auth-skeleton auth-skeleton-rule" />
      <span className="auth-skeleton auth-skeleton-label" />
      <span className="auth-skeleton" />
      <span className="auth-skeleton auth-skeleton-action" />
      <span className="sr-only">{t("Opening secure authentication")}</span>
    </div>
  );

  return (
    <AuthLayout variant={mode}>
      <div className="auth-clerk-host">
        {(!isLoaded || !clerkFormRequested) && loading}
        {!clerkFormRequested ? null : isSignIn ? (
          <SignIn
            routing="path"
            path="/sign-in"
            forceRedirectUrl={target}
            fallbackRedirectUrl={target}
            signUpUrl={alternateUrl}
            appearance={appearance}
          />
        ) : (
          <SignUp
            routing="path"
            path="/sign-up"
            forceRedirectUrl={target}
            fallbackRedirectUrl={target}
            signInUrl={alternateUrl}
            appearance={appearance}
          />
        )}
      </div>
    </AuthLayout>
  );
}
