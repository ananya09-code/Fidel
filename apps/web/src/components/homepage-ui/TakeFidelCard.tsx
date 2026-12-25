import { useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { trackEvent } from "@/lib/analytics";
import { usePlatform } from "@/lib/platform";
import { t } from "@/i18n/translate";

const dismissedKey = "fidel.app-invite.dismissed";
const noSubscription = () => () => {};
function readDismissed() {
  try { return localStorage.getItem(dismissedKey) === "1"; } catch { return true; }
}

/** A one-time invitation for learners using the website on an Android phone. */
export function TakeFidelCard() {
  const platform = usePlatform();
  const storedDismissal = useSyncExternalStore(noSubscription, readDismissed, () => true);
  const [closed, setClosed] = useState(false);
  if (platform !== "android" || storedDismissal || closed) return null;

  function dismiss() {
    try { localStorage.setItem(dismissedKey, "1"); } catch { /* still hide for this visit */ }
    setClosed(true);
  }

  return <section className="home-app-invite" aria-labelledby="home-app-invite-title">
    <div className="home-app-invite-noel" aria-hidden="true"><NoelGuide step={2} /></div>
    <div>
      <h2 id="home-app-invite-title">{t("Take Fidel with you")}</h2>
      <p>{t("The Android app keeps this same progress, with daily reminders on your phone.")}</p>
    </div>
    <Link to="/download" className="home-quest-link" onClick={() => { trackEvent("app_link_clicked", { placement: "dashboard", platform: "android" }); dismiss(); }}>{t("Get the app")} <ArrowRight size={16} aria-hidden="true" /></Link>
    <button type="button" className="home-app-invite-close" onClick={dismiss} aria-label={t("Hide this invitation")}><X size={18} aria-hidden="true" /></button>
  </section>;
}
