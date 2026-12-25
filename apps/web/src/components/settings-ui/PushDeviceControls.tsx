import { LoaderCircle } from "lucide-react";
import { usePushDevice } from "@/hooks/use-push-device";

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
        <h2>Keep your words close.</h2>
        <p>
          Get a nudge for your daily word goal, due quizzes and your learning
          streak. You can choose which reminders to receive in Settings.
        </p>
        {checked &&
          (enabled ? (
            <p className="onboarding-reminders-on" role="status">
              Reminders are on for this device.
            </p>
          ) : !available ? (
            <p className="onboarding-reminders-note">
              Push needs a supported browser. On iPhone, add Fidel to your Home
              Screen first.
            </p>
          ) : !configured ? (
            <p className="onboarding-reminders-note">
              Reminders are unavailable right now. You can try again in
              Settings.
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
                Enabling…
              </>
            ) : (
              "Enable reminders"
            )}
          </button>
        )}
        {error && (
          <p className="app-error" role="alert">
            {error}
          </p>
        )}
        <p className="onboarding-reminders-note">
          You can start learning without enabling reminders.
        </p>
      </div>
    );

  return (
    <section className="settings-section">
      <div className="settings-section-title">
        <h2>Notifications</h2>
        <p>A nudge when it helps.</p>
      </div>
      <div className="settings-panel">
        <div className="settings-row">
          <span>
            This device
            <span>
              {!available
                ? "Push needs a supported browser. On iPhone, open Fidel from your Home Screen."
                : !configured
                  ? "Notifications are not configured on the server yet."
                  : enabled
                    ? "Fidel can remind you on this device."
                    : "Choose which reminders you want above, then enable them here."}
            </span>
          </span>
          <button
            type="button"
            className="app-secondary"
            disabled={!available || !configured || busy}
            onClick={() => void toggle()}
          >
            {busy ? "Updating…" : enabled ? "Turn off" : "Enable notifications"}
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
