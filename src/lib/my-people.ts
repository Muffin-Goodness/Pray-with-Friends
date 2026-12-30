import { UNSEEN_BASELINE } from "./seed";
import { isGroupMember } from "./group-access";
import { isHiddenId } from "./hidden";
import { prayerGroupIds, prayerIncludesPublic, sharesPrayerGroup } from "./social";
import type { Boost, Prayer, SeenAt } from "./types";

export function seenStamp(seen: SeenAt | undefined, scope: "home" | string): string {
  if (!seen) return UNSEEN_BASELINE;
  if (scope === "home") return seen.home || UNSEEN_BASELINE;
  return seen.groups[scope] || UNSEEN_BASELINE;
}

export function isUrgentLive(prayer: Prayer, muted: readonly string[], now = Date.now()): boolean {
  if (!prayer.urgentUntil || muted.includes(prayer.authorId)) return false;
  return new Date(prayer.urgentUntil).getTime() > now;
}

export function inMyPeople(
  prayer: Prayer,
  me: string,
  joined: readonly string[],
  following: ReadonlySet<string>,
  boosts: readonly Boost[],
): boolean {
  if (prayer.authorId === me) return true;
  if (prayer.visibility === "church" && sharesPrayerGroup(me, prayer, joined)) return true;
  if (prayer.visibility === "group" && prayerGroupIds(prayer).some((id) => isGroupMember(id, me))) return true;
  if (
    following.has(prayer.authorId) &&
    (prayer.visibility === "public" || prayerIncludesPublic(prayer))
  ) {
    return true;
  }
  return boosts.some(
    (b) => b.prayerId === prayer.id && following.has(b.userId) && prayer.visibility === "public",
  );
}

/** Live urgent prayers stay pinned, then newest first. */
export function rankFeed<T extends Prayer>(items: readonly T[], muted: readonly string[], now = Date.now()): T[] {
  return [...items].sort((a, b) => {
    const pin = Number(isUrgentLive(b, muted, now)) - Number(isUrgentLive(a, muted, now));
    if (pin !== 0) return pin;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function unseenInScope(
  prayers: readonly Prayer[],
  scope: "home" | string,
  me: string,
  joined: readonly string[],
  following: ReadonlySet<string>,
  boosts: readonly Boost[],
  seen: SeenAt | undefined,
  reported: readonly string[],
): boolean {
  const after = new Date(seenStamp(seen, scope)).getTime();
  return prayers.some((p) => {
    if (p.replyToId || p.liftOfId || reported.includes(p.id) || isHiddenId(p.authorId)) return false;
    if (new Date(p.createdAt).getTime() <= after) return false;
    if (scope === "home") return inMyPeople(p, me, joined, following, boosts);
    if (scope === "church") {
      return (p.visibility === "church" && sharesPrayerGroup(me, p, joined)) || prayerGroupIds(p).includes("church");
    }
    return prayerGroupIds(p).includes(scope);
  });
}

/** How many new posts a group has since it was last opened. */
export function unseenCountInGroup(
  prayers: readonly Prayer[],
  groupId: string,
  seen: SeenAt | undefined,
  reported: readonly string[],
): number {
  const after = new Date(seenStamp(seen, groupId)).getTime();
  return prayers.filter((p) => {
    if (p.replyToId || p.liftOfId || reported.includes(p.id) || isHiddenId(p.authorId)) return false;
    if (new Date(p.createdAt).getTime() <= after) return false;
    if (groupId === "church") return p.visibility === "church" || prayerGroupIds(p).includes("church");
    return prayerGroupIds(p).includes(groupId);
  }).length;
}
