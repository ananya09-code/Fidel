import type { ReactNode } from "react";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import "./noel-aside.css";
import { t } from "@/i18n/translate";

/** A quiet guide note; language characters remain the speakers in lessons and Quest. */
export function NoelAside({ children, step = 0, className = "" }: { children: ReactNode; step?: number; className?: string }) {
  return <div className={`noel-aside ${className}`}>
    <span className="noel-aside-portrait" aria-hidden="true"><NoelGuide step={step} /></span>
    <div className="noel-aside-copy"><strong>{t("Noel")}</strong><p>{children}</p></div>
  </div>;
}
