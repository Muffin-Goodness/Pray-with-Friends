import { dateKey } from "./dove";
import type { Prayer } from "./types";

export type DailyCadence = "daily" | "weekly" | "monthly";

export type DailySave = {
  prayerId: string;
  cadence: DailyCadence;
  /** When this cadence started. Weekly/monthly come due on this weekday or day-of-month. */
  anchor: string;
  /** Survives unstarring. Set when the user prays, writes, or picks a cadence. */
  pinned: boolean;
};

export function isCadenceDue(cadence: DailyCadence, anchor: string, now = new Date()): boolean {
  if (cadence === "daily") return true;
  const start = new Date(anchor);
  if (Number.isNaN(start.getTime())) return false;
  if (cadence === "weekly") return now.getDay() === start.getDay();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return now.getDate() === Math.min(start.getDate(), last);
}

export function seedDailySaves(
  starredIds: readonly string[],
  prayedIds: readonly string[],
  prayers: readonly Prayer[],
  meId: string,
  anchor = new Date().toISOString(),
): DailySave[] {
  const map = new Map<string, DailySave>();
  const put = (prayerId: string, pinned: boolean) => {
    const prev = map.get(prayerId);
    if (prev) {
      if (pinned) prev.pinned = true;
      return;
    }
    map.set(prayerId, { prayerId, cadence: "daily", anchor, pinned });
  };
  for (const id of starredIds) put(id, false);
  for (const id of prayedIds) put(id, true);
  for (const prayer of prayers) {
    if (prayer.authorId === meId && !prayer.replyToId && !prayer.liftOfId) put(prayer.id, true);
  }
  return [...map.values()];
}

function isRoomPrayer(prayer: Prayer | undefined, reported: Set<string>): prayer is Prayer {
  return Boolean(prayer && !prayer.replyToId && !prayer.liftOfId && prayer.text?.trim() && !reported.has(prayer.id));
}

/** Prayers due in the room today: starred, prayed, or written, minus ones removed. */
export function dailyRoomQueue(
  prayers: readonly Prayer[],
  starredIds: readonly string[],
  saves: readonly DailySave[],
  hiddenIds: readonly string[],
  reportedIds: readonly string[] = [],
  now = new Date(),
): Prayer[] {
  const reported = new Set(reportedIds);
  const hidden = new Set(hiddenIds);
  const saveById = new Map(saves.map((s) => [s.prayerId, s]));
  const ids: string[] = [];
  const push = (id: string) => {
    if (hidden.has(id) || ids.includes(id)) return;
    const save = saveById.get(id);
    if (save) {
      if (!isCadenceDue(save.cadence, save.anchor, now)) return;
    } else if (!starredIds.includes(id)) {
      return;
    }
    ids.push(id);
  };
  for (const id of starredIds) push(id);
  for (const save of saves) push(save.prayerId);
  return ids
    .map((id) => prayers.find((p) => p.id === id))
    .filter((p): p is Prayer => isRoomPrayer(p, reported))
    .sort((a, b) => b.prayedCount - a.prayedCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/** Whether this prayer is on today's Daily list (same rules as the Daily page). */
export function isOnDailyList(
  prayer: Prayer | undefined,
  starredIds: readonly string[],
  saves: readonly DailySave[],
  hiddenIds: readonly string[],
  reportedIds: readonly string[] = [],
  now = new Date(),
): boolean {
  if (!prayer || prayer.replyToId || prayer.liftOfId || !prayer.text?.trim()) return false;
  if (hiddenIds.includes(prayer.id) || reportedIds.includes(prayer.id)) return false;
  const save = saves.find((s) => s.prayerId === prayer.id);
  if (save) return isCadenceDue(save.cadence, save.anchor, now);
  return starredIds.includes(prayer.id);
}

/** True while a prayer due today has not been prayed by this person yet today. */
export function hasUnfinishedDaily(
  prayers: readonly Prayer[],
  starredIds: readonly string[],
  saves: readonly DailySave[],
  hiddenIds: readonly string[],
  reportedIds: readonly string[],
  userId: string,
  now = new Date(),
): boolean {
  const today = dateKey(now);
  return dailyRoomQueue(prayers, starredIds, saves, hiddenIds, reportedIds, now).some((prayer) => {
    const at = prayer.prayedAt?.[userId];
    if (!at) return true;
    const when = new Date(at);
    if (Number.isNaN(when.getTime())) return true;
    return dateKey(when) !== today;
  });
}

export function savedPrayerIds(starredIds: readonly string[], saves: readonly DailySave[]): string[] {
  return [...new Set([...starredIds, ...saves.map((s) => s.prayerId)])];
}
