import { viewerCanSeeChurch } from "./churches";
import { isGroupMember } from "./group-access";
import { isHiddenId } from "./hidden";
import { prayerGroupIds } from "./social";
import { isViewerReady } from "./viewer-ready";
import type { Prayer } from "./types";

export type TopPeriod = "today" | "week";

export type PrayMark = {
  prayerId: string;
  at: string;
};

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
  return h;
}

function startOfToday(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function startOfWeek(now: Date): number {
  return startOfToday(now) - 6 * 24 * 60 * 60 * 1000;
}

/** Baseline (pre-session) counts are spread into today and the last 7 days so the list is not empty. */
function seededSplit(id: string, baseline: number): { today: number; week: number } {
  if (baseline <= 0) return { today: 0, week: 0 };
  const today = Math.min(baseline, Math.max(1, Math.round(baseline * (0.08 + (hashId(id) % 17) / 100))));
  return { today, week: baseline };
}

export function periodPrayCount(
  prayer: Prayer,
  marks: readonly PrayMark[],
  period: TopPeriod,
  now = new Date(),
): number {
  const mine = marks.filter((m) => m.prayerId === prayer.id);
  const baseline = Math.max(0, prayer.prayedCount - mine.length);
  const seeded = seededSplit(prayer.id, baseline);
  const from = period === "today" ? startOfToday(now) : startOfWeek(now);
  const live = mine.filter((m) => new Date(m.at).getTime() >= from).length;
  return (period === "today" ? seeded.today : seeded.week) + live;
}

export function viewerCanSeePrayer(
  prayer: Prayer,
  meId: string,
  joinedCommunityIds: readonly string[],
): boolean {
  const worldReadable = prayer.visibility === "public" || Boolean(prayer.alsoPublic);
  // Before the viewer is known, only prayers that are public to everyone may render.
  if (!isViewerReady()) return worldReadable;
  if (worldReadable) return true;
  if (prayer.visibility === "private") return prayer.authorId === meId;
  if (prayer.visibility === "group") {
    return prayerGroupIds(prayer).some((id) => isGroupMember(id, meId));
  }
  if (prayer.visibility === "church") return viewerCanSeeChurch(prayer, meId);
  return false;
}

export function topPrayers(
  prayers: Prayer[],
  marks: readonly PrayMark[],
  opts: {
    meId: string;
    joinedCommunityIds: readonly string[];
    reportedIds: readonly string[];
    period: TopPeriod;
    limit: number;
    answeredOnly?: boolean;
    now?: Date;
  },
): { prayer: Prayer; count: number }[] {
  const reported = new Set(opts.reportedIds);
  const ranked = prayers
    .filter(
      (p) =>
        !p.replyToId &&
        !p.liftOfId &&
        !reported.has(p.id) &&
        !isHiddenId(p.authorId) &&
        (!opts.answeredOnly || p.answered) &&
        viewerCanSeePrayer(p, opts.meId, opts.joinedCommunityIds),
    )
    .map((prayer) => ({
      prayer,
      count: periodPrayCount(prayer, marks, opts.period, opts.now),
    }))
    .filter((row) => row.count > 0)
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return new Date(b.prayer.createdAt).getTime() - new Date(a.prayer.createdAt).getTime();
    });
  return ranked.slice(0, opts.limit);
}

export function addPrayMark(marks: readonly PrayMark[], prayerId: string, at = new Date().toISOString()): PrayMark[] {
  return [...marks, { prayerId, at }];
}

export function dropLatestPrayMark(marks: readonly PrayMark[], prayerId: string): PrayMark[] {
  for (let i = marks.length - 1; i >= 0; i--) {
    if (marks[i]?.prayerId === prayerId) return marks.filter((_, idx) => idx !== i);
  }
  return [...marks];
}
