import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, EllipsisVertical, Globe } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { openInChromeUrl } from "@/lib/platform";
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

function CopyLink({ className }: { className: string }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const field = useRef<HTMLInputElement>(null);
  async function copyLink() {
    if (!field.current) return;
    const copied = await copyFrom(field.current);
    setCopy(copied ? "copied" : "failed");
    trackEvent("apk_link_copy_clicked", { copied });
  }
  return <>
    <button type="button" className={className} onClick={() => void copyLink()}>{copy === "copied" ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}<span aria-live="polite">{copy === "copied" ? t("Copied. Paste it in Chrome") : t("Copy link for Chrome")}</span></button>
    <input ref={field} readOnly value={downloadPageUrl} aria-label={t("Download page")} className={copy === "idle" ? "sr-only" : undefined} tabIndex={copy === "idle" ? -1 : undefined} />
    {copy === "failed" && <p role="status">{t("Press and hold the link to copy it, then paste it in Chrome.")}</p>}
  </>;
}

/**
 * Fills the top of the page inside LinkedIn, TikTok and Snapchat, where neither the download nor a link to Chrome works.
 * The app's own menu is the way out, so the arrow points at it. Its label stays in English because the apps show it that way.
 */
export function OpenInBrowserHint() {
  return <section className="dl-escape" aria-labelledby="dl-escape-title">
    <svg className="dl-escape-arrow" viewBox="0 0 80 96" aria-hidden="true"><path d="M12 90C14 52 32 30 64 12M40 8l26 3-6 26" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    <h2 id="dl-escape-title">{t("Open in Chrome to download")}</h2>
    <ol>
      <li><Rich text={msg("Tap {menu} up here")} values={{ menu: <span className="dl-escape-dots"><EllipsisVertical size={24} aria-hidden="true" /><span className="sr-only">{t("the three dots menu")}</span></span> }} /></li>
      <li><Rich text={msg("Tap {open}")} values={{ open: <span className="dl-escape-row" lang="en"><Globe size={20} aria-hidden="true" />Open in browser</span> }} /></li>
    </ol>
    <CopyLink className="dl-escape-copy" />
  </section>;
}

/** Shown under the download button inside other apps, such as Instagram, whose built-in browsers may ignore the download. */
export function InAppBrowserHelp() {
  const [chromeFailed, setChromeFailed] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function openChrome() {
    trackEvent("apk_open_in_chrome_clicked", { placement: "hero" });
    // Still looking at this page a moment later means the app ignored the link, so offer the copy button.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (document.visibilityState === "visible") setChromeFailed(true); }, 1500);
  }

  return <div className="dl-inapp">
    <p><strong>{t("If the download doesn’t start:")}</strong></p>
    {chromeFailed ? <>
      <CopyLink className="editorial-secondary dl-primary" />
      <p><Rich text={msg("Or tap {menu} at the top and open this page in your browser.")} values={{ menu: <strong>⋮</strong> }} /></p>
    </> : <a className="editorial-secondary dl-primary" href={openInChromeUrl(downloadPageUrl)} onClick={openChrome}><ArrowUpRight size={22} aria-hidden="true" /><span>{t("Open in Chrome")}</span></a>}
  </div>;
}
