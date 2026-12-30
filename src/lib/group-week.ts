import type { Prayer, PrayerChain } from "./types";

export function previewFlag(name: string) {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get(name) === "1";
}

export function weekKey(now = new Date()) {
  const date = new Date(now);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isSunday(now = new Date()) {
  return now.getDay() === 0;
}

export function sameMonthDay(iso: string, other: Date) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return date.getMonth() === other.getMonth() && date.getDate() === other.getDate();
}

export function answeredStamp(prayer: Pick<Prayer, "answered" | "answeredAt" | "updates">): string | null {
  if (!prayer.answered) return null;
  if (prayer.answeredAt) return prayer.answeredAt;
  const marked = prayer.updates?.find((item) => item.marksAnswered);
  return marked?.createdAt ?? null;
}

export function inGroup(prayer: Pick<Prayer, "communityId" | "groupIds" | "visibility">, groupId: string) {
  if (prayer.groupIds?.includes(groupId)) return true;
  return prayer.visibility === "group" && prayer.communityId === groupId;
}

export function summarizeWeek(prayers: readonly Prayer[], groupId: string, groupName: string, now = new Date()) {
  const start = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const mine = prayers.filter((p) => !p.replyToId && !p.liftOfId && inGroup(p, groupId));
  const fresh = (iso?: string) => {
    if (!iso) return false;
    const at = new Date(iso).getTime();
    return !Number.isNaN(at) && at >= start && at <= now.getTime() + 60_000;
  };
  const requests = mine.filter((p) => fresh(p.createdAt)).length;
  const updates = mine.reduce((sum, p) => sum + (p.updates?.filter((item) => fresh(item.createdAt)).length ?? 0), 0);
  const answered = mine.filter((p) => fresh(answeredStamp(p) ?? undefined)).length;
  const bit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return {
    requests,
    updates,
    answered,
    line: `${groupName}: ${bit(requests, "new request")}, ${bit(updates, "update")}, ${bit(answered, "answered prayer")}.`,
  };
}

export function chainOnDate(chain: PrayerChain, today: string) {
  return chain.date === "today" || chain.date === today;
}

export function localDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hourLabel(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "AM" : "PM";
  const num = h % 12 === 0 ? 12 : h % 12;
  return `${num} ${suffix}`;
}

export const DINNER_PROMPT =
  "This week at dinner: name one person you are thankful for, and pray for the person who seems tired.";
