import { DoveIcon } from "@/components/dove/dove-icon";
import { DoveMark, useIsDark } from "@/components/dove/dove-mark";
import type { RibbonTier } from "@/lib/honors";
import { triggerPrayerHaptic } from "@/lib/native";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useEffect } from "react";

const TONE: Record<RibbonTier, string> = {
  blue: "from-[#7EB6E6] to-[#d6ecff]",
  bronze: "from-[#B87333] to-[#f0c08a]",
  silver: "from-[#d5dde6] to-[#ffffff]",
  gold: "from-[#F6CC46] to-[#F6CC46]",
  purple: "from-[#5B2C6F] to-[#e6c56a]",
};

export function RibbonCelebration() {
  const tier = usePrayerStore((s) => s.celebration);
  const close = usePrayerStore((s) => s.setCelebration);
  const dark = useIsDark();
  useEffect(() => {
    if (!tier) return;
    void triggerPrayerHaptic("celebration");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(null);
    };
    document.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => close(null), 6000);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [tier, close]);
  if (!tier) return null;
  const grand = tier === "gold" || tier === "purple";
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1c2414]/80 p-6 text-center"
      role="dialog"
      aria-modal="true"
      aria-label="Accolade celebration"
      onClick={() => close(null)}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={(e) => {
          e.stopPropagation();
          close(null);
        }}
        className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-4 z-20 flex size-11 items-center justify-center rounded-full bg-cream/15 text-cream"
      >
        <X className="size-5" />
      </button>
      {!reduced
        ? Array.from({ length: grand ? 28 : 14 }).map((_, i) => (
            <span
              key={i}
              className={cn("confetti", grand && "confetti-grand")}
              style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 8) * 0.12}s`, background: "#F6CC46" }}
            />
          ))
        : null}
      <div
        className={cn("relative z-10 max-w-md", !reduced && "celebrate-in")}
        onClick={(e) => e.stopPropagation()}
      >
        {!reduced ? <div className={cn("celebrate-rays", grand && "celebrate-rays-grand")} /> : null}
        <div className="relative z-10">
          <div className="mx-auto flex justify-center">
            {dark ? (
              <DoveMark mood="excited" size={grand ? 112 : 88} />
            ) : (
              <DoveIcon className={grand ? "size-28" : "size-20"} />
            )}
          </div>
          <div
            className={cn(
              "mx-auto mt-4 flex h-16 w-28 items-center justify-center rounded-sm bg-gradient-to-b text-sm font-extrabold",
              TONE[tier as RibbonTier],
              !reduced && "ribbon-unfurl",
              tier === "purple" && "ring-2 ring-[#F6CC46]",
            )}
          >
            {tier === "purple" ? "Royal" : tier === "gold" ? "Gold" : tier ? tier[0].toUpperCase() + tier.slice(1) : ""}
          </div>
          <p className="mt-5 font-serif text-2xl font-semibold text-cream">
            Well done, good and faithful servant — keep praying!
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              close(null);
            }}
            className="relative z-10 mt-5 h-11 rounded-full bg-accent px-5 text-sm font-bold text-fg"
          >
            Keep praying
          </button>
        </div>
      </div>
    </div>
  );
}
