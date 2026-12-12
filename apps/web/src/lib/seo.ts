// Search and social metadata for the public site. Only the landing page is meant
// to appear in search results; every other route inherits `noindex` from the root.

export const SITE_URL = "https://fidelapp.et";
export const SITE_NAME = "Fidel";
export const SITE_TITLE = "Fidel | Learn Amharic, Oromo & Tigrinya, word by word";
export const SITE_DESCRIPTION =
  "Learn Ethiopian languages with short daily lessons, native audio recordings and spaced review. Start with Amharic, Afaan Oromoo or Tigrinya for free.";
export const OG_IMAGE = `${SITE_URL}/og-image.png`;
export const OG_IMAGE_ALT = "Fidel: Ethiopia, word by word. Learn Amharic, Afaan Oromoo and Tigrinya.";

// Hosts that serve the same deployment and should send visitors and crawlers to the main domain.
const DUPLICATE_HOSTS = new Set(["fidel.vercel.app", "www.fidelapp.et"]);

/** Returns the main-domain URL when a request arrives on a duplicate host, otherwise null. */
export function canonicalRedirect(requestUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (!DUPLICATE_HOSTS.has(url.hostname.toLowerCase())) return null;
  return `${SITE_URL}${url.pathname}${url.search}`;
}

/** Shared by the root route: defaults that keep app screens out of search results. */
export const defaultSeoMeta = [
  { title: SITE_NAME },
  { name: "description", content: SITE_DESCRIPTION },
  { name: "robots", content: "noindex, follow" },
  { property: "og:site_name", content: SITE_NAME },
  { property: "og:type", content: "website" },
  { property: "og:locale", content: "en_US" },
  { property: "og:title", content: SITE_TITLE },
  { property: "og:description", content: SITE_DESCRIPTION },
  { property: "og:image", content: OG_IMAGE },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: OG_IMAGE_ALT },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: SITE_TITLE },
  { name: "twitter:description", content: SITE_DESCRIPTION },
  { name: "twitter:image", content: OG_IMAGE },
  { name: "twitter:image:alt", content: OG_IMAGE_ALT },
];

export const landingStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/fidel-icon-512.png`,
        width: 512,
        height: 512,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: "Fidel App",
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

/** Head for the landing page: indexable, canonical, with structured data. */
export function landingHead() {
  return {
    meta: [
      { title: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:url", content: `${SITE_URL}/` },
      { "script:ld+json": landingStructuredData },
    ],
    links: [
      { rel: "canonical", href: `${SITE_URL}/` },
      // Body and heading fonts used above the fold; preloading keeps the hero from reflowing.
      { rel: "preload", href: "/landing/merriweather-0.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" as const },
      { rel: "preload", href: "/landing/merriweather-2.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" as const },
    ],
  };
}

// Clerk keeps a readable `__client_uat` cookie on the app's domain. A non-zero value
// means this browser had a signed-in session the last time Clerk checked. The landing
// page is rendered on the server for everyone (so search engines see it); this script
// hides it before first paint for returning learners while Clerk confirms the session.
export const sessionHintScript = `(()=>{try{if(/(?:^|;\\s*)__client_uat(?:_[^=]*)?=[1-9]/.test(document.cookie))document.documentElement.dataset.fidelSession="1"}catch(e){}})()`;
