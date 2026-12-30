import { CHURCH_ID, USER_GROUPS, defaultGroupMemberships } from "./seed";
import { isSealedGroup } from "./prayer-warriors";
import { isViewerReady } from "./viewer-ready";

let readMemberships = (): Record<string, string[]> => defaultGroupMemberships();

export function setMembershipReader(read: () => Record<string, string[]>) {
  readMemberships = read;
}

export function membershipsNow() {
  try {
    return readMemberships() ?? defaultGroupMemberships();
  } catch {
    return defaultGroupMemberships();
  }
}

export function isGroupMember(groupId: string, userId: string) {
  const all = membershipsNow();
  if (all && Object.prototype.hasOwnProperty.call(all, groupId)) {
    return (all[groupId] ?? []).includes(userId);
  }
  if (groupId === "church") return CHURCH_ID[userId] === "ch_outpost";
  return (USER_GROUPS[userId] ?? []).includes(groupId);
}

/** Sealed groups and the private household stay off every list except for their own members, and only after the viewer is known. */
export function viewerCanListGroup(id: string, userId: string) {
  if (!isViewerReady()) return false;
  if (!isSealedGroup(id) && id !== "c_household") return true;
  return isGroupMember(id, userId);
}

export function canStoreValue(value: string) {
  const key = "prayerx-quota-probe";
  try {
    localStorage.setItem(key, value);
    localStorage.removeItem(key);
    return true;
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      /* full */
    }
    return false;
  }
}
