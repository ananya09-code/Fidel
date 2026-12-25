import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, House, Library, Search, Settings, Trophy, UserRound } from "lucide-react";

import { FidelTeacherMark } from "./FidelTeacherMark";
import { useIsMobile } from "@/hooks/use-mobile";
import { leaderboardEnabled } from "@/lib/leaderboard";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { msg, t } from "@/i18n/translate";

const mainLinks = [
  { title: msg("Home"), url: "/Home", icon: House },
  { title: msg("Learn"), url: "/Learn", icon: BookOpen },
  { title: msg("Review"), url: "/review", icon: Library },
  { title: msg("Dictionary"), url: "/dictionary", icon: Search },
  { title: msg("Leaderboard"), url: "/leaderboard", icon: Trophy },
] as const;

const showLeaderboard = leaderboardEnabled(import.meta.env.VITE_LEADERBOARD_ENABLED);

export function AppSidebar() {
  const isMobile = useIsMobile();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  }).toLowerCase();

  // The authenticated mobile layout uses bottom tabs, never a modal drawer.
  if (isMobile) return null;

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="border-b border-[var(--sea-ink)]/10 bg-[var(--sand)] p-4">
        <Link
          to="/Home"
          className="flex min-w-0 items-center gap-3"
          aria-label={t("Fidel home")}
        >
          <FidelTeacherMark className="h-11 w-10 shrink-0 text-[var(--sea-ink)]" />

          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <span className="text-lg font-bold text-[var(--sea-ink)]">
              Fidel
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="py-4">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-2">
              {mainLinks.filter((item) => showLeaderboard || item.url !== "/leaderboard").map((item) => {
                const isActive = pathname === item.url.toLowerCase() ||
                  pathname.startsWith(item.url.toLowerCase() + "/");

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={t(item.title)}
                      className="text-[var(--sea-ink)] data-[active=true]:bg-[var(--sand)] data-[active=true]:font-semibold"
                    >
                      <Link to={item.url} aria-current={isActive ? "page" : undefined}>
                        <item.icon />
                        <span>{t(item.title)}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-[var(--sea-ink)]/10 p-3">
        <SidebarMenu>
          <SidebarMenuItem><SidebarMenuButton asChild tooltip={t("Profile")} isActive={pathname === "/profile"}><Link to="/profile" aria-current={pathname === "/profile" ? "page" : undefined}><UserRound /><span>{t("Profile")}</span></Link></SidebarMenuButton></SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip={t("Settings")}
              isActive={pathname === "/settings"}
              className="text-[var(--sea-ink)]"
            >
              <Link to="/settings" aria-current={pathname === "/settings" ? "page" : undefined}>
                <Settings />
                <span>{t("Settings")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
