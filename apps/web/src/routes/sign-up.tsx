import { createFileRoute } from "@tanstack/react-router";

import { ClerkAuthPage } from "@/components/auth/ClerkAuthPage";
import { validateAuthRedirectSearch } from "@/lib/auth-redirect";
import { accountLinks } from "@/lib/clerk-assets";

export const Route = createFileRoute("/sign-up")({
  head: () => ({ links: accountLinks({ form: true }) }),
  validateSearch: validateAuthRedirectSearch,
  component: SignUpPage,
});

function SignUpPage() {
  const { redirect } = Route.useSearch();

  return <ClerkAuthPage mode="sign-up" redirect={redirect} />;
}
