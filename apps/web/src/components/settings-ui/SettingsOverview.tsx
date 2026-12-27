import { useState } from "react";
import { useAuth, useClerk, useUser } from "@clerk/tanstack-react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, LogOut } from "lucide-react";
import { PageState } from "@/components/common-ui/PageState";
import { FidelTeacherMark } from "@/components/common-ui/FidelTeacherMark";
import {
  InstallFidel,
  useFidelInstalled,
} from "@/components/install/InstallFidel";
import { AppearancePicker } from "@/components/theme/AppearancePicker";
import { useThemePreview } from "@/components/theme/ThemeProvider";
import { deleteProfile } from "@/lib/api/profile";
import { isCurrent, usePreferences, useUpdatePreferences } from "@/hooks/use-preferences";
import type { UserPreferences } from "@/lib/api/preferences";
import { playFeedbackSound, prepareFeedbackSound } from "@/lib/feedback-sounds";
import { LeaderboardSettings } from "@/components/leaderboard-ui/LeaderboardSettings";
import { PushDeviceControls } from "@/components/settings-ui/PushDeviceControls";
import { disablePushOnThisDevice } from "@/lib/push-device";
import "@/components/common-ui/app-ui.css";
import { appLanguageNames, appLanguages, currentLanguage, errorText, shownLanguage, supportedLanguage, t } from "@/i18n/translate";
import { chooseAppLanguage } from "@/i18n/app-language";

export type Settings = Pick<
  UserPreferences,
  | "learning_language"
  | "interface_language"
  | "daily_goal_words"
  | "reminders_enabled"
  | "quiz_notifications_enabled"
  | "streak_notifications_enabled"
  | "reminder_time"
  | "sound_enabled"
  | "sound_volume"
  | "haptics_enabled"
  | "appearance"
>;
type SettingsFormProps = {
  settings: Settings;
  onChange: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onAppearance: (value: Settings["appearance"]) => void;
  onSave: () => void;
  onSignOut: () => void;
  onDelete: () => void;
  isSaving?: boolean;
  saved?: boolean;
  deleting?: boolean;
  error?: string | null;
  accountError?: string | null;
};

export function SettingsForm({
  settings,
  onChange,
  onAppearance,
  onSave,
  onSignOut,
  onDelete,
  isSaving,
  saved,
  deleting,
  error,
  accountError,
}: SettingsFormProps) {
  const installed = useFidelInstalled();
  return (
    <div className="fidel-settings">
      <header className="app-page-title">
        <div>
          <h1>{t("Settings")}</h1>
        </div>
        <FidelTeacherMark className="app-title-teacher" />
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isSaving) onSave();
        }}
      >
        <fieldset className="settings-fields" disabled={isSaving}>
          <section className="settings-section">
            <div className="settings-section-title">
              <h2>{t("Languages")}</h2>
            </div>
            <div className="settings-panel">
              <label className="settings-row">
                <span>
                  {t("Learning language")}
                </span>
                <select
                  value={settings.learning_language}
                  onChange={(event) =>
                    onChange(
                      "learning_language",
                      event.target.value as Settings["learning_language"],
                    )
                  }
                >
                  <option value="om">{t("Afaan Oromoo")}</option>
                  <option value="am">{t("Amharic")}</option>
                  <option value="ti">{t("Tigrinya")}</option>
                </select>
              </label>
              <label className="settings-row">
                <span>
                  {t("Website language")}
                </span>
                <select
                  value={supportedLanguage(settings.interface_language) ?? "en"}
                  onChange={(event) =>
                    onChange(
                      "interface_language",
                      event.target.value as Settings["interface_language"],
                    )
                  }
                >
                  {appLanguages.map((code) => <option key={code} value={code} lang={code}>{appLanguageNames[code]}</option>)}
                </select>
              </label>
            </div>
          </section>
          <section className="settings-section">
            <div className="settings-section-title">
              <h2>{t("Daily goal")}</h2>
            </div>
            <div className="settings-panel">
              <fieldset className="settings-goals">
                <legend>{t("Words to learn each day")}</legend>
                <div>
                  {([5, 10, 15, 20] as const).map((count) => (
                    <button
                      type="button"
                      key={count}
                      aria-pressed={settings.daily_goal_words === count}
                      onClick={() => onChange("daily_goal_words", count)}
                    >
                      <span>{count}</span> {t("words")}
                      {settings.daily_goal_words === count && (
                        <Check size={15} aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </section>
          <section className="settings-section">
            <div className="settings-section-title">
              <h2>{t("Make it comfortable")}</h2>
            </div>
            <div className="settings-panel">
              <label className="settings-row">
                <span>
                  {t("Daily word goal")}
                  <span>{t("Remind me when I have words left to learn")}</span>
                </span>
                <input
                  className="app-switch"
                  type="checkbox"
                  role="switch"
                  checked={settings.reminders_enabled}
                  onChange={(event) =>
                    onChange("reminders_enabled", event.target.checked)
                  }
                />
              </label>
              <label className="settings-row">
                <span>
                  {t("Word quiz")}<span>{t("Tell me when a spaced quiz is due")}</span>
                </span>
                <input
                  className="app-switch"
                  type="checkbox"
                  role="switch"
                  checked={settings.quiz_notifications_enabled}
                  onChange={(event) =>
                    onChange("quiz_notifications_enabled", event.target.checked)
                  }
                />
              </label>
              <label className="settings-row">
                <span>
                  {t("Learning streak")}
                  <span>{t("Remind me if I studied yesterday but not today")}</span>
                </span>
                <input
                  className="app-switch"
                  type="checkbox"
                  role="switch"
                  checked={settings.streak_notifications_enabled}
                  onChange={(event) =>
                    onChange(
                      "streak_notifications_enabled",
                      event.target.checked,
                    )
                  }
                />
              </label>
              {(settings.reminders_enabled ||
                settings.quiz_notifications_enabled ||
                settings.streak_notifications_enabled) && (
                <label className="settings-row">
                  <span>
                    {t("Reminder time")}
                  </span>
                  <input
                    type="time"
                    value={settings.reminder_time}
                    onChange={(event) =>
                      onChange("reminder_time", event.target.value)
                    }
                  />
                </label>
              )}
              <label className="settings-row">
                <span>
                  {t("Practice sounds")}
                  <span>
                    {t("Answer and completion cues. Word audio plays separately.")}
                  </span>
                </span>
                <input
                  className="app-switch"
                  type="checkbox"
                  role="switch"
                  checked={settings.sound_enabled}
                  onChange={(event) =>
                    onChange("sound_enabled", event.target.checked)
                  }
                />
              </label>
              <div className="settings-volume">
                <div className="settings-volume-heading">
                  <label htmlFor="practice-sound-volume">
                    {t("Feedback volume")}
                  </label>
                  <output htmlFor="practice-sound-volume">
                    {settings.sound_volume}%
                  </output>
                </div>
                <div className="settings-volume-controls">
                  <input
                    id="practice-sound-volume"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={settings.sound_volume}
                    disabled={!settings.sound_enabled}
                    onChange={(event) =>
                      onChange("sound_volume", Number(event.target.value))
                    }
                  />
                  <button
                    type="button"
                    className="app-secondary"
                    disabled={
                      !settings.sound_enabled || settings.sound_volume === 0
                    }
                    onClick={() => {
                      void prepareFeedbackSound(
                        true,
                        settings.sound_volume,
                      ).then(() =>
                        playFeedbackSound(
                          "correct",
                          true,
                          settings.sound_volume,
                        ),
                      );
                    }}
                  >
                    {t("Hear sample")}
                  </button>
                </div>
              </div>
              <label className="settings-row">
                <span>
                  {t("Touch feedback")}
                  <span>
                    {t("Gentle taps on supported phones. Device settings still apply.")}
                  </span>
                </span>
                <input
                  className="app-switch"
                  type="checkbox"
                  role="switch"
                  checked={settings.haptics_enabled}
                  onChange={(event) =>
                    onChange("haptics_enabled", event.target.checked)
                  }
                />
              </label>
              <div className="settings-appearance">
                <h3>{t("Appearance")}</h3>
                <AppearancePicker
                  value={settings.appearance}
                  onChange={onAppearance}
                />
              </div>
            </div>
          </section>
        </fieldset>
        <div className="settings-save">
          <p role="status">{saved ? t("Your preferences are saved.") : ""}</p>
          <button className="app-primary" type="submit" disabled={isSaving}>
            {isSaving ? (
              <LoaderCircle
                size={17}
                className="app-spinner"
                aria-hidden="true"
              />
            ) : saved ? (
              <Check size={17} aria-hidden="true" />
            ) : null}
            {saved ? t("Saved") : t("Save changes")}
            {isSaving && <span className="sr-only">{t("Saving preferences")}</span>}
          </button>
        </div>
        {error && (
          <p className="app-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <PushDeviceControls />
      <LeaderboardSettings />
      {!installed && (
        <section className="settings-section settings-install-section">
          <div className="settings-section-title">
            <h2>{t("Install Fidel")}</h2>
          </div>
          <div className="settings-panel">
            <div className="settings-row">
              <span>
                {t("Fidel on this device")}
                <span>
                  {t("Open it from your home screen. Lessons still need internet.")}
                </span>
              </span>
              <InstallFidel />
            </div>
          </div>
        </section>
      )}
      <section className="settings-section settings-account">
        <div className="settings-section-title">
          <h2>{t("Account")}</h2>
        </div>
        <div className="settings-panel">
          <div className="settings-row">
            <span>
              {t("Sign out")}
            </span>
            <button
              type="button"
              className="app-secondary"
              onClick={onSignOut}
              disabled={deleting || isSaving}
            >
              <LogOut size={16} aria-hidden="true" />
              {t("Sign out")}
            </button>
          </div>
          <details className="settings-delete">
            <summary>{t("Delete account")}</summary>
            <p>
              {t("Permanently delete your Clerk account and Fidel profile. This cannot be undone.")}
            </p>
            <button
              type="button"
              className="app-danger"
              onClick={onDelete}
              disabled={deleting || isSaving}
            >
              {deleting && (
                <LoaderCircle
                  size={16}
                  className="app-spinner"
                  aria-hidden="true"
                />
              )}
              {t("Delete account")}
            </button>
          </details>
          {accountError && (
            <p className="app-error" role="alert">
              {accountError}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export default function SettingsOverview() {
  const preview = useThemePreview();
  const { getToken, userId } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{
    userId: string;
    settings: Settings;
  } | null>(null);
  const [saved, setSaved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const settings =
    draft && draft.userId === userId
      ? draft.settings
      : preferences.data && {
          ...preferences.data,
          interface_language: shownLanguage(preferences.data.interface_language),
        };

  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    if (!userId || !settings) return;
    setDraft({ userId, settings: { ...settings, [key]: value } });
    setSaved(false);
  }
  async function save() {
    if (!settings) return;
    setSaved(false);
    try {
      const {
        learning_language,
        interface_language,
        daily_goal_words,
        reminders_enabled,
        quiz_notifications_enabled,
        streak_notifications_enabled,
        reminder_time,
        sound_enabled,
        sound_volume,
        haptics_enabled,
        appearance,
      } = settings;
      await update.mutateAsync({
        learning_language,
        interface_language,
        daily_goal_words,
        reminders_enabled,
        quiz_notifications_enabled,
        streak_notifications_enabled,
        reminder_time,
        sound_enabled,
        sound_volume,
        haptics_enabled,
        appearance,
      });
      setSaved(true);
      const language = supportedLanguage(interface_language);
      if (language && language !== currentLanguage()) {
        // Changing language reloads the page, and some browsers report a refresh the reload cuts off as an error.
        await queryClient.cancelQueries();
        chooseAppLanguage(language);
      }
    } catch {
      /* Render the mutation error beside the save action. */
    }
  }
  async function removeAccount() {
    if (
      !user ||
      deleting ||
      !window.confirm(
        t("Delete your Fidel account and local profile? This cannot be undone."),
      )
    )
      return;
    setDeleting(true);
    setAccountError(null);
    try {
      await disablePushOnThisDevice(getToken).catch(() => undefined);
      await deleteProfile(getToken);
      await user.delete();
      await signOut({ redirectUrl: "/" });
    } catch (error) {
      setAccountError(
        errorText(error, "Unable to delete your account. Please try again."),
      );
    } finally {
      setDeleting(false);
    }
  }
  // The form saves every field, so it must start from the account's settings, not a saved copy.
  if (!preferences.isError && !isCurrent(preferences))
    return (
      <div className="fidel-settings">
        <header className="app-page-title">
          <h1>{t("Settings")}</h1>
        </header>
        <PageState kind="loading" title={t("Loading your settings")} />
      </div>
    );
  if (preferences.isError || !settings)
    return (
      <div className="fidel-settings">
        <header className="app-page-title">
          <h1>{t("Settings")}</h1>
        </header>
        <PageState
          kind="error"
          title={t("Couldn't load your settings")}
          description={errorText(preferences.error, "Please try again.")}
          actionLabel={t("Try again")}
          onAction={() => void preferences.refetch()}
        />
      </div>
    );
  return (
    <SettingsForm
      settings={settings}
      onChange={change}
      onAppearance={(value) => {
        change("appearance", value);
        preview(value);
      }}
      onSave={() => void save()}
      onSignOut={() => {
        void disablePushOnThisDevice(getToken)
          .catch(() => undefined)
          .then(() => signOut({ redirectUrl: "/" }));
      }}
      onDelete={() => void removeAccount()}
      isSaving={update.isPending}
      saved={saved}
      deleting={deleting}
      error={update.error ? errorText(update.error, "Couldn’t save your settings.") : null}
      accountError={accountError}
    />
  );
}
