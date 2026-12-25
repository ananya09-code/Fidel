import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";

import { useSaveLeaderboardProfile } from "@/hooks/use-leaderboard";
import type { LeaderboardProfile, LeaderboardVisibility } from "@/lib/api/leaderboard";
import { Diamond } from "./LeaderboardDiamond";
import { errorText, t } from "@/i18n/translate";

type Props = {
  profile: LeaderboardProfile;
  submitLabel: string;
  onSaved?: (profile: LeaderboardProfile) => void;
  idPrefix: string;
  showPreview?: boolean;
};

/** Choose the name others see, or hide from the leaderboard. Used by the first-visit prompt and Settings. */
export function LeaderboardNameForm({ profile, submitLabel, onSaved, idPrefix, showPreview = true }: Props) {
  const [name, setName] = useState(profile.public_name);
  const [visibility, setVisibility] = useState<LeaderboardVisibility>(profile.visibility);
  const [saved, setSaved] = useState(false);
  const save = useSaveLeaderboardProfile();
  const trimmed = name.trim();
  const valid = trimmed.length >= 3 && trimmed.length <= 24;

  return <form
    className="leaderboard-name-form"
    onSubmit={(event) => {
      event.preventDefault();
      if (!valid || save.isPending) return;
      setSaved(false);
      save.mutate({ visibility, public_name: trimmed }, { onSuccess: (result) => { setSaved(true); onSaved?.(result); } });
    }}
  >
    <label htmlFor={`${idPrefix}-name`}>{t("Name on the leaderboard")}</label>
    <input
      id={`${idPrefix}-name`}
      value={name}
      maxLength={24}
      autoComplete="nickname"
      aria-describedby={`${idPrefix}-name-help`}
      onChange={(event) => { setName(event.target.value); setSaved(false); }}
    />
    <p id={`${idPrefix}-name-help`} className="leaderboard-name-help">
      {t("3 to 24 characters. Your full name and email are never shown. Suggested: {defaultName}", { defaultName: profile.default_name })}
    </p>
    {showPreview && <div className="lb-preview" aria-live="polite">
      <span className="lb-preview-label">{t("How you’ll appear")}</span>
      {visibility === "everyone"
        ? <span className="lb-preview-row"><Diamond name={trimmed || profile.default_name} size="sm" /><span>{trimmed || profile.default_name}</span></span>
        : <span className="lb-preview-row is-hidden">{t("Hidden from the leaderboard")}</span>}
    </div>}
    <label className="leaderboard-visibility">
      <span>{t("Show me on the leaderboard")}<span>{t("Turn off to hide. You keep every word you learn.")}</span></span>
      <input
        className="app-switch"
        type="checkbox"
        role="switch"
        checked={visibility === "everyone"}
        onChange={(event) => { setVisibility(event.target.checked ? "everyone" : "hidden"); setSaved(false); }}
      />
    </label>
    <div className="leaderboard-name-actions">
      <button className="app-primary" type="submit" disabled={!valid || save.isPending}>
        {save.isPending ? <LoaderCircle size={17} className="app-spinner" aria-hidden="true" /> : saved ? <Check size={17} aria-hidden="true" /> : null}
        {saved ? t("Saved") : submitLabel}
      </button>
      <p role="status" className="leaderboard-name-status">{saved ? t("Your leaderboard choice is saved.") : ""}</p>
    </div>
    {save.error && <p className="app-error" role="alert">{errorText(save.error, "Couldn’t save that change. Please try again.")}</p>}
  </form>;
}
