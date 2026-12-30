import type { Prayer } from "./types";

/** A tap counts as "praying now" for this long. */
export const PRAYING_NOW_MS = 3 * 60 * 1000;

/** Always-on demo so a visible prayer shows the live line. Not stored on the prayer. */
export const DEMO_PRAYING_NOW: Record<string, readonly string[]> = {
  p_urgent_hannah: ["u_miriam", "u_eli", "u_james"],
};

export function prayingNowIds(
  prayer: Pick<Prayer, "id" | "prayedAt">,
  live: Record<string, number> | undefined,
  now = Date.now(),
): string[] {
  const ids = new Set<string>(DEMO_PRAYING_NOW[prayer.id] ?? []);
  if (live) {
    for (const [userId, at] of Object.entries(live)) {
      if (now - at < PRAYING_NOW_MS) ids.add(userId);
    }
  }
  if (prayer.prayedAt) {
    for (const [userId, iso] of Object.entries(prayer.prayedAt)) {
      const at = new Date(iso).getTime();
      if (!Number.isNaN(at) && now - at < PRAYING_NOW_MS) ids.add(userId);
    }
  }
  return [...ids];
}

export function prayingNowLabel(count: number): string | null {
  if (count <= 0) return null;
  if (count === 1) return "1 person is praying for this now";
  return `${count} people are praying for this now`;
}
