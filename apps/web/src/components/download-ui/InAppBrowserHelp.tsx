import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { openInChromeUrl, useBlocksOpeningChrome } from "@/lib/platform";
import { SITE_URL } from "@/lib/seo";
import { msg, t } from "@/i18n/translate";
import { Rich } from "@/i18n/parts";

const downloadPageUrl = `${SITE_URL}/download`;

/** Copies the address from a visible field, which also works in built-in browsers that refuse the clipboard API. */
async function copyFrom(field: HTMLInputElement) {
  field.focus({ preventScroll: true });
  field.setSelectionRange(0, field.value.length);
  try { if (document.execCommand("copy")) return true; } catch { /* Try the newer way. */ }
  try { await navigator.clipboard.writeText(field.value); return true; } catch { return false; }
}

/** Shown under the download button inside apps such as LinkedIn, whose built-in browsers may ignore the download. */
export function InAppBrowserHelp() {
  const blocked = useBlocksOpeningChrome();
  const [chromeFailed, setChromeFailed] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function openChrome() {
    trackEvent("apk_open_in_chrome_clicked", { placement: "hero" });
    // Still looking at this page a moment later means the app ignored the link, so offer the copy button.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (document.visibilityState === "visible") setChromeFailed(true); }, 1500);
  }
  async function copyLink() {
    if (!field.current) return;
    const copied = await copyFrom(field.current);
    setCopy(copied ? "copied" : "failed");
    trackEvent("apk_link_copy_clicked", { copied });
  }

  return <div className="dl-inapp">
    <p><strong>{t("If the download doesn’t start:")}</strong></p>
    {blocked || chromeFailed ? <>
      <button type="button" className="editorial-secondary dl-primary" onClick={() => void copyLink()}>{copy === "copied" ? <Check size={22} aria-hidden="true" /> : <Copy size={22} aria-hidden="true" />}<span aria-live="polite">{copy === "copied" ? t("Copied. Paste it in Chrome") : t("Copy link for Chrome")}</span></button>
      <input ref={field} readOnly value={downloadPageUrl} aria-label={t("Download page")} />
      {copy === "failed" && <p role="status">{t("Press and hold the link to copy it, then paste it in Chrome.")}</p>}
      <p><Rich text={msg("Or tap {menu} at the top and open this page in your browser.")} values={{ menu: <strong>⋮</strong> }} /></p>
    </> : <a className="editorial-secondary dl-primary" href={openInChromeUrl(downloadPageUrl)} onClick={openChrome}><ArrowUpRight size={22} aria-hidden="true" /><span>{t("Open in Chrome")}</span></a>}
  </div>;
}
