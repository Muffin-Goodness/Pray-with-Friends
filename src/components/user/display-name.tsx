import { Link } from "@tanstack/react-router";
import { WarriorMark } from "@/components/user/warrior-mark";
import { nameForAudience } from "@/lib/privacy";
import { cn } from "@/lib/utils";
import type { User, Visibility } from "@/lib/types";

export function DisplayName({
  user,
  size = "sm",
  visibility,
  className,
  beforeNavigate,
  full,
}: {
  user: User;
  size?: "sm" | "md";
  visibility?: Visibility;
  className?: string;
  beforeNavigate?: () => void;
  /** Show the full name and let it wrap instead of truncating. */
  full?: boolean;
}) {
  const label = full ? user?.name : nameForAudience(user, visibility);
  return (
    <span
      className={cn(
        full ? "inline min-w-0" : "inline-flex min-w-0 items-center gap-1",
        className,
      )}
      style={full ? { wordBreak: "normal", overflowWrap: "normal" } : undefined}
    >
      <Link
        to="/$handle"
        params={{ handle: user?.handle }}
        className={cn(
          "cursor-pointer font-bold text-fg hover:underline",
          full
            ? "inline min-w-0 whitespace-normal"
            : "inline-flex min-h-11 items-center truncate",
          size === "md" ? "text-lg" : "text-[15px]",
        )}
        style={full ? { wordBreak: "normal", overflowWrap: "normal" } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (!beforeNavigate) return;
          e.preventDefault();
          beforeNavigate();
        }}
      >
        {label}
      </Link>
      <WarriorMark count={user?.prayersPrayed ?? 0} />
    </span>
  );
}
