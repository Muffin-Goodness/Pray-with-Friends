import { Crown, Star, Sun, X } from "lucide-react";
import { useState } from "react";
import { DoveIcon } from "@/components/dove/dove-icon";
import { DoveMark, useIsDark } from "@/components/dove/dove-mark";
import { DailyGoalCard, DailyPrayerBadges } from "@/components/dove/daily-goal-card";
import { usePrayedToday } from "@/components/dove/streak-badge";
import { WarriorMark } from "@/components/user/warrior-mark";
import { BadgeSheet } from "@/components/honors/badge-sheet";
import { GraceDoves, PrayerCountPopover, StreakMedal, TitleLine, YearRibbonRow } from "@/components/honors/marks";
import {
  ANSWERED_TIERS,
  TRACKED_GROUPS,
  answeredTierAt,
  answeredWitnessStats,
  groupsPrayed,
  milestoneSteps,
  nextWarriorTier,
  warriorLabel,
  warriorTier,
} from "@/lib/accolades";
import { graceStatus } from "@/lib/dove";
import { formatCountAlways } from "@/lib/format";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function AccoladesPanel() {
  const open = usePrayerStore((s) => s.accoladesOpen);
  const close = usePrayerStore((s) => s.setAccoladesOpen);
  const preview = usePrayerStore((s) => s.setCelebration);
  const me = useCurrentUser();
  const habit = usePrayerStore((s) => s.habit);
  const prayers = usePrayerStore((s) => s.prayers);
  const prayedIds = usePrayerStore((s) => s.prayedByMe);
  const offered = me?.prayersPrayed ?? 0;
  const submitted = prayers.filter((p) => me != null && p.authorId === me?.id && !p.replyToId && !p.liftOfId).length;
  const streak = habit?.streak ?? 0;
  const best = Math.max(habit?.bestStreak ?? 0, streak);
  const first = habit?.firstToPray ?? 0;
  const groups = groupsPrayed(prayers, prayedIds);
  const groupNames = TRACKED_GROUPS.filter((g) => groups.includes(g.id)).map((g) => g.name);
  const steps = milestoneSteps(offered);
  const next = nextWarriorTier(offered);
  const tier = warriorTier(offered);
  const grace = graceStatus(habit);
  const ribbons = habit?.ribbons ?? [];
  const witness = answeredWitnessStats(prayers, me?.id ?? "",  prayedIds);
  const witnessTier = answeredTierAt(witness.answered);
  const prayedToday = usePrayedToday();
  const dark = useIsDark();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center" role="presentation">
      <button type="button" aria-label="Close accolades" className="absolute inset-0 bg-overlay" onClick={() => close(false)} />
      <section
        role="dialog"
        aria-labelledby="accolades-title"
        className="relative max-h-[min(40rem,calc(100dvh-2rem))] w-full max-w-md overflow-y-auto rounded-2xl bg-surface p-4 text-fg shadow-float"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="accolades-title" className="flex items-center gap-2 font-serif text-2xl font-semibold">
            Your prayer accolades
            <WarriorMark count={offered} />
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => close(false)}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover"
          >
            <X className="size-4" />
          </button>
        </div>
        {dark ? (
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#D9A92A] bg-[#1B2B44] p-3">
            <DoveMark mood="friendly" size={72} />
            <div className="min-w-0">
              <p className="font-bold text-[#F3F5F8]">Every prayer matters</p>
              <p className="text-sm text-[#A6B1C6]">Keep praying with your friends.</p>
            </div>
          </div>
        ) : null}
        {prayedToday ? (
          <div className="mt-3 rounded-xl border border-[#F6CC46] bg-[#FAFAF8] px-3 py-2">
            <p className="font-serif text-base font-semibold leading-tight text-[#1A1A1A]">You prayed today 🙏</p>
            <p className="mt-0.5 text-xs leading-snug text-[#3A3A3A]">Thanks for praying. Your prayers matter.</p>
          </div>
        ) : (
          <p className="mt-2 text-xs leading-snug text-muted">You haven’t prayed yet today</p>
        )}
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat label="Times prayed" value={formatCountAlways(offered)} />
          <Stat label="Requests" value={formatCountAlways(submitted)} />
          <Stat label="Streak" value={String(streak)} />
        </dl>

        <Block title="Streak">
          <div className="flex items-center gap-3">
            <span className="relative flex size-10 items-center justify-center text-accent">
              <Sun className="size-9" strokeWidth={1.4} />
              {dark ? null : <DoveIcon mood="happy" className="absolute size-5" />}
            </span>
            <p className="text-sm">
              <span className="font-bold">{streak}</span> day{streak === 1 ? "" : "s"} in a row
              <span className="mt-0.5 block text-muted">Best streak {best} {best === 1 ? "day" : "days"}</span>
            </p>
          </div>
          <p className="mt-2 text-xs text-muted">A day counts when you offer at least one prayer. A missed day uses one grace day and keeps your streak.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <TitleLine best={best} />
            <StreakMedal streak={streak} />
          </div>
          <div className="mt-3">
            <GraceDoves used={grace.used} allowance={grace.allowance} prorated={grace.prorated} />
          </div>
        </Block>

        <div className="mt-4">
          {habit ? <DailyGoalCard habit={habit} /> : null}
        </div>

        <Block title="Prayer badge">
          <div className="flex items-center gap-3">
            <PrayerCountPopover count={offered}>
              <span
                className={cn(
                  "flex size-14 shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
                  steps.current ? "gold-glimmer text-[#3a2a08]" : "border border-border text-muted",
                )}
              >
                {steps.current ?? "—"}
              </span>
            </PrayerCountPopover>
            <div>
              <p className="text-sm font-bold">
                {steps.current ? `Badge ${formatCountAlways(steps.current)}` : "No badge yet"}
              </p>
              {steps.next ? (
                <p className="text-xs text-muted">
                  {formatCountAlways(offered)}/{formatCountAlways(steps.next)} toward {formatCountAlways(steps.next)}. The next badge replaces this one.
                </p>
              ) : (
                <p className="text-xs text-muted">Highest badge. It stays until the next 500.</p>
              )}
            </div>
          </div>
          <ol className="flex flex-wrap gap-1.5" aria-label="Prayer badge ladder">
            {steps.marks.map((n) => {
              const earned = offered >= n;
              const current = n === steps.current;
              const later = steps.marks.find((mark) => mark > n) ?? null;
              return (
                <CountBadge
                  key={n}
                  mark={n}
                  count={offered}
                  earned={earned}
                  current={current}
                  next={later}
                />
              );
            })}
          </ol>
        </Block>

        <Block title="Daily prayer badges">
          {habit ? <DailyPrayerBadges habit={habit} /> : null}
        </Block>

        <Block title="Groups">
          <Badge earned={groups.length >= 2} label="Prayed in 2 groups" hint={groupNames.join(" · ") || "None yet"} />
          <Badge
            earned={groups.length >= 4}
            label="Prayed in all 4 groups"
            hint={groups.length >= 4 ? groupNames.join(" · ") : `${groups.length}/4 · Church, Family, Life, Men’s`}
          />
        </Block>

        <Block title="First to pray">
          <Badge earned={first > 0} label="First to pray" hint={`${formatCountAlways(first)} ${first === 1 ? "time" : "times"}`} />
          <Badge
            earned={first >= 100}
            label="First to pray · Gold Dove"
            hint={first >= 100 ? "Earned" : `${first}/100`}
            ornate
            icon={<DoveIcon gold className="size-8" />}
          />
        </Block>

        <Block title="Answered prayers">
          <p className="text-sm">
            {witness.answered} answered {witness.answered === 1 ? "prayer" : "prayers"}
          </p>
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm",
              witnessTier.current ? "border-accent/40 gold-glimmer" : "border-border bg-surface",
            )}
          >
            {witnessTier.current && /Dove/.test(witnessTier.current.name) ? (
              <DoveIcon gold={witnessTier.current.celebrate === "gold"} className="size-8" />
            ) : null}
            <div>
              <p className={cn("font-bold", witnessTier.current ? "text-[#3a2a08]" : "text-muted")}>
                {witnessTier.current ? witnessTier.current.name : "No tier yet"}
              </p>
              {witnessTier.next ? (
                <p className="text-xs text-primary">
                  {witness.answered}/{witnessTier.next.at} toward {witnessTier.next.name}
                </p>
              ) : (
                <p className="text-xs text-primary">{ANSWERED_TIERS[ANSWERED_TIERS.length - 1].name}</p>
              )}
            </div>
          </div>
        </Block>

        <Block title="Prayer warrior">
          <p className="text-sm text-muted">
            {tier === "none"
              ? `${offered}/100 toward a silver star.`
              : next
                ? `${warriorLabel(tier)} now. ${formatCountAlways(offered)}/${formatCountAlways(next.at)} toward a ${warriorLabel(next.next).toLowerCase()}.`
                : `${warriorLabel(tier)} · ${formatCountAlways(offered)} prayers offered.`}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            <li className="flex items-center gap-2 text-[#8E98A2]">
              <Star className="size-3.5" fill="currentColor" /> 100+ silver star
            </li>
            <li className="gold-shine flex items-center gap-2">
              <Star className="size-3.5" fill="currentColor" /> 500+ gold star
            </li>
            <li className="gold-shine flex items-center gap-2">
              <Crown className="size-3.5" fill="currentColor" /> 1,000+ gold crown
            </li>
          </ul>
        </Block>

        <Block title="Lifetime">
          <p className="text-sm">A reset clears only the current streak. These stay.</p>
          <p className="text-sm"><span className="font-bold">{formatCountAlways(offered)}</span> lifetime prayers</p>
          <p className="text-sm"><span className="font-bold">{formatCountAlways(submitted)}</span> requests posted</p>
          <p className="text-sm">Best streak: {best} days</p>
          <p className="text-sm">Current streak: {streak} days</p>
          <TitleLine best={best} />
          <YearRibbonRow ribbons={ribbons} />
          <button type="button" onClick={() => preview("gold")} className="text-sm font-semibold text-primary underline">
            Preview celebration
          </button>
        </Block>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-2/40 px-2 py-2">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 border-t border-border pt-3">
      <h3 className="text-sm font-extrabold">{title}</h3>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}

function Badge({
  earned,
  label,
  hint,
  ornate,
  icon,
  nextLabel,
  progress,
}: {
  earned: boolean;
  label: string;
  hint?: string;
  ornate?: boolean;
  icon?: React.ReactNode;
  nextLabel?: string | null;
  progress?: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm",
          earned ? "border-accent/40 gold-glimmer" : "border-border bg-surface text-muted",
          ornate && earned && "ring-1 ring-accent",
        )}
      >
        {icon}
        <div>
          <p className={cn("font-bold", earned ? "text-[#3a2a08]" : "text-muted")}>{label}</p>
          {hint ? <p className={cn("text-xs", earned ? "text-[#3a2a08]/80" : "text-muted")}>{hint}</p> : null}
        </div>
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={icon ?? <span className="gold-glimmer flex size-14 items-center justify-center rounded-full text-lg font-extrabold text-[#3a2a08]">{earned ? "✓" : "·"}</span>}
        name={label}
        explanation={hint ? `${label} — ${hint}` : label}
        nextLabel={nextLabel ?? (earned ? "Earned." : null)}
        progress={progress ?? (earned ? 1 : 0)}
      />
    </>
  );
}

function CountBadge({
  mark,
  count,
  earned,
  current,
  next,
}: {
  mark: number;
  count: number;
  earned: boolean;
  current: boolean;
  next: number | null;
}) {
  const [open, setOpen] = useState(false);
  const floor = earned ? mark : 0;
  const goal = earned ? next : mark;
  const progress = !goal ? 1 : Math.max(0, Math.min(1, (count - floor) / (goal - floor)));
  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-bold",
          current
            ? "gold-glimmer text-[#3a2a08] ring-2 ring-[#D9A92A]"
            : earned
              ? "bg-[#F6CC46]/35 text-[#3a2a08]"
              : "border border-border text-muted",
        )}
      >
        {formatCountAlways(mark)}
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={
          <span className="gold-glimmer flex size-16 items-center justify-center rounded-full text-lg font-extrabold text-[#3a2a08]">
            {formatCountAlways(mark)}
          </span>
        }
        name={`${formatCountAlways(mark)} prayers`}
        explanation={`${formatCountAlways(mark)} prayers prayed — you've prayed for ${formatCountAlways(mark)} prayers.`}
        nextLabel={
          goal && count < goal
            ? `Next: ${formatCountAlways(goal)} — ${formatCountAlways(goal - count)} to go`
            : next
              ? `Next: ${formatCountAlways(next)} — ${formatCountAlways(Math.max(0, next - count))} to go`
              : "This is the highest prayer badge."
        }
        progress={progress}
      />
    </li>
  );
}
