/** Private group for Byron Talley and Brandon Biggs only. */
export const PRAYER_WARRIORS_ID = "c_prayer_warriors";
/** Used only when saved data already has a different group named Prayer Warriors. */
export const PRAYER_WARRIORS_ALT_ID = "c_prayer_warriors_private";

export function isSealedGroup(id?: string | null) {
  return id === PRAYER_WARRIORS_ID || id === PRAYER_WARRIORS_ALT_ID;
}

/** Brandon's restored prayers and the comments on them. */
export function isWarriorContentId(id?: string | null) {
  return typeof id === "string" && /^p_bb\d+(?:_c\d+)?$/.test(id);
}
