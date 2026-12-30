import { useState } from "react";
import { Crown, Heart } from "lucide-react";
import { BadgeSheet } from "@/components/honors/badge-sheet";
import {
  DAILY_BADGE_TIERS,
  DAILY_GOAL_CHOICES,
  badgeTier,
  effectiveDailyGoal,
  prayersToday,
  type DailyBadgeTier,
} from "@/lib/daily-goal";
import type { HabitState } from "@/lib/dove";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const TIER_FACE: Record<DailyBadgeTier["name"], string> = {
  Bronze: "bg-[#A97142] text-white",
  "Sky blue": "bg-[#4FA3D9] text-white",
  Sapphire: "bg-[#0E3A6B] text-white",
  Gold: "bg-[#F6CC46] text-[#3a2a08]",
  Pearl: "border-2 border-[#D9A92A] bg-[#FAFAF8] text-[#3a2a08]",
};

const TIER_RIBBON: Record<DailyBadgeTier["name"], string> = {
  Bronze: "bg-[#8C5A32]",
  "Sky blue": "bg-[#2E7EB8]",
  Sapphire: "bg-[#0A2748]",
  Gold: "bg-[#D9A92A]",
  Pearl: "bg-[#E7D7A2]",
};

export function DailyGoalCard({ habit }: { habit: HabitState }) {
  const setDailyGoal = usePrayerStore((s) => s.setDailyGoal);
  const goal = effectiveDailyGoal(habit.dailyGoal);
  const count = Math.min(prayersToday(habit), goal);
  const raw = prayersToday(habit);
  const met = raw >= goal;
  const pct = Math.round((Math.min(raw, goal) / goal) * 100);

  return (
    <div className="rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] px-3 py-3 text-[#1C1915]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold">Daily goal (optional)</p>
        {met ? (
          <span className="inline-flex items-center rounded-full border border-[#D9A92A] bg-[#F6CC46] px-2 py-0.5 text-xs font-bold text-[#3a2a08]">
            ✓ Goal met
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <p className="text-base font-extrabold">
          {count} of {goal} today
        </p>
        <p className="text-sm font-semibold text-[#3A3A3A]">{pct}%</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E7E2D8]" aria-hidden>
        <div className="h-full rounded-full bg-[#F6CC46]" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs font-semibold text-[#3A3A3A]">Goal</span>
        <div className="flex flex-wrap gap-1.5">
          {DAILY_GOAL_CHOICES.map((choice) => {
            const on = goal === choice;
            return (
              <button
                key={choice}
                type="button"
                aria-pressed={on}
                onClick={() => setDailyGoal(choice)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full text-sm font-bold",
                  on
                    ? "bg-[#F6CC46] text-[#3a2a08] ring-2 ring-[#D9A92A]"
                    : "border border-[#D9A92A] bg-white text-[#3a2a08]",
                )}
              >
                {choice}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 flex items-start gap-1.5 border-t border-dashed border-[#E7D7A2] pt-2 text-xs leading-snug text-[#3A3A3A]">
        <Heart className="mt-0.5 size-3.5 shrink-0 fill-[#F6CC46] text-[#D9A92A]" aria-hidden />
        <span>1 prayer always counts for your streak. No penalty if you miss your goal.</span>
      </p>
    </div>
  );
}

const FORMS: {
  key: "goalDays" | "twiceDays" | "goalTwiceDays" | "fiveTwiceDays";
  name: string;
  ribbons: 0 | 1 | 2;
  ring: boolean;
  crownAt365: boolean;
  explanation: string;
}[] = [
  {
    key: "goalDays",
    name: "Daily Goal",
    ribbons: 0,
    ring: false,
    crownAt365: false,
    explanation: "A day counts when you hit a daily goal of more than 1 prayer. A goal of 1 does not earn this badge.",
  },
  {
    key: "twiceDays",
    name: "Twice a Day",
    ribbons: 1,
    ring: false,
    crownAt365: false,
    explanation: "A day counts when you pray at two or more separate times of day, such as morning and evening, not several prayers in one sitting.",
  },
  {
    key: "goalTwiceDays",
    name: "Goal · Twice a Day",
    ribbons: 2,
    ring: false,
    crownAt365: false,
    explanation: "A day counts when your goal is more than 1 and fewer than 5, you hit that goal, and you pray at two or more separate times of day.",
  },
  {
    key: "fiveTwiceDays",
    name: "5+ · Twice a Day",
    ribbons: 2,
    ring: true,
    crownAt365: true,
    explanation: "A day counts only when your daily goal is 5 or more and you pray at two or more separate times of day. The gold crown appears only at 365 days.",
  },
];

export function DailyPrayerBadges({ habit }: { habit: HabitState }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {FORMS.map((form) => (
          <DailyBadgeCard
            key={form.key}
            name={form.name}
            days={habit[form.key] ?? 0}
            ribbons={form.ribbons}
            ring={form.ring}
            crownAt365={form.crownAt365}
            explanation={form.explanation}
          />
        ))}
      </div>
      <p className="text-xs text-muted">Total days, not days in a row. Each tier replaces the last.</p>
    </div>
  );
}

function DailyBadgeCard({
  name,
  days,
  ribbons,
  ring,
  crownAt365,
  explanation,
}: {
  name: string;
  days: number;
  ribbons: 0 | 1 | 2;
  ring: boolean;
  crownAt365: boolean;
  explanation: string;
}) {
  const [open, setOpen] = useState(false);
  const { current, next } = badgeTier(days);
  const earned = current != null;
  const shown = current ?? DAILY_BADGE_TIERS[0];
  const crown = crownAt365 && current?.at === 365;
  const face = earned ? TIER_FACE[shown.name] : "border border-[#D9A92A] bg-white text-[#8A8175]";
  const ribbon = earned ? TIER_RIBBON[shown.name] : "bg-[#E7E2D8]";
  const progress = next ? Math.max(0, Math.min(1, days / next.at)) : 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-xl border border-[#E7E2D8] bg-white px-2 py-2 text-left"
      >
        <Medal face={face} ribbon={ribbon} label={shown.at} ribbons={ribbons} ring={earned && ring} crown={crown} />
        <span className="min-w-0">
          <span className="block text-xs font-extrabold leading-tight text-[#1C1915]">{name}</span>
          <span className="mt-0.5 block text-[11px] text-[#3A3A3A]">{days} total days</span>
          <span className="block text-[11px] font-semibold text-[#9A6A00]">
            {next ? `Next: ${next.at}` : "Highest badge"}
          </span>
        </span>
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={<Medal face={earned ? TIER_FACE[shown.name] : face} ribbon={ribbon} label={shown.at} ribbons={ribbons} ring={earned && ring} crown={crown} large />}
        name={earned ? `${name} · ${shown.name}` : name}
        explanation={explanation}
        nextLabel={next ? `Next: ${next.at} — ${next.at - days} to go` : "This is the highest badge."}
        progress={progress}
      />
    </>
  );
}

function Medal({
  face,
  ribbon,
  label,
  ribbons,
  ring,
  crown,
  large,
}: {
  face: string;
  ribbon: string;
  label: number;
  ribbons: 0 | 1 | 2;
  ring: boolean;
  crown: boolean;
  large?: boolean;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0 flex-col items-center", large && "scale-110")}>
      {crown ? <Crown className="absolute -top-3 size-4 fill-[#F6CC46] text-[#D9A92A]" aria-hidden /> : null}
      <span
        className={cn(
          "flex flex-col items-center justify-center rounded-full font-extrabold leading-none",
          large ? "size-16" : "size-12",
          face,
          ring && "ring-2 ring-[#D9A92A] ring-offset-1",
        )}
      >
        <span className={large ? "text-base" : "text-sm"}>{label}</span>
        <span className="text-[8px] tracking-wide">DAYS</span>
      </span>
      {ribbons > 0 ? (
        <span className="-mt-1 flex" aria-hidden>
          {Array.from({ length: ribbons }, (_, i) => (
            <span key={i} className={cn("h-3 w-2.5 rounded-b-sm", ribbon, i === 0 ? "-skew-x-12" : "skew-x-12")} />
          ))}
        </span>
      ) : null}
    </span>
  );
}
