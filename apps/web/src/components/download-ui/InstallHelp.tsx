import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { androidRelease } from "@/lib/android-release";
import { openInChromeUrl, useInAppBrowser } from "@/lib/platform";
import { SITE_URL } from "@/lib/seo";
import { msg, t } from "@/i18n/translate";
import { Rich } from "@/i18n/parts";

const downloadPageUrl = `${SITE_URL}/download`;

/** Shown inside apps such as TikTok, whose built-in browsers often ignore the download. */
export function InAppBrowserHelp({ onDownloadHere }: { onDownloadHere: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(downloadPageUrl); setCopied(true); }
    catch { /* The address is written out below the button. */ }
  }
  return <div className="dl-inapp">
    <p><strong>{t("You’re inside another app.")}</strong> {t("Apps like TikTok, Instagram and LinkedIn can block the download. Open this page in Chrome first.")}</p>
    <p><Rich text={msg("If the button does nothing, tap {menu} at the top and choose {open}, or copy this link and paste it into Chrome:")} values={{ menu: <strong>⋮</strong>, open: <strong>{t("Open in browser")}</strong> }} /></p>
    <div className="dl-inapp-link"><code>{downloadPageUrl.replace("https://", "")}</code><button type="button" onClick={() => void copy()}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}<span aria-live="polite">{copied ? t("Copied") : t("Copy link")}</span></button></div>
    <a href={androidRelease.apkUrl} download onClick={onDownloadHere}>{t("Try downloading here anyway")}</a>
  </div>;
}

/** Opens after the download starts: the file still has to be opened and installed by hand. */
export function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inApp = useInAppBrowser();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return <dialog ref={dialog} className="dl-guide" aria-labelledby="dl-guide-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dl-guide-body">
      <button type="button" className="dl-guide-close" onClick={onClose} aria-label={t("Close")}><X size={20} aria-hidden="true" /></button>
      <h2 id="dl-guide-title">{t("Fidel isn’t installed yet")}</h2>
      <p>{t("Your phone is downloading the file. When it finishes, you install it yourself:")}</p>
      <ol>
        <li><Rich text={msg("If Chrome asks, choose {anyway}. Then wait for the {size} file to finish.")} values={{ anyway: <strong>{t("Download anyway")}</strong>, size: androidRelease.apkSize }} /></li>
        <li><Rich text={msg("Tap {open} when Chrome shows it. If you missed it, tap {menu} in Chrome, then {downloads}, and tap the Fidel file.")} values={{ open: <strong>{t("Open")}</strong>, menu: <strong>⋮</strong>, downloads: <strong>{t("Downloads")}</strong> }} /></li>
        <li><Rich text={msg("If Android asks, tap {settings}, turn on {allow}, and go back.")} values={{ settings: <strong>{t("Settings")}</strong>, allow: <strong>{t("Allow from this source")}</strong> }} /></li>
        <li><Rich text={msg("Tap {install}. If Play Protect warns you, tap {details}, then {anyway}.")} values={{ install: <strong>{t("Install")}</strong>, details: <strong>{t("More details")}</strong>, anyway: <strong>{t("Install anyway")}</strong> }} /></li>
      </ol>
      <p className="dl-guide-retry"><Rich text={msg("Nothing downloading? {again}")} values={{ again: inApp
        ? <a href={openInChromeUrl(downloadPageUrl)}>{t("Open in Chrome")}</a>
        : <a href={androidRelease.apkUrl} download>{t("Start the download again")}</a> }} /></p>
      <button type="button" className="editorial-primary dl-guide-done" onClick={onClose}>{t("Got it")}</button>
    </div>
  </dialog>;
}
