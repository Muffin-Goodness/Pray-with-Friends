import type { RibbonTier } from "./honors";
import type { Prayer } from "./types";

export type WarriorTier = "none" | "silver" | "gold" | "crown";

export const TRACKED_GROUPS = [
  { id: "church", name: "Church" },
  { id: "c_family", name: "Family" },
  { id: "c_life", name: "Life" },
  { id: "c_mens", name: "Men’s" },
] as const;

export function warriorTier(prayersOffered: number): WarriorTier {
  if (prayersOffered >= 1000) return "crown";
  if (prayersOffered >= 500) return "gold";
  if (prayersOffered >= 100) return "silver";
  return "none";
}

export function nextWarriorTier(count: number): { next: Exclude<WarriorTier, "none">; at: number } | null {
  if (count < 100) return { next: "silver", at: 100 };
  if (count < 500) return { next: "gold", at: 500 };
  if (count < 1000) return { next: "crown", at: 1000 };
  return null;
}

export function warriorLabel(tier: Exclude<WarriorTier, "none">) {
  if (tier === "crown") return "Gold crown";
  if (tier === "gold") return "Gold star";
  return "Silver star";
}

/** Groups among Church, Family, Life, and Men’s that this person has prayed for. */
export function groupsPrayed(prayers: readonly Prayer[], prayedIds: readonly string[]): string[] {
  const found = new Set<string>();
  for (const id of prayedIds) {
    const prayer = prayers.find((p) => p.id === id);
    if (!prayer || prayer.replyToId || prayer.liftOfId) continue;
    if (prayer.visibility === "church") found.add("church");
    if (prayer.visibility === "group" && prayer.communityId && TRACKED_GROUPS.some((g) => g.id === prayer.communityId)) {
      found.add(prayer.communityId);
    }
  }
  return TRACKED_GROUPS.filter((g) => found.has(g.id)).map((g) => g.id);
}

const PRAYER_BADGE_MARKS = [1, 5, 10, 25, 50, 75, 100, 150, 250, 500, 750, 1000] as const;

/** Ladder of prayer-count badges. After 1,000 the next badge is every 500. */
export function prayerBadgeMarks(count: number): number[] {
  const marks: number[] = [...PRAYER_BADGE_MARKS];
  let n = 1500;
  while (n <= count) {
    marks.push(n);
    n += 500;
  }
  if (count >= 1000) marks.push(n);
  return marks;
}

/** Current badge is the highest mark reached. The next mark replaces it. */
export function milestoneSteps(count: number) {
  const marks = prayerBadgeMarks(count);
  const earned = marks.filter((n) => count >= n);
  const current = earned.length ? earned[earned.length - 1]! : null;
  const next = marks.find((n) => n > count) ?? null;
  return { marks, earned, current, next };
}

export const ANSWERED_TIERS = [
  { at: 10, name: "Witness", celebrate: "blue" },
  { at: 25, name: "Faithful Witness", celebrate: "blue" },
  { at: 50, name: "Bronze Dove", celebrate: "bronze" },
  { at: 100, name: "Silver Dove", celebrate: "silver" },
  { at: 250, name: "Gold Dove", celebrate: "gold" },
] as const satisfies readonly { at: number; name: string; celebrate: RibbonTier }[];

function isRequest(prayer: Prayer) {
  return !prayer.replyToId && !prayer.liftOfId;
}

function userPrayedFor(prayer: Prayer, userId: string, prayedIds: ReadonlySet<string>) {
  return prayedIds.has(prayer.id) || (prayer.prayedBy?.[userId] ?? 0) > 0;
}

/** Distinct requests this person prayed for, and how many of those are marked answered. */
export function answeredWitnessStats(
  prayers: readonly Prayer[],
  userId: string,
  prayedIds: readonly string[],
) {
  const mine = new Set(prayedIds);
  const requests = prayers.filter((p) => isRequest(p) && userPrayedFor(p, userId, mine));
  const answered = requests.filter((p) => p.answered).length;
  const prayedFor = requests.length;
  const pct = prayedFor === 0 ? 0 : Math.round((answered / prayedFor) * 100);
  return { prayedFor, answered, pct };
}

export function answeredTierAt(count: number) {
  let index = -1;
  for (let i = 0; i < ANSWERED_TIERS.length; i++) {
    if (count >= ANSWERED_TIERS[i].at) index = i;
  }
  const current = index >= 0 ? ANSWERED_TIERS[index] : null;
  const next = ANSWERED_TIERS[index + 1] ?? null;
  return { index, current, next };
}
