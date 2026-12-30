import { isGroupMember, membershipsNow } from "./group-access";
import { CHURCH_ID, USER_GROUPS } from "./seed";
import type { Community } from "./types";

/** Built-in congregation labels. A saved group profile name wins over these. */
export const CHURCH_LABELS: Record<string, string> = {
  ch_outpost: "Outpost Chapel",
  ch_chicago: "Chicago Church",
  ch_boston: "Boston Church",
  ch_houston: "Houston Church",
  ch_atlanta: "Atlanta Church",
  ch_notredame: "Campus Church",
  ch_austin: "Austin Church",
  ch_phoenix: "Phoenix Church",
  ch_portland: "Portland Church",
  ch_wheaton: "Wheaton Church",
};

export type ChurchOption = { id: string; name: string };

type ProfileMap = Record<string, { name?: string } | undefined> | undefined;

/** Outpost Chapel is the group id "church", not ch_outpost. */
export const OUTPOST_CHURCH_ID = "church";

function savedName(profiles: ProfileMap, id: string) {
  return profiles?.[id]?.name?.trim() || "";
}

export function churchDisplayName(id: string, communities: readonly Community[], profiles?: ProfileMap): string {
  if (id === OUTPOST_CHURCH_ID || id === "ch_outpost") {
    return savedName(profiles, OUTPOST_CHURCH_ID) || savedName(profiles, "ch_outpost") || "Outpost Chapel";
  }
  const renamed = savedName(profiles, id);
  if (renamed) return renamed;
  if (CHURCH_LABELS[id]) return CHURCH_LABELS[id];
  return communities.find((c) => c.id === id)?.name || "Church";
}

function listed(memberships: Record<string, string[]>, id: string, userId: string) {
  if (Object.prototype.hasOwnProperty.call(memberships, id)) {
    return (memberships[id] ?? []).includes(userId);
  }
  if (id === OUTPOST_CHURCH_ID) return CHURCH_ID[userId] === "ch_outpost";
  return (USER_GROUPS[userId] ?? []).includes(id);
}

/**
 * Churches this person can post to: Outpost when they are a member, their
 * primary congregation, and every joined community whose kind is church.
 * Names follow a leader rename. No generic "Church" row when the list is empty.
 */
export function churchesForUser(
  userId: string,
  communities: readonly Community[],
  profiles: ProfileMap,
  memberships: Record<string, string[]>,
): ChurchOption[] {
  const out: ChurchOption[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push({ id, name: churchDisplayName(id, communities, profiles) });
  };
  if (listed(memberships, OUTPOST_CHURCH_ID, userId)) push(OUTPOST_CHURCH_ID);
  const primary = CHURCH_ID[userId];
  if (primary && primary !== "ch_outpost") push(primary);
  for (const community of communities) {
    if (community.kind !== "church") continue;
    if (community.id === OUTPOST_CHURCH_ID) continue;
    if (!listed(memberships, community.id, userId)) continue;
    push(community.id);
  }
  return out;
}

export function viewerChurches(
  userId: string,
  communities: readonly Community[],
  profiles?: ProfileMap,
): ChurchOption[] {
  return churchesForUser(userId, communities, profiles, membershipsNow());
}

/** Church id stored on a prayer, or the author's congregation for older posts. */
export function resolvedChurchId(prayer: { communityId?: string; authorId: string; visibility?: string }): string {
  const stored = prayer.communityId;
  if (prayer.visibility === "church" && stored) {
    if (stored === OUTPOST_CHURCH_ID || stored === "ch_outpost") return OUTPOST_CHURCH_ID;
    return stored;
  }
  const authorChurch = CHURCH_ID[prayer.authorId];
  if (!authorChurch || authorChurch === "ch_outpost") return OUTPOST_CHURCH_ID;
  return authorChurch;
}

export function churchNameForPrayer(
  prayer: { communityId?: string; authorId: string; visibility?: string },
  communities: readonly Community[],
  profiles?: ProfileMap,
): string {
  return churchDisplayName(resolvedChurchId(prayer), communities, profiles);
}

/**
 * Church prayers with a saved church stay with that church.
 * Older church prayers (no church id) keep the previous congregation rule.
 */
export function viewerCanSeeChurch(
  prayer: { communityId?: string; authorId: string },
  meId: string,
): boolean {
  const stored = prayer.communityId;
  if (stored === OUTPOST_CHURCH_ID || stored === "ch_outpost") return isGroupMember(OUTPOST_CHURCH_ID, meId);
  if (stored && (CHURCH_LABELS[stored] || stored.startsWith("ch_"))) {
    return CHURCH_ID[meId] === stored || isGroupMember(stored, meId);
  }
  if (stored) return isGroupMember(stored, meId);
  const authorChurch = CHURCH_ID[prayer.authorId];
  if (!authorChurch || authorChurch === "ch_outpost") return isGroupMember(OUTPOST_CHURCH_ID, meId);
  return CHURCH_ID[meId] === authorChurch;
}
