import { viewerCanSeeChurch } from "./churches";
import { CHURCH_ID } from "./seed";
import { isGroupMember, membershipsNow } from "./group-access";
import { isHiddenId } from "./hidden";
import { isSealedGroup } from "./prayer-warriors";
import type { Follow, Prayer, User } from "./types";

export const COMMENT_HINT =
  "Comments when you follow each other or share a church/group";

export const PUBLIC_COMMENTS_OFF = "Comments are off for public prayers";

export function isMutualFollow(a: string, b: string, follows: readonly Follow[]): boolean {
  const aFollowsB = follows.some((f) => f.followerId === a && f.followeeId === b);
  const bFollowsA = follows.some((f) => f.followerId === b && f.followeeId === a);
  return aFollowsB && bFollowsA;
}

export function shareChurchOrGroup(
  meId: string,
  authorId: string,
  myGroupIds: string[],
): boolean {
  if (isGroupMember("church", meId) && isGroupMember("church", authorId)) return true;
  const myChurch = CHURCH_ID[meId];
  const theirChurch = CHURCH_ID[authorId];
  if (myChurch && theirChurch && myChurch === theirChurch && myChurch !== "ch_outpost") return true;
  for (const [id, members] of Object.entries(membershipsNow())) {
    if (id === "church" || isSealedGroup(id)) continue;
    const them = members.includes(authorId);
    const me = members.includes(meId);
    if (them && me) return true;
  }
  return false;
}

/** People in a group, matching the list on the group page (hidden users stay out). */
export function groupMembers(groupId: string, users: readonly User[], memberIds: readonly string[]): User[] {
  const ids = new Set(memberIds);
  const sealed = isSealedGroup(groupId);
  return users
    .filter((u) => ids.has(u.id) && (!isHiddenId(u.id) || (sealed && u.id === "u_brandon")))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function memberCountLabel(count: number) {
  return `${count} ${count === 1 ? "member" : "members"}`;
}
export function prayerGroupIds(
  prayer: Pick<Prayer, "visibility" | "communityId" | "groupIds">,
): string[] {
  const ids = [...(prayer.groupIds ?? [])];
  if (prayer.visibility === "group" && prayer.communityId && !ids.includes(prayer.communityId)) {
    ids.unshift(prayer.communityId);
  }
  return ids;
}

export function prayerIncludesPublic(prayer: Pick<Prayer, "visibility" | "alsoPublic">): boolean {
  return prayer.visibility === "public" || Boolean(prayer.alsoPublic);
}

/** Public, group, and church prayers can be boosted. Private prayers cannot. */
export function canBoostPrayer(
  prayer: Pick<Prayer, "visibility" | "replyToId" | "liftOfId"> | null | undefined,
): boolean {
  if (!prayer || prayer.replyToId || prayer.liftOfId) return false;
  return prayer.visibility !== "private";
}

/**
 * Public boosts stay visible as they are today.
 * A group boost is visible only to members of that group, and a church boost
 * only to that church, never on a public/discover view.
 */
export function viewerSeesBoost(
  prayer: Pick<Prayer, "visibility" | "communityId" | "groupIds" | "authorId">,
  meId: string,
  joined: readonly string[],
  asPublic = false,
): boolean {
  if (prayer.visibility === "public") return true;
  if (prayer.visibility === "private") return false;
  if (asPublic) return false;
  return sharesPrayerGroup(meId, prayer, joined);
}
export function sharesPrayerGroup(
  meId: string,
  prayer: Pick<Prayer, "visibility" | "communityId" | "groupIds" | "authorId">,
  joined: readonly string[],
): boolean {
  if (prayer.visibility === "group") {
    return prayerGroupIds(prayer).some((id) => isGroupMember(id, meId));
  }
  if (prayer.visibility === "church") return viewerCanSeeChurch(prayer, meId);
  return false;
}

/** Public prayers: the author always can. Otherwise Everyone, or mutual follows only. */
export function canCommentOnPublicPrayer(
  meId: string,
  authorId: string,
  follows: readonly Follow[],
  policy: "everyone" | "mutual" = "mutual",
): boolean {
  if (meId === authorId) return true;
  if (policy === "everyone") return true;
  return isMutualFollow(meId, authorId, follows);
}

/** Group and church comments stay members-only. Public comments require a mutual follow. */
export function canCommentOnPrayer(
  meId: string,
  prayer: Pick<Prayer, "visibility" | "communityId" | "groupIds" | "authorId">,
  joined: readonly string[],
  follows: readonly Follow[] = [],
  policy: "everyone" | "mutual" = "mutual",
): boolean {
  if (prayer.visibility === "public") return canCommentOnPublicPrayer(meId, prayer.authorId, follows, policy);
  if (prayer.visibility === "private") return meId === prayer.authorId;
  return sharesPrayerGroup(meId, prayer, joined);
}

export function canCommentOn(
  meId: string,
  authorId: string,
  follows: Follow[],
  myGroupIds: string[],
): boolean {
  if (meId === authorId) return true;
  return isMutualFollow(meId, authorId, follows) || shareChurchOrGroup(meId, authorId, myGroupIds);
}
