import { dateKey, type DailyGoal, type HabitState } from "./dove";

/** A new sitting starts after this gap. A burst of prayers is one time of day. */
const SITTING_GAP_MS = 3 * 60 * 60 * 1000;

export const DAILY_GOAL_CHOICES = [1, 3, 5, 10] as const;

export const DAILY_BADGE_TIERS = [
  { at: 10, name: "Bronze" },
  { at: 50, name: "Sky blue" },
  { at: 100, name: "Sapphire" },
  { at: 200, name: "Gold" },
  { at: 365, name: "Pearl" },
] as const;

export type DailyBadgeTier = (typeof DAILY_BADGE_TIERS)[number];

export function effectiveDailyGoal(goal: DailyGoal | null | undefined): 1 | 3 | 5 | 10 {
  if (goal === 1 || goal === 3 || goal === 5 || goal === 10) return goal;
  return 1;
}

export function prayersToday(habit: HabitState | null | undefined, now = new Date()): number {
  if (!habit || habit.prayedOnDate !== dateKey(now)) return 0;
  return Math.max(0, habit.prayedToday ?? 0);
}

export function separateSittings(taps: readonly string[]): number {
  const times = taps
    .map((iso) => new Date(iso).getTime())
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  if (times.length === 0) return 0;
  let sittings = 1;
  for (let i = 1; i < times.length; i++) {
    if (times[i]! - times[i - 1]! >= SITTING_GAP_MS) sittings += 1;
  }
  return sittings;
}

export function badgeTier(days: number): { current: DailyBadgeTier | null; next: DailyBadgeTier | null } {
  let current: DailyBadgeTier | null = null;
  for (const tier of DAILY_BADGE_TIERS) {
    if (days >= tier.at) current = tier;
  }
  const next = DAILY_BADGE_TIERS.find((tier) => days < tier.at) ?? null;
  return { current, next };
}

/**
 * Record this prayer toward the optional goal badges.
 * Does not change the streak or grace. A missed goal never spends a grace day.
 */
export function creditDailyBadges(habit: HabitState, now = new Date()): HabitState {
  const today = dateKey(now);
  const taps = habit.todayTapDate === today ? [...(habit.todayTaps ?? []), now.toISOString()] : [now.toISOString()];
  const goal = effectiveDailyGoal(habit.dailyGoal);
  const count = taps.length;
  const sittings = separateSittings(taps);
  const hit = count >= goal;
  let goalDays = habit.goalDays ?? 0;
  let twiceDays = habit.twiceDays ?? 0;
  let goalTwiceDays = habit.goalTwiceDays ?? 0;
  let fiveTwiceDays = habit.fiveTwiceDays ?? 0;
  let goalCreditedOn = habit.goalCreditedOn ?? null;
  let twiceCreditedOn = habit.twiceCreditedOn ?? null;
  let goalTwiceCreditedOn = habit.goalTwiceCreditedOn ?? null;
  let fiveTwiceCreditedOn = habit.fiveTwiceCreditedOn ?? null;

  if (goal > 1 && hit && goalCreditedOn !== today) {
    goalDays += 1;
    goalCreditedOn = today;
  }
  if (sittings >= 2 && twiceCreditedOn !== today) {
    twiceDays += 1;
    twiceCreditedOn = today;
  }
  if (goal > 1 && goal < 5 && hit && sittings >= 2 && goalTwiceCreditedOn !== today) {
    goalTwiceDays += 1;
    goalTwiceCreditedOn = today;
  }
  if (goal >= 5 && sittings >= 2 && fiveTwiceCreditedOn !== today) {
    fiveTwiceDays += 1;
    fiveTwiceCreditedOn = today;
  }

  return {
    ...habit,
    todayTapDate: today,
    todayTaps: taps,
    goalDays,
    twiceDays,
    goalTwiceDays,
    fiveTwiceDays,
    goalCreditedOn,
    twiceCreditedOn,
    goalTwiceCreditedOn,
    fiveTwiceCreditedOn,
  };
}

/**
 * One corner note when a goal above 1 is met, a second sitting happens, or both
 * happen on the same prayer. A goal of 1 never qualifies. A miss never notes.
 * Each note is offered once; dismissing it is final for that day.
 */
export function withGoalEncouragement(before: HabitState, after: HabitState, now = new Date()): HabitState {
  const today = dateKey(now);
  const goalNew = before.goalCreditedOn !== today && after.goalCreditedOn === today;
  const twiceNew = before.twiceCreditedOn !== today && after.twiceCreditedOn === today;
  let next = after;
  if (next.personalNote === "morning" || next.personalNote === "welcome") {
    next = { ...next, personalNote: null };
  }
  if (goalNew && twiceNew) {
    return { ...next, goalNote: "both", goalNoteOn: today, personalNote: "didit", personalNoteOn: today };
  }
  if (goalNew) {
    return { ...next, goalNote: "goal", goalNoteOn: today, personalNote: "didit", personalNoteOn: today };
  }
  if (twiceNew) {
    return { ...next, goalNote: "twice", goalNoteOn: today };
  }
  const goal = effectiveDailyGoal(next.dailyGoal);
  const count = next.todayTapDate === today ? (next.todayTaps?.length ?? 0) : 0;
  if (goal > 1 && count > 0 && count === goal - 1 && next.partwayNoteOn !== today && next.personalNote !== "didit") {
    return { ...next, personalNote: "partway", personalNoteOn: today, partwayNoteOn: today };
  }
  return next;
}
