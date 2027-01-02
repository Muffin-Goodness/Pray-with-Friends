import type { Prayer, User } from "./types";
import { isGroupMember } from "./group-access";
import { isSealedGroup } from "./prayer-warriors";
import { isViewerReady } from "./viewer-ready";

/** Users kept in saved data but omitted from the visible UI. */
export const HIDDEN_USER_IDS = [] as const;

const REMOVED_IDS = new Set(["u_brandon", "u_anatoly"]);
const REMOVED_HANDLES = new Set(["blakebennett", "brandonbiggs", "anatoly"]);

export function isHiddenId(id?: string | null) {
  return !!id && ((HIDDEN_USER_IDS as readonly string[]).includes(id) || REMOVED_IDS.has(id));
}

export function isHiddenUser(user?: Pick<User, "id" | "hidden" | "handle"> | null) {
  if (!user) return false;
  return !user || user.hidden === true || isHiddenId(user?.id) || REMOVED_HANDLES.has((user?.handle ?? "").toLowerCase());
}

/** Brandon is visible only to a member, and only on a sealed group prayer, after the viewer is known. */
export function brandonVisibleOnPrayer(
  authorId: string | undefined,
  prayer: Pick<Prayer, "visibility" | "alsoPublic" | "communityId" | "groupIds"> | null | undefined,
  viewerId: string,
) {
  if (!isViewerReady()) return false;
  if (authorId !== "u_brandon" || !prayer) return false;
  if (prayer.visibility !== "group" || prayer.alsoPublic) return false;
  const ids = [prayer.communityId, ...(prayer.groupIds ?? [])].filter((id): id is string => !!id);
  const unique = [...new Set(ids)];
  if (unique.length !== 1 || !isSealedGroup(unique[0])) return false;
  return isGroupMember(unique[0], viewerId);
}
