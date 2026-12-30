export type RibbonTier = "blue" | "bronze" | "silver" | "gold" | "purple";

export type YearRibbon = {
  year: number;
  tier: RibbonTier;
  detail: string;
};

export const STREAK_MARKS = [30, 50, 100, 150, 200, 250, 300, 365, 500, 750, 1000] as const;

export const RIBBON_RANK: Record<RibbonTier, number> = {
  blue: 1,
  bronze: 2,
  silver: 3,
  gold: 4,
  purple: 5,
};

export function floorStreakMark(streak: number): number | null {
  let mark: number | null = null;
  for (const n of STREAK_MARKS) {
    if (streak >= n) mark = n;
  }
  return mark;
}

export function streakTitle(best: number): "Faithful" | "Devoted" | null {
  if (best >= 100) return "Devoted";
  if (best >= 30) return "Faithful";
  return null;
}

export function lockedTitles(best: number): { name: string; at: number }[] {
  const locked: { name: string; at: number }[] = [];
  if (best < 30) locked.push({ name: "Faithful", at: 30 });
  if (best < 100) locked.push({ name: "Devoted", at: 100 });
  return locked;
}

export function ribbonTierFor(opts: { streak: number; prayers: number; firstToPray: number }): RibbonTier | null {
  if (opts.streak >= 1000 || opts.firstToPray >= 100) return "purple";
  if (opts.streak >= 365 || opts.prayers >= 1000) return "gold";
  if (opts.streak >= 100 || opts.prayers >= 500) return "silver";
  if (opts.streak >= 30 || opts.prayers >= 100) return "bronze";
  if (opts.streak >= 1 || opts.prayers >= 1) return "blue";
  return null;
}

export function ribbonDetail(tier: RibbonTier): string {
  if (tier === "purple") return "1,000-day streak or Gold Dove";
  if (tier === "gold") return "365-day streak or 1,000 prayers";
  if (tier === "silver") return "Devoted · 100-day streak or 500 prayers";
  if (tier === "bronze") return "30-day streak or 100 prayers";
  return "First milestone";
}

export function upgradeYearRibbon<T extends { streak: number; firstToPray: number; ribbons?: YearRibbon[] }>(
  habit: T,
  prayers: number,
  now = new Date(),
): { habit: T; unlocked: RibbonTier | null } {
  const tier = ribbonTierFor({ streak: habit.streak, prayers, firstToPray: habit.firstToPray ?? 0 });
  if (!tier) return { habit, unlocked: null };
  const year = now.getFullYear();
  const ribbons = habit.ribbons ?? [];
  const prev = ribbons.find((r) => r.year === year);
  if (prev && RIBBON_RANK[prev.tier] >= RIBBON_RANK[tier]) return { habit, unlocked: null };
  const next = { year, tier, detail: ribbonDetail(tier) };
  const updated = prev ? ribbons.map((r) => (r.year === year ? next : r)) : [...ribbons, next];
  return { habit: { ...habit, ribbons: updated }, unlocked: tier };
}
