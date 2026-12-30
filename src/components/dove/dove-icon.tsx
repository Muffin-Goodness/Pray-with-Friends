import type { DoveMood } from "@/lib/dove";
import { DoveLive } from "@/components/dove/dove-live";
import { cn } from "@/lib/utils";

/** The PrayerX dove. White is the 3D dove. Gold stays the champagne mark. */
export function DoveIcon({
  mood = "happy",
  gold = false,
  depth,
  className,
}: {
  mood?: DoveMood;
  gold?: boolean;
  /** Sidebar float or profile-corner bob. Other doves stay flat. */
  depth?: "float" | "bob";
  className?: string;
}) {
  if (!gold) {
    return <DoveLive celebrate={mood === "celebrating"} className={className} />;
  }
  const src = "/dove-mascot-gold.png";
  if (!depth) {
    return (
      <img
        src={src}
        alt=""
        draggable={false}
        className={cn("pointer-events-none object-contain select-none", className)}
      />
    );
  }
  return (
    <span className={cn("dove-stage", className)}>
      <span className={cn("dove-rig", depth === "float" ? "dove-float" : "dove-bob")}>
        <img src={src} alt="" draggable={false} className="dove-mesh" />
        <img src={src} alt="" draggable={false} className="dove-wing" />
        <span className="dove-sheen" aria-hidden />
      </span>
    </span>
  );
}
