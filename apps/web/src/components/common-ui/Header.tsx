import { languageLabel } from "@/lib/languages";
import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth, useClerk, useUser } from "@clerk/tanstack-react-start";
import { ChevronDown, CircleHelp, LogOut, Settings, UserRound } from "lucide-react";
import { openGuide } from "@/components/guide/GuideExperience";
import { useSidebar } from "@/components/ui/sidebar";
import { usePreferences } from "@/hooks/use-preferences";
import { disablePushOnThisDevice } from "@/lib/push-device";
import { FidelTeacherMark } from "./FidelTeacherMark";
import { FeedbackPanel } from "./FeedbackPanel";
import { NotificationBell } from "./NotificationBell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import "./app-ui.css";
import { t } from "@/i18n/translate";

type HeaderViewProps = {
  displayName: string;
  email?: string;
  imageUrl?: string;
  language?: string;
  area: string;
  sidebarOpen?: boolean;
  onSignOut: () => void;
  notificationControl?: ReactNode;
  feedbackControl?: ReactNode;
};

export function HeaderView({ displayName, email, imageUrl, language, area, sidebarOpen, onSignOut, notificationControl, feedbackControl }: HeaderViewProps) {
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "F";
  return <div className="app-header-content">
    <Link to="/Home" className={"app-wordmark" + (sidebarOpen ? " is-sidebar-open" : "")} aria-label={t("Fidel home")}><FidelTeacherMark className="app-header-mark" /><span>Fidel<span className="app-wordmark-dot">.</span></span></Link>
    <span className="app-context">{area}</span>
    <div className="app-header-actions">
      {language && <Link to="/settings" className="app-header-language" aria-label={t("Learning {language}. Change in Settings.", { language })}>{language}</Link>}
      {feedbackControl}
      {notificationControl}
      <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="app-account-trigger" aria-label={t("Open profile menu")}><Avatar className="app-avatar"><AvatarImage src={imageUrl} alt="" /><AvatarFallback>{initials}</AvatarFallback></Avatar><span>{displayName}</span><ChevronDown size={15} aria-hidden="true" /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="fidel-account-menu">
          <DropdownMenuLabel><p>{displayName}</p>{email && <span>{email}</span>}</DropdownMenuLabel><DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/profile"><UserRound size={16} />{t("My profile")}</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/settings"><Settings size={16} />{t("Settings")}</Link></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => openGuide("tour")}><CircleHelp size={16} />{t("Take the tour")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openGuide("updates")}><CircleHelp size={16} />{t("What’s new")}</DropdownMenuItem>
          <DropdownMenuSeparator /><DropdownMenuItem onSelect={onSignOut}><LogOut size={16} />{t("Sign out")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>;
}

export function Header() {
  const { state } = useSidebar();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { getToken } = useAuth();
  const preferences = usePreferences();
  const pathname = useRouterState({ select: (router) => router.location.pathname }).toLowerCase();
  const area = pathname.startsWith("/learn/") ? t("Lesson") : pathname.startsWith("/learn") ? t("Learn") : pathname.startsWith("/dictionary") ? t("Dictionary") : pathname.startsWith("/review") ? t("Review") : pathname.startsWith("/settings") ? t("Settings") : pathname.startsWith("/profile") ? t("Profile") : pathname.startsWith("/notifications") ? t("Notifications") : t("Home");
  return <HeaderView displayName={user?.fullName || user?.username || t("Fidel learner")} email={user?.primaryEmailAddress?.emailAddress} imageUrl={user?.imageUrl} language={preferences.data ? t(languageLabel(preferences.data.learning_language)) : undefined} area={area} sidebarOpen={state === "expanded"} feedbackControl={<FeedbackPanel />} notificationControl={<NotificationBell />} onSignOut={() => { void disablePushOnThisDevice(getToken).catch(() => undefined).then(() => signOut({ redirectUrl: "/" })); }} />;
}
