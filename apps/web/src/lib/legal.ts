import { SITE_URL } from "@/lib/seo";

/** The person responsible for Fidel and its users' data, named on the policy pages. */
export const LEGAL_OWNER = "Ananya Mangistu";
export const LEGAL_CONTACT_EMAIL = "ananyamengistu06@gmail.com";
export const LEGAL_UPDATED = "16 December 2026";

/** Head for a public, indexable policy page. */
export function legalHead(path: string, title: string, description: string) {
  return () => ({
    meta: [
      { title: `${title} | Fidel` },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: `${SITE_URL}${path}` },
      { property: "og:title", content: `${title} | Fidel` },
      { property: "og:description", content: description },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}${path}` }],
  });
}
