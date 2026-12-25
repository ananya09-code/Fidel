import { createFileRoute } from "@tanstack/react-router";
import { DownloadPage } from "@/components/download-ui/DownloadPage";
import { SITE_URL } from "@/lib/seo";
import { t } from "@/i18n/translate";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: [
      { title: t("Get Fidel for Android") },
      { name: "description", content: t("Download the free Fidel app for Android and learn Amharic, Afaan Oromoo and Tigrinya on your phone, word by word.") },
      // Kept out of search results until the public launch.
      { name: "robots", content: "noindex, follow" },
      { property: "og:url", content: `${SITE_URL}/download` },
    ],
    links: [
      { rel: "preload", href: "/download/screen-learn.webp", as: "image", type: "image/webp" },
    ],
  }),
  component: DownloadPage,
});
