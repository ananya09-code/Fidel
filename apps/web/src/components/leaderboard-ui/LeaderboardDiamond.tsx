import { avatarTone, initials } from "@/lib/leaderboard";

/** Initials inside the diamond used across Fidel's streak and tibeb marks. */
export function Diamond({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return <span className={`lb-diamond is-${size}`} data-tone={avatarTone(name)} aria-hidden="true"><span>{initials(name)}</span></span>;
}
