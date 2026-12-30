import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type OpenDoveMood = "friendly" | "curious" | "excited" | "surprised" | "caring";

const OPEN: Record<OpenDoveMood, string> = {
  friendly: "/doves/dove-friendly.png",
  curious: "/doves/dove-curious.png",
  excited: "/doves/dove-excited.png",
  surprised: "/doves/dove-surprised.png",
  caring: "/doves/dove-caring.png",
};

const GOLD: Record<OpenDoveMood, string> = {
  friendly: "/doves/dove-friendly-gold-circle.png",
  curious: "/doves/dove-curious-gold-circle.png",
  excited: "/doves/dove-excited-gold-circle.png",
  surprised: "/doves/dove-surprised-gold-circle.png",
  caring: "/doves/dove-caring-gold-circle.png",
};

export function useIsDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(document.documentElement.getAttribute("data-theme") === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("prayerx-theme", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("prayerx-theme", sync);
    };
  }, []);
  return dark;
}

/** Still dove. Nighttime uses the gold circle. Light keeps the current dove, or the open-eye dove when `open` is set. */
export function DoveMark({
  mood = "friendly",
  size = 48,
  open = false,
  className,
}: {
  mood?: OpenDoveMood;
  size?: number;
  /** Light view uses the open-eye art instead of the closed-eye dove. */
  open?: boolean;
  className?: string;
}) {
  const dark = useIsDark();
  const src = dark ? GOLD[mood] : open ? OPEN[mood] : "/dove-3d-restyle-proposed.png";
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={cn("pointer-events-none shrink-0 object-contain select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}
