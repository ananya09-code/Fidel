import { LoaderCircle } from "lucide-react";
import { usePushDevice } from "@/hooks/use-push-device";
import { t } from "@/i18n/translate";

export function PushDeviceControls({
  variant = "settings",
}: {
  variant?: "settings" | "onboarding";
}) {
  const { enabled, available, configured, checked, busy, error, toggle } =
    usePushDevice();

  if (variant === "onboarding")
    return (
      <div className="onboarding-reminders">
        <h2>{t("Keep your words close.")}</h2>
        <p>
          {t("Get a nudge for your daily word goal, due quizzes and your learning streak. You can choose which reminders to receive in Settings.")}
        </p>
        {checked &&
          (enabled ? (
            <p className="onboarding-reminders-on" role="status">
              {t("Reminders are on for this device.")}
            </p>
          ) : !available ? (
            <p className="onboarding-reminders-note">
              {t("Push needs a supported browser. On iPhone, add Fidel to your Home Screen first.")}
            </p>
          ) : !configured ? (
            <p className="onboarding-reminders-note">
              {t("Reminders are unavailable right now. You can try again in Settings.")}
            </p>
          ) : null)}
        {!enabled && (
          <button
            type="button"
            className="app-secondary"
            disabled={!checked || !available || !configured || busy}
            onClick={() => void toggle()}
          >
            {busy ? (
              <>
                <LoaderCircle
                  size={16}
                  className="app-spinner"
                  aria-hidden="true"
                />
                {t("Enabling…")}
              </>
            ) : (
              t("Enable reminders")
            )}
          </button>
        )}
        {error && (
          <p className="app-error" role="alert">
            {error}
          </p>
        )}
        <p className="onboarding-reminders-note">
          {t("You can start learning without enabling reminders.")}
        </p>
      </div>
    );

  return (
    <section className="settings-section">
      <div className="settings-section-title">
        <h2>{t("Notifications")}</h2>
      </div>
      <div className="settings-panel">
        <div className="settings-row">
          <span>
            {t("This device")}
            <span>
              {!available
                ? t("Push needs a supported browser. On iPhone, open Fidel from your Home Screen.")
                : !configured
                  ? t("Notifications are not configured on the server yet.")
                  : enabled
                    ? t("Fidel can remind you on this device.")
                    : t("Choose which reminders you want above, then enable them here.")}
            </span>
          </span>
          <button
            type="button"
            className="app-secondary"
            disabled={!available || !configured || busy}
            onClick={() => void toggle()}
          >
            {busy ? t("Updating…") : enabled ? t("Turn off") : t("Enable notifications")}
          </button>
        </div>
        {error && (
          <p className="app-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
