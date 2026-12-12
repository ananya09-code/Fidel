import { createMiddleware, createStart } from "@tanstack/react-start";
import { canonicalRedirect } from "@/lib/seo";

// Send requests on duplicate hosts (for example fidel.vercel.app) to fidelapp.et so
// search engines index one copy of the site.
const canonicalHost = createMiddleware().server(({ request, next }) => {
  const target = canonicalRedirect(request.url);
  if (target) return new Response(null, { status: 308, headers: { Location: target } });
  return next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [canonicalHost],
}));
