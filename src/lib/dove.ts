import type { YearRibbon } from "./honors";

export type DoveMood = "happy" | "encouraging" | "celebrating" | "missing";

/** Quiet corner note after a finished goal. Never used when a goal is missed. */
export type GoalNote = "goal" | "twice" | "both";

/** Personal corner note. A miss is never one of these. */
export type PersonalNote = "morning" | "partway" | "didit" | "welcome";

export type DovePrompt = "morning" | "celebrate" | "milestone" | "late" | "welcome" | "reminder" | "grace" | "nudge";

export const GRACE_DAYS_PER_MONTH = 5;

/** Grace days left in the month after a streak reset. The reset day counts. */
export function proratedGraceAllowance(now: Date): number {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = daysInMonth - now.getDate() + 1;
  return Math.max(1, Math.round((GRACE_DAYS_PER_MONTH * remainingDays) / daysInMonth));
}

export function graceAllowanceFor(habit?: Pick<HabitState, "graceAllowance"> | null): number {
  const stored = habit?.graceAllowance;
  // Older demo data stored the previous 4-day cap. The total is 5.
  if (stored === 4) return GRACE_DAYS_PER_MONTH;
  return typeof stored === "number" && stored > 0 ? stored : GRACE_DAYS_PER_MONTH;
}

/** What the profile should show. A new calendar month refills to 5 before the next check is saved. */
export function graceStatus(
  habit?: Pick<HabitState, "graceMonth" | "graceUsed" | "graceAllowance"> | null,
  now = new Date(),
) {
  const month = dateKey(now).slice(0, 7);
  const same = habit?.graceMonth === month;
  const allowance = same ? graceAllowanceFor(habit) : GRACE_DAYS_PER_MONTH;
  const used = same ? Math.max(0, habit?.graceUsed ?? 0) : 0;
  return {
    allowance,
    used,
    left: Math.max(0, allowance - used),
    prorated: same && allowance !== GRACE_DAYS_PER_MONTH,
  };
}

export type DailyGoal = 1 | 3 | 5 | 10 | null;

export type HabitState = {
  streak: number;
  lastPrayedDate: string | null;
  prayedOnDate: string | null;
  prayedToday: number;
  dailyGoal: DailyGoal;
  reminderEnabled: boolean;
  reminderTime: string;
  reminderFiredOn: string | null;
  /** Evening dove nudge. On by default at 8:00 PM local. */
  nudgeEnabled: boolean;
  nudgeTime: string;
  nudgeFiredOn: string | null;
  dismissedMorning: string | null;
  dismissedLate: string | null;
  dismissedWelcome: string | null;
  dismissedCelebrate: string | null;
  celebratedMilestone: number;
  pending: DovePrompt | null;
  brokenFrom: number;
  bestStreak: number;
  firstToPray: number;
  graceMonth: string | null;
  graceUsed: number;
  /** Grace days available this month. Missing means the normal 5. */
  graceAllowance?: number;
  graceChecked: string | null;
  ribbons: YearRibbon[];
  /** Distinct days prayed. Increases on a new prayed day and never goes down. */
  lifetimeDays?: number;
  /** Grace days ran out and the streak was reset on purpose. */
  graceReset?: boolean;
  /** Streak-reset card is waiting to be dismissed. */
  streakResetOpen?: boolean;
  /** ISO times of today's own prayers, for separate sittings. Cleared on a new date. */
  todayTapDate?: string | null;
  todayTaps?: string[];
  /** Total days the optional goal was met. Goal must be more than 1. Never decreases. */
  goalDays?: number;
  /** Total days with prayers in two or more separate sittings. Never decreases. */
  twiceDays?: number;
  /** Goal of 3 met, and two sittings. Never decreases. */
  goalTwiceDays?: number;
  /** Goal of 5 or 10, and two sittings. Never decreases. */
  fiveTwiceDays?: number;
  goalCreditedOn?: string | null;
  twiceCreditedOn?: string | null;
  goalTwiceCreditedOn?: string | null;
  fiveTwiceCreditedOn?: string | null;
  /** Corner encouragement already earned today. Null after it is dismissed. */
  goalNote?: GoalNote | null;
  /** Local date the corner note was earned. A leftover note does not carry over. */
  goalNoteOn?: string | null;
  /** Greeting or celebration using this person's own name and history. */
  personalNote?: PersonalNote | null;
  personalNoteOn?: string | null;
  /** Partway note already offered today, so dismissing it is final. */
  partwayNoteOn?: string | null;
};

export const MILESTONES = [3, 7, 30, 100] as const;

export function defaultHabit(): HabitState {
  return {
    streak: 0,
    lastPrayedDate: null,
    prayedOnDate: null,
    prayedToday: 0,
    dailyGoal: null,
    reminderEnabled: false,
    reminderTime: "20:00",
    reminderFiredOn: null,
    nudgeEnabled: true,
    nudgeTime: "20:00",
    nudgeFiredOn: null,
    dismissedMorning: null,
    dismissedLate: null,
    dismissedWelcome: null,
    dismissedCelebrate: null,
    celebratedMilestone: 0,
    pending: null,
    brokenFrom: 0,
    bestStreak: 0,
    firstToPray: 0,
    graceMonth: null,
    graceUsed: 0,
    graceChecked: null,
    ribbons: [],
  };
}

export const EVENING_NUDGE_BODY = "The day's almost over — take a moment to pray? 🕊️";

export function nudgeDue(now: Date, time: string): boolean {
  const [hh, mm] = time.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const due = new Date(now);
  due.setHours(hh, mm, 0, 0);
  return now.getTime() >= due.getTime();
}
export function dateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const PRAYED_TODAY_KEY = "prayerx-prayed-today";
const PRAYED_TODAY_COUNT_KEY = "prayerx-prayed-today-count";

/** Remember that today has been prayed. Cleared by the date check at local midnight. */
export function markPrayedToday(now = new Date()) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRAYED_TODAY_KEY, dateKey(now));
  } catch {
    /* ignore quota / private mode */
  }
  window.dispatchEvent(new Event("prayerx-prayed-today"));
}

/** One more prayer today. Same local day as the fill; 0 after local midnight. */
export function bumpPrayedTodayCount(now = new Date()) {
  if (typeof window === "undefined") return;
  const today = dateKey(now);
  try {
    const raw = window.localStorage.getItem(PRAYED_TODAY_COUNT_KEY);
    const saved = raw ? (JSON.parse(raw) as { date?: string; count?: number }) : null;
    const count = saved?.date === today ? Math.max(0, saved.count ?? 0) + 1 : 1;
    window.localStorage.setItem(PRAYED_TODAY_KEY, today);
    window.localStorage.setItem(PRAYED_TODAY_COUNT_KEY, JSON.stringify({ date: today, count }));
  } catch {
    /* ignore quota / private mode */
  }
  window.dispatchEvent(new Event("prayerx-prayed-today"));
}

export function readPrayedToday(now = new Date()) {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PRAYED_TODAY_KEY) === dateKey(now);
  } catch {
    return false;
  }
}

export function readPrayedTodayCount(now = new Date()) {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(PRAYED_TODAY_COUNT_KEY);
    if (!raw) return 0;
    const saved = JSON.parse(raw) as { date?: string; count?: number };
    if (saved?.date !== dateKey(now)) return 0;
    return typeof saved.count === "number" ? saved.count : 0;
  } catch {
    return 0;
  }
}

export function shiftDate(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function prayedCount(habit: HabitState, today: string): number {
  return habit.prayedOnDate === today ? habit.prayedToday : 0;
}

function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, (m2 ?? 1) - 1, d2 ?? 1) - Date.UTC(y1, (m1 ?? 1) - 1, d1 ?? 1)) / 86400000);
}

/** Roll the streak forward for a new calendar day without counting a prayer. */
export function reconcileHabit(habit: HabitState, now = new Date()): HabitState {
  const today = dateKey(now);
  let streak = habit.streak;
  let brokenFrom = habit.brokenFrom;
  const lastPrayedDate = habit.lastPrayedDate;
  let graceMonth = habit.graceMonth ?? null;
  let graceUsed = habit.graceUsed ?? 0;
  let graceAllowance = graceAllowanceFor(habit);
  let graceChecked = habit.graceChecked ?? null;
  let pending = habit.pending;

  if (lastPrayedDate && lastPrayedDate !== today && streak > 0) {
    const missed = daysBetween(lastPrayedDate, today) - 1;
    const key = `${lastPrayedDate}|${today}`;
    if (missed > 0 && graceChecked !== key) {
      const month = today.slice(0, 7);
      if (graceMonth !== month) {
        graceMonth = month;
        graceUsed = 0;
        graceAllowance = GRACE_DAYS_PER_MONTH;
      }
      if (graceUsed + missed <= graceAllowance) {
        graceUsed += missed;
        graceChecked = key;
      } else {
        brokenFrom = streak;
        streak = 0;
        graceChecked = key;
        graceUsed = 0;
        graceAllowance = proratedGraceAllowance(now);
        habit = { ...habit, graceReset: true, streakResetOpen: true };
      }
    }
  }

  const prayedToday = prayedCount(habit, today);
  const prayed = lastPrayedDate === today;

  if (pending === "morning" || pending === "grace") pending = null;

  const keepCelebration =
    pending === "celebrate" || pending === "milestone" || pending === "reminder";
  if (!keepCelebration) {
    const hour = now.getHours();
    if (brokenFrom > 0 && !prayed && habit.dismissedWelcome !== today) {
      pending = "welcome";
    } else if (!prayed && streak > 0 && hour >= 19 && habit.dismissedLate !== today) {
      pending = "late";
    } else if (pending === "welcome" || pending === "late") {
      const still =
        (pending === "welcome" && brokenFrom > 0 && !prayed && habit.dismissedWelcome !== today) ||
        (pending === "late" && !prayed && streak > 0 && habit.dismissedLate !== today);
      if (!still) pending = null;
    }
  }

  return {
    ...habit,
    streak,
    brokenFrom,
    lastPrayedDate,
    prayedToday,
    pending,
    bestStreak: Math.max(habit.bestStreak ?? 0, streak),
    firstToPray: habit.firstToPray ?? 0,
    graceMonth,
    graceUsed,
    graceAllowance,
    graceChecked,
    ribbons: habit.ribbons ?? [],
  };
}

/** Count one "I prayed" tap toward today and the streak. */
export function notePrayed(habit: HabitState, now = new Date()): HabitState {
  const keepCelebration =
    habit.pending === "celebrate" || habit.pending === "milestone";
  const base = reconcileHabit({ ...habit, pending: keepCelebration ? habit.pending : null }, now);
  const today = dateKey(now);
  const already = base.lastPrayedDate === today;
  const priorLifetime = Math.max(base.lifetimeDays ?? 0, base.bestStreak ?? 0, base.streak ?? 0);
  let streak = base.streak;
  let pending: DovePrompt | null = keepCelebration ? habit.pending : null;
  let brokenFrom = base.brokenFrom;

  if (!already) {
    const continued = Boolean(base.lastPrayedDate) && base.streak > 0;
    streak = continued ? base.streak + 1 : 1;
    brokenFrom = 0;
    const hit = MILESTONES.find((n) => n === streak);
    if (hit && base.celebratedMilestone < hit) pending = "milestone";
    else pending = "celebrate";
  }

  return {
    ...base,
    streak,
    brokenFrom,
    lastPrayedDate: today,
    prayedOnDate: today,
    prayedToday: (base.prayedOnDate === today ? base.prayedToday : 0) + 1,
    bestStreak: Math.max(base.bestStreak ?? 0, streak),
    firstToPray: base.firstToPray ?? 0,
    graceMonth: base.graceMonth ?? null,
    graceUsed: base.graceUsed ?? 0,
    graceAllowance: graceAllowanceFor(base),
    graceChecked: base.graceChecked ?? null,
    ribbons: base.ribbons ?? [],
    lifetimeDays: already ? priorLifetime : priorLifetime + 1,
    pending,
  };
}

export function lifetimeDaysCount(habit?: Pick<HabitState, "lifetimeDays" | "bestStreak" | "streak"> | null): number {
  if (!habit) return 0;
  if (typeof habit.lifetimeDays === "number") return habit.lifetimeDays;
  return Math.max(habit.bestStreak ?? 0, habit.streak ?? 0);
}

export function dismissPrompt(habit: HabitState, now = new Date()): HabitState {
  const today = dateKey(now);
  const pending = habit.pending;
  return {
    ...habit,
    pending: null,
    dismissedMorning: pending === "morning" || pending === "reminder" ? today : habit.dismissedMorning,
    dismissedLate: pending === "late" ? today : habit.dismissedLate,
    dismissedWelcome: pending === "welcome" ? today : habit.dismissedWelcome,
    dismissedCelebrate: pending === "celebrate" ? today : habit.dismissedCelebrate,
    celebratedMilestone:
      pending === "milestone" ? Math.max(habit.celebratedMilestone, habit.streak) : habit.celebratedMilestone,
    brokenFrom: pending === "welcome" ? 0 : habit.brokenFrom,
  };
}

export function doveMood(habit: HabitState): DoveMood {
  if (habit.pending === "milestone" || habit.pending === "celebrate" || habit.pending === "grace") return "celebrating";
  if (habit.pending === "welcome") return "missing";
  if (habit.pending === "late" || habit.pending === "reminder" || habit.pending === "nudge") return "encouraging";
  if (habit.pending === "morning") return "happy";
  if (habit.brokenFrom > 0 && habit.lastPrayedDate !== dateKey()) return "missing";
  return "happy";
}

export function doveCopy(habit: HabitState): { title: string; body: string } {
  const n = habit.streak;
  switch (habit.pending) {
    case "milestone":
      if (n >= 100) return { title: "One hundred days", body: "What a gift of faithfulness. The Lord has walked these days with you." };
      if (n >= 30) return { title: "Thirty days", body: "You have made room for God. This quiet faithfulness matters." };
      if (n >= 7) return { title: "A week of prayer", body: "Well done. He has been near each morning you showed up." };
      return { title: "Three days", body: "The Spirit meets you here. Thank you for showing up." };
    case "celebrate":
      return { title: `Day ${n} streak!`, body: "Keep praying." };
    case "grace":
      return { title: "Grace covers you", body: "Grace covers you — your streak is kept" };
    case "late":
      return { title: "Still time today", body: "The day isn’t over. One prayer is enough." };
    case "welcome":
      return {
        title: "Welcome back",
        body: "It's good to see you. Whenever you're ready, let's pray together.",
      };
    case "reminder":
      return { title: "A moment set aside", body: "You asked for a reminder. God is already here." };
    case "nudge":
      return { title: "The day's almost over", body: "Take a moment to pray? 🕊️" };
    default:
      return { title: "A moment with God", body: "Ready to spend a moment with God today?" };
  }
}

export function goalNoteCopy(note: GoalNote): { title: string; body: string } {
  switch (note) {
    case "goal":
      return {
        title: "Goal met",
        body: "You met your daily goal today. Thank you for making time to pray.",
      };
    case "twice":
      return {
        title: "Twice today",
        body: "You came back to pray at another time today. That rhythm is a gift.",
      };
    case "both":
      return {
        title: "Goal and twice a day",
        body: "You met your goal and prayed twice today. Well done. Keep praying.",
      };
  }
}

export function doveFirstName(name?: string | null): string {
  const first = name?.trim().split(/\s+/)[0];
  return first || "friend";
}

export function personalNoteCopy(
  note: PersonalNote,
  name: string,
  habit: Pick<HabitState, "dailyGoal" | "prayedToday" | "streak" | "prayedOnDate">,
  now = new Date(),
): { title: string; body: string } {
  const who = doveFirstName(name);
  if (note === "morning") {
    return {
      title: `Good morning, ${who}`,
      body: "Ready to start your day with a prayer? I'm right here with you.",
    };
  }
  if (note === "welcome") {
    return {
      title: `Welcome back, ${who}`,
      body: "It's good to see you. Whenever you're ready, let's pray together.",
    };
  }
  if (note === "partway") {
    const goal = habit.dailyGoal === 3 || habit.dailyGoal === 5 || habit.dailyGoal === 10 ? habit.dailyGoal : 3;
    const done = habit.prayedOnDate === dateKey(now) ? Math.max(0, habit.prayedToday ?? 0) : 0;
    return {
      title: `Nice, ${who}! ${done} of ${goal} today`,
      body: "You're almost at your daily goal. One more prayer whenever you're ready.",
    };
  }
  const goal = habit.dailyGoal === 3 || habit.dailyGoal === 5 || habit.dailyGoal === 10 ? habit.dailyGoal : 3;
  const streak = habit.streak ?? 0;
  return {
    title: `You did it, ${who}!`,
    body:
      streak <= 1
        ? `That's ${goal} of ${goal} today. I'm so happy for you!`
        : `That's ${goal} of ${goal} today, and ${streak} days in a row. I'm so happy for you!`,
  };
}

/** Morning greeting or a warm welcome. Never a note about missing a goal. */
export function personalDoveNote(habit: HabitState, now = new Date()): HabitState {
  const today = dateKey(now);
  const prayed = habit.lastPrayedDate === today;
  if (habit.personalNote && habit.personalNoteOn === today) {
    if ((habit.personalNote === "morning" || habit.personalNote === "welcome") && prayed) {
      return { ...habit, personalNote: null };
    }
    return habit;
  }
  if (!prayed && (habit.brokenFrom ?? 0) > 0 && habit.dismissedWelcome !== today) {
    return { ...habit, personalNote: "welcome", personalNoteOn: today };
  }
  const hour = now.getHours();
  if (!prayed && hour < 12 && habit.dismissedMorning !== today) {
    return { ...habit, personalNote: "morning", personalNoteOn: today };
  }
  return habit;
}
