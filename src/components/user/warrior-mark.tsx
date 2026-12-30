import { Crown, Star } from "lucide-react";
import { warriorTier } from "@/lib/accolades";
import { formatCountAlways } from "@/lib/format";
import { PrayerCountPopover } from "@/components/honors/marks";
import { cn } from "@/lib/utils";

export function WarriorMark({
  count,
  className,
  overlay = false,
}: {
  count: number;
  className?: string;
  overlay?: boolean;
}) {
  const tier = warriorTier(count);
  if (tier === "none") return null;
  const gold = tier === "gold" || tier === "crown";
  return (
    <PrayerCountPopover count={count} className={cn(overlay && "absolute -right-0.5 -bottom-0.5", className)}>
      <span
        title={`Prayer warrior · ${formatCountAlways(count)} prayers`}
        className={cn(
          "inline-flex items-center justify-center rounded-full",
          overlay ? "size-7 bg-surface shadow-sm ring-2 ring-surface" : "size-4",
          gold ? "gold-shine" : "text-[#A8B0B8]",
        )}
      >
        {tier === "crown" ? (
          <Crown className={overlay ? "size-4" : "size-3.5"} fill="currentColor" strokeWidth={1.6} />
        ) : (
          <Star className={overlay ? "size-4" : "size-3.5"} fill="currentColor" strokeWidth={1.6} />
        )}
      </span>
    </PrayerCountPopover>
  );
}