import { useEffect, useState } from "react";
import { DoveIcon } from "@/components/dove/dove-icon";
import { dateKey, readPrayedToday, readPrayedTodayCount } from "@/lib/dove";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function usePrayedToday() {
  const lastPrayed = usePrayerStore((s) => s.habit?.lastPrayedDate ?? null);
  const [today, setToday] = useState(() => dateKey());
  const [stored, setStored] = useState(() => readPrayedToday());
  useEffect(() => {
    const sync = () => {
      setToday(dateKey());
      setStored(readPrayedToday());
    };
    const id = window.setInterval(sync, 15000);
    window.addEventListener("prayerx-prayed-today", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("prayerx-prayed-today", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  return lastPrayed === today || stored;
}

export function usePrayedTodayCount() {
  const [count, setCount] = useState(() => readPrayedTodayCount());
  useEffect(() => {
    const sync = () => setCount(readPrayedTodayCount());
    const id = window.setInterval(sync, 15000);
    window.addEventListener("prayerx-prayed-today", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("prayerx-prayed-today", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  return count;
}

export function StreakBadge({
  tone = "onLight",
  hideDove = false,
  className,
  numberClassName,
}: {
  tone?: "onLight" | "onNavy" | "onAccent";
  hideDove?: boolean;
  className?: string;
  numberClassName?: string;
}) {
  const habit = usePrayerStore((s) => s.habit);
  const openAccolades = usePrayerStore((s) => s.setAccoladesOpen);
  const streak = habit?.streak ?? 0;
  const goal = habit?.dailyGoal ?? null;
  const progress = goal ? Math.min(1, (habit?.prayedToday ?? 0) / goal) : 0;
  const label = streak === 1 ? "1 day prayer streak" : `${streak} day prayer streak`;
  return (
    <button
      type="button"
      onClick={() => openAccolades(true)}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold tabular-nums",
        tone === "onAccent" && "bg-accent text-fg",
        tone === "onNavy" && "bg-cream/10 text-cream",
        tone === "onLight" && "bg-accent/20 text-accent",
        className,
      )}
      title="Your prayer accolades"
      aria-label={`${label}. Open prayer accolades`}
    >
      <span className="relative flex size-5 items-center justify-center">
        {goal ? <MiniRing progress={progress} /> : null}
        {hideDove ? null : <DoveIcon mood={streak > 0 ? "happy" : "encouraging"} className="size-4" />}
      </span>
      <span className={cn("leading-none", numberClassName)}>{streak}</span>
    </button>
  );
}

function MiniRing({ progress }: { progress: number }) {
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 20 20" className="absolute inset-0 size-5" aria-hidden>
      <circle cx="10" cy="10" r={r} className="stroke-current opacity-25" strokeWidth="1.6" fill="none" />
      <circle
        cx="10"
        cy="10"
        r={r}
        className="stroke-accent"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        transform="rotate(-90 10 10)"
      />
    </svg>
  );
}
