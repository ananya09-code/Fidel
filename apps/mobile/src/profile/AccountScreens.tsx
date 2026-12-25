import { useRef, type ReactNode } from "react";
import { useUser } from "@clerk/expo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDashboard, getStudyActivity } from "@/lib/api/dashboard";
import { updatePreferences, type UserPreferences } from "@/lib/api/preferences";
import { TOUR_VERSION } from "@/lib/first-run";
import { deleteProfile, getProfile } from "@/lib/api/profile";
import type { ApiToken } from "../api";
import { settingsDraft } from "./account-settings-state";
import type { Course } from "../home/LearnerScreens";
import { AccountHeading, PracticePattern, ProfileScreen } from "./ProfileScreen";
import { SettingsScreen } from "./SettingsScreen";
import { AlarmSettings } from "../alarms/AlarmSettings";
import { alarmSupported } from "../alarms/alarms";
import { PhoneReminderAccess } from "../notifications/PhoneReminderAccess";
import { remindersSupported } from "../notifications/reminders";
import { OnboardingScreen } from "../startup/OnboardingScreen";
import { Button, Loading, Problem } from "../ui";
import { appLanguageChoice } from "../i18n/app-language";
import { currentLanguage, dateLocale, t } from "../i18n/translate";

export function Profile({ token, language, openSettings, goLearn, more }: Course & { openSettings: () => void; goLearn: () => void; more?: ReactNode }) {
  const { user } = useUser();
  const dashboard = useQuery({ queryKey: ["dashboard", language], queryFn: ({ signal }) => getDashboard(token, language, signal) });
  const activity = useQuery({ queryKey: ["activity", language], queryFn: ({ signal }) => getStudyActivity(token, language, signal) });
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => getProfile(token) });
  const heading = <AccountHeading title={t("Your profile")} detail={t("Look how far your words have taken you.")} />;
  if (dashboard.isPending || profile.isPending) return <>{heading}<Loading label={t("Loading your profile")} /></>;
  if (dashboard.isError || profile.isError) return <>{heading}<Problem error={dashboard.error ?? profile.error}
    retry={() => void Promise.all([dashboard.refetch(), profile.refetch()])} /></>;

  const local = profile.data;
  const name = user?.fullName || local.display_name || user?.username || local.username || t("Fidel learner");
  const joined = new Date(local.created_at);
  const joinedLabel = Number.isNaN(joined.getTime()) ? t("Fidel learner") :
    t("Joined {date}", { date: new Intl.DateTimeFormat(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" }).format(joined) });
  return <ProfileScreen name={name} username={user?.username ?? local.username}
    email={user?.primaryEmailAddress?.emailAddress ?? local.email} imageUrl={user?.hasImage ? user.imageUrl : local.image_url}
    language={language} joinedLabel={joinedLabel} dashboard={dashboard.data} openSettings={openSettings} goLearn={goLearn} more={more}
    activity={activity.isPending ? <Loading label={t("Loading study activity")} /> : activity.isError ?
      <Problem error={activity.error} retry={() => void activity.refetch()} /> :
      <PracticePattern key={`${activity.data.start_date}:${activity.data.timezone}`} activity={activity.data} />} />;
}
export function Settings({ token, prefs, onSignOut, onAppearancePreview }: {
  token: ApiToken; prefs: UserPreferences; onSignOut: () => Promise<void>;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void;
}) {
  const client = useQueryClient();
  const { user } = useUser();
  return <SettingsScreen initial={{ ...settingsDraft(prefs), interface_language: appLanguageChoice() ?? prefs.interface_language }} onAppearance={onAppearancePreview} onSignOut={onSignOut}
    notifications={alarmSupported && user ? <AlarmSettings userId={user.id} fallbackTime={prefs.reminder_time} /> : undefined}
    phoneReminders={remindersSupported ? <PhoneReminderAccess /> : undefined}
    onSave={async (draft) => {
      const updated = await updatePreferences(token, draft);
      client.setQueryData(["preferences"], updated);
      void client.invalidateQueries({ queryKey: ["dashboard"] });
      return settingsDraft(updated);
    }}
    onDelete={async () => {
      if (!user) throw new Error("Your account could not be loaded.");
      await deleteProfile(token);
      await user.delete();
      await onSignOut();
    }} />;
}

export function SignOut({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const signOut = useMutation({ mutationFn: onSignOut });
  return <>
    <Button title={t("Sign out")} busy={signOut.isPending} onPress={() => signOut.mutate()} />
    {signOut.error && <Problem error={signOut.error} />}
  </>;
}

export function Onboarding({ token, prefs, onSignOut, onAppearancePreview }: {
  token: ApiToken; prefs: UserPreferences; onSignOut: () => Promise<void>;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void;
}) {
  const client = useQueryClient();
  const saved = useRef<UserPreferences>(undefined);

  return <OnboardingScreen initial={prefs} tourPending={prefs.tour_completed_version < TOUR_VERSION} onAppearancePreview={onAppearancePreview}
    onSave={async (choices) => {
      const result = await updatePreferences(token, { ...choices, interface_language: currentLanguage(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
      saved.current = result;
      return { ...result, proficiency_level: result.proficiency_level ?? choices.proficiency_level };
    }}
    onStart={() => {
      if (!saved.current) return;
      onAppearancePreview(saved.current.appearance);
      client.setQueryData(["preferences"], saved.current);
      void client.invalidateQueries({ queryKey: ["dashboard"] });
    }} />;
}
