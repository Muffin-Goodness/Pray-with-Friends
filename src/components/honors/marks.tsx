import { useState } from "react";
import { DoveIcon } from "@/components/dove/dove-icon";
import { milestoneSteps } from "@/lib/accolades";
import { GRACE_DAYS_PER_MONTH } from "@/lib/dove";
import { formatCountAlways } from "@/lib/format";
import { floorStreakMark, STREAK_MARKS, type RibbonTier, type YearRibbon } from "@/lib/honors";
import { BadgeSheet } from "@/components/honors/badge-sheet";
import { cn } from "@/lib/utils";

export function TitleChip({ name, onClick }: { name: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-6 items-center rounded-full bg-primary px-2 text-xs font-bold text-primary-fg"
    >
      {name}
    </button>
  );
}

function workingTier(best: number) {
  if (best >= 365) return { name: "Dove", at: 365, done: true };
  if (best >= 100) return { name: "Dove", at: 365, done: false };
  if (best >= 30) return { name: "Devoted", at: 100, done: false };
  return { name: "Faithful", at: 30, done: false };
}

export function TitleLine({ best }: { best: number }) {
  const [open, setOpen] = useState(false);
  const tier = workingTier(best);
  return (
    <div className="relative inline-flex items-center">
      {tier.done ? (
        <TitleChip name="Dove" onClick={() => setOpen((v) => !v)} />
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-6 items-center rounded-full border border-border px-2 text-xs font-semibold text-muted"
        >
          {tier.name} {Math.min(best, tier.at)}/{tier.at}
        </button>
      )}
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={
          <span className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-base font-bold text-primary-fg">
            {tier.done ? "Dove" : tier.name}
          </span>
        }
        name={tier.done ? "Dove" : tier.name}
        explanation={
          tier.done
            ? "Dove — you've prayed 365 days in a row."
            : `${tier.name} — pray ${tier.at} days in a row to earn this title.`
        }
        nextLabel={
          tier.done ? null : `Next: ${tier.name} — ${Math.max(0, tier.at - best)} to go`
        }
        progress={tier.done ? 1 : Math.min(1, best / tier.at)}
      />
    </div>
  );
}

export function PrayerCountPopover({
  count,
  children,
  className,
}: {
  count: number;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const steps = milestoneSteps(count);
  const current = steps.current ?? 0;
  const next = steps.next;
  const remaining = next ? Math.max(0, next - count) : 0;
  const progress = !next ? 1 : current > 0 ? (count - current) / (next - current) : count / next;
  return (
    <span className={cn("relative inline-flex", className)}>
      <button
        type="button"
        aria-label="Prayer count badge"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex"
      >
        {children}
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={
          <span className="gold-glimmer flex size-16 items-center justify-center rounded-full text-lg font-extrabold text-[#3a2a08]">
            {steps.current ? formatCountAlways(steps.current) : "—"}
          </span>
        }
        name={steps.current ? `${formatCountAlways(steps.current)} prayers` : "Prayer badge"}
        explanation={
          steps.current
            ? `${formatCountAlways(steps.current)} prayers prayed — you've prayed for ${formatCountAlways(steps.current)} prayers.`
            : `You've prayed for ${formatCountAlways(count)} prayers. The first badge is at ${formatCountAlways(next ?? 1)}.`
        }
        nextLabel={next ? `Next: ${formatCountAlways(next)} — ${formatCountAlways(remaining)} to go` : "This is the highest prayer badge."}
        progress={progress}
      />
    </span>
  );
}

export function StreakMedal({ streak }: { streak: number }) {
  const mark = floorStreakMark(streak);
  const [open, setOpen] = useState(false);
  if (!mark) return null;
  const next = STREAK_MARKS.find((n) => n > mark) ?? null;
  const progress = next ? (streak - mark) / (next - mark) : 1;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex flex-col items-center"
        title={`${streak}-day streak · medal ${mark}`}
        aria-label={`${mark}-day streak badge`}
      >
        <span className="gold-glimmer flex size-9 items-center justify-center rounded-full text-[11px] font-extrabold text-[#3a2a08] shadow-sm">
          {mark}
        </span>
        <span className="flex -mt-0.5">
          <span className="h-2.5 w-2 -skew-x-12 rounded-b-sm bg-[#F6CC46]" />
          <span className="h-2.5 w-2 skew-x-12 rounded-b-sm bg-[#D9A92A]" />
        </span>
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={
          <span className="inline-flex flex-col items-center">
            <span className="gold-glimmer flex size-16 items-center justify-center rounded-full text-xl font-extrabold text-[#3a2a08]">
              {mark}
            </span>
            <span className="flex -mt-1">
              <span className="h-4 w-3 -skew-x-12 rounded-b-sm bg-[#F6CC46]" />
              <span className="h-4 w-3 skew-x-12 rounded-b-sm bg-[#D9A92A]" />
            </span>
          </span>
        }
        name={`${formatCountAlways(mark)}-day streak`}
        explanation={`${formatCountAlways(mark)}-day streak — you've prayed ${formatCountAlways(mark)} days in a row.`}
        nextLabel={
          next ? `Next: ${formatCountAlways(next)} — ${formatCountAlways(Math.max(0, next - streak))} to go` : "This is the highest streak badge."
        }
        progress={progress}
      />
    </>
  );
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function daysLeftInMonth(now: Date) {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return last - now.getDate() + 1;
}

export function GraceDoves({
  used,
  allowance = GRACE_DAYS_PER_MONTH,
  prorated = false,
}: {
  used: number;
  allowance?: number;
  prorated?: boolean;
}) {
  const now = new Date();
  const left = Math.max(0, allowance - used);
  const days = daysLeftInMonth(now);
  const month = MONTHS[now.getMonth()];
  return (
    <div>
      <p className="text-sm font-semibold">
        Grace days: {left} of {allowance} left, {days} {days === 1 ? "day" : "days"} left in {month}
      </p>
      <p className="text-xs text-muted">In Christian numerology, 5 is the number of grace.</p>
      {prorated ? <p className="text-xs text-muted">Prorated after your streak restarted.</p> : null}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {Array.from({ length: allowance }, (_, i) => (
          <span key={i} className={cn("inline-flex", i < used && "opacity-35 grayscale")}>
            <DoveIcon mood={i < used ? "missing" : "happy"} className="size-7" />
          </span>
        ))}
      </div>
    </div>
  );
}

const RIBBON_CLASS: Record<RibbonTier, string> = {
  blue: "bg-[#7EB6E6] text-[#0d2a44]",
  bronze: "bg-[#B87333] text-[#2a1408]",
  silver: "bg-[#C5CDD6] text-[#1c2430]",
  gold: "gold-glimmer text-[#3a2a08]",
  purple: "bg-[#5B2C6F] text-[#F6CC46] ring-1 ring-[#F6CC46]",
};

export function YearRibbonRow({ ribbons }: { ribbons: YearRibbon[] }) {
  if (ribbons.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {[...ribbons]
        .sort((a, b) => a.year - b.year)
        .map((ribbon) => (
          <Ribbon key={ribbon.year} ribbon={ribbon} />
        ))}
    </div>
  );
}

function Ribbon({ ribbon }: { ribbon: YearRibbon }) {
  const [open, setOpen] = useState(false);
  const order: RibbonTier[] = ["blue", "bronze", "silver", "gold", "purple"];
  const index = order.indexOf(ribbon.tier);
  const next = order[index + 1] ?? null;
  return (
    <span className="relative">
      <button
        type="button"
        title={ribbon.detail}
        aria-label={`${ribbon.year}: ${ribbon.detail}`}
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-10 w-7 flex-col items-center justify-center rounded-b-sm rounded-t-[2px] text-[9px] font-extrabold leading-none",
          RIBBON_CLASS[ribbon.tier],
        )}
      >
        {ribbon.year}
      </button>
      <BadgeSheet
        open={open}
        onClose={() => setOpen(false)}
        visual={
          <span
            className={cn(
              "flex h-16 w-10 flex-col items-center justify-center rounded-b-md rounded-t-[3px] text-xs font-extrabold",
              RIBBON_CLASS[ribbon.tier],
            )}
          >
            {ribbon.year}
          </span>
        }
        name={`${ribbon.year} ${ribbon.tier} ribbon`}
        explanation={ribbon.detail}
        earned={String(ribbon.year)}
        nextLabel={next ? `Next: ${next} ribbon` : "This is the highest ribbon."}
        progress={next ? 0.5 : 1}
      />
    </span>
  );
}

export function HoverDove() {
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-2 z-10 flex justify-center" aria-hidden>
      <DoveIcon className="size-16" />
    </div>
  );
}
