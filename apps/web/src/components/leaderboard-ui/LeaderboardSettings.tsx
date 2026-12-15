import { LoaderCircle } from "lucide-react";

import { useLeaderboardProfile } from "@/hooks/use-leaderboard";
import { LeaderboardNameForm } from "./LeaderboardNameForm";
import "./leaderboard.css";

/** Settings section: the leaderboard name and the Hide me switch. Saved on its own. */
export function LeaderboardSettings() {
  const profile = useLeaderboardProfile();
  return <section className="settings-section" aria-labelledby="settings-leaderboard-title">
    <div className="settings-section-title"><h2 id="settings-leaderboard-title">Leaderboard</h2><p>The name others see, or hide yourself.</p></div>
    <div className="settings-panel leaderboard-settings-panel">
      {profile.isPending ? <p className="leaderboard-name-help"><LoaderCircle size={16} className="app-spinner" aria-hidden="true" /> Loading</p>
        : profile.isError || !profile.data ? <p className="app-error" role="alert">{profile.error?.message ?? "Couldn't load your leaderboard settings."}</p>
        : <LeaderboardNameForm key={`${profile.data.public_name}-${profile.data.visibility}`} profile={profile.data} submitLabel="Save leaderboard choice" idPrefix="settings-leaderboard" />}
    </div>
  </section>;
}
