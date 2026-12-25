import { useSyncExternalStore } from "react";
import { AlertTriangle, ArrowRight, LoaderCircle } from "lucide-react";
import { NoelAside } from "@/components/onboarding/NoelAside";
import { noelStuckLine } from "@/lib/noel";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/api";
import "./app-ui.css";
import { t } from "@/i18n/translate";

type PageStateProps = {
  kind: "loading" | "error" | "empty";
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => { window.removeEventListener("online", onChange); window.removeEventListener("offline", onChange); };
}
function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

export function PageState({ kind, title, description, actionLabel, onAction, compact = false }: PageStateProps) {
  const online = useOnline();
  const sessionExpired = (description === SESSION_EXPIRED_MESSAGE || description === t(SESSION_EXPIRED_MESSAGE));
  return <section className={"app-page-state" + (compact ? " is-compact" : "") + " is-" + kind} role={kind === "error" ? "alert" : "status"} aria-live={kind === "error" ? "assertive" : "polite"}>
    {kind === "loading" ? <><LoaderCircle className="app-spinner" size={28} aria-hidden="true" /><span className="sr-only">{title}</span></> : <>
      {kind === "error" && <AlertTriangle size={20} aria-hidden="true" />}
      <div><h2>{title}</h2>{description && <p>{description}</p>}
        {kind === "error" && !compact && !sessionExpired && <NoelAside step={1} className="app-page-state-noel">{noelStuckLine(online)}</NoelAside>}
        {kind === "error" && sessionExpired
          ? <a className="app-secondary" href="/sign-in">{t("Sign in again")}<ArrowRight size={16} aria-hidden="true" /></a>
          : actionLabel && onAction && <button type="button" className="app-secondary" onClick={onAction}>{actionLabel}<ArrowRight size={16} aria-hidden="true" /></button>}
      </div>
    </>}
  </section>;
}
