import type { Follow, Prayer } from "./types";
import { viewerCanSeePrayer } from "./top-prayers";
import { CHURCH_ID, USER_GROUPS } from "./seed";
import { isHiddenId } from "./hidden";
import { isSealedGroup } from "./prayer-warriors";

export type FiveMoreContext = {
  meId: string;
  myGroupIds: readonly string[];
  starredIds: readonly string[];
  reportedIds?: readonly string[];
  followingIds?: readonly string[];
  follows?: readonly Follow[];
  prayedIds?: readonly string[];
};

function isTopLevel(prayer: Prayer) {
  return !prayer.replyToId && !prayer.liftOfId;
}

function hasPrayed(prayer: Prayer, me: string, prayed: Set<string>) {
  return prayed.has(prayer.id) || (prayer.prayedBy?.[me] ?? 0) > 0;
}

function newestFirst(a: Prayer, b: Prayer) {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

function shareChurchOrGroup(me: string, author: string, myGroups: readonly string[]) {
  const mine = CHURCH_ID[me];
  const theirs = CHURCH_ID[author];
  if (mine && theirs && mine === theirs) return true;
  return (USER_GROUPS[author] ?? []).some((id) => myGroups.includes(id) && !isSealedGroup(id));
}

export function nextFiveMore(
  prayers: Prayer[],
  excludeIds: readonly string[],
  ctx: FiveMoreContext,
  limit = 5,
): Prayer[] {
  const blocked = new Set([...excludeIds, ...ctx.starredIds, ...(ctx.reportedIds ?? [])]);
  const prayed = new Set(ctx.prayedIds ?? []);
  const following = new Set(ctx.followingIds ?? []);
  const follows = ctx.follows ?? [];
  const friendIds = new Set<string>();
  for (const id of following) {
    for (const edge of follows) {
      if (edge.followerId === id) friendIds.add(edge.followeeId);
    }
  }

  const pool = prayers.filter((p) => {
    if (!isTopLevel(p) || p.authorId === ctx.meId || blocked.has(p.id) || isHiddenId(p.authorId)) return false;
    if (hasPrayed(p, ctx.meId, prayed)) return false;
    return viewerCanSeePrayer(p, ctx.meId, ctx.myGroupIds);
  });

  const picked = new Set<string>();
  const out: Prayer[] = [];
  const take = (list: Prayer[]) => {
    for (const prayer of [...list].sort(newestFirst)) {
      if (out.length >= limit) return;
      if (picked.has(prayer.id)) continue;
      picked.add(prayer.id);
      out.push(prayer);
    }
  };

  const knows = (authorId: string) =>
    following.has(authorId) || shareChurchOrGroup(ctx.meId, authorId, ctx.myGroupIds);

  take(pool.filter((p) => following.has(p.authorId)));
  if (out.length < limit) take(pool.filter((p) => knows(p.authorId)));
  if (out.length < limit) take(pool.filter((p) => friendIds.has(p.authorId)));
  if (out.length < limit) take(pool);
  return out;
}
