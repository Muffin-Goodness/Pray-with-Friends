import { useState } from "react";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function FollowButton({
  userId,
  compact = false,
  goldWhenFollowing = false,
  className,
}: {
  userId: string;
  compact?: boolean;
  /** List rows: solid gold while following. */
  goldWhenFollowing?: boolean;
  className?: string;
}) {
  const me = usePrayerStore((s) => s.currentUserId);
  const target = usePrayerStore((s) => s.users.find((u) => u.id === userId));
  const following = usePrayerStore((s) =>
    s.follows.some((f) => f.followerId === s.currentUserId && f.followeeId === userId),
  );
  const requested = usePrayerStore((s) =>
    s.followRequests.some((r) => r.fromId === s.currentUserId && r.toId === userId),
  );
  const toggle = usePrayerStore((s) => s.toggleFollow);
  const [hover, setHover] = useState(false);

  if (userId === me) return null;

  const label = following
    ? hover
      ? "Unfollow"
      : "Following"
    : requested
      ? hover
        ? "Cancel"
        : "Requested"
      : target?.privateAccount
        ? "Request"
        : "Follow";

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggle(userId);
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={cn(
        "shrink-0 rounded-full font-bold transition-colors duration-150 active:scale-[0.96]",
        compact ? "h-8 px-4 text-[13px]" : "h-9 px-4 text-[15px]",
        following && goldWhenFollowing && !hover
          ? "bg-[#F6CC46] text-[#3a2a08]"
          : following || requested
          ? hover
            ? "border border-danger/50 bg-danger/10 text-danger"
            : "border border-border bg-transparent text-fg"
          : "bg-primary text-primary-fg hover:bg-primary-hover",
        className,
      )}
    >
      {label}
    </button>
  );
}
