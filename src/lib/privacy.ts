import type { User, Visibility } from "./types";

export function firstName(name: string) {
  return name?.trim().split(/\s+/)[0] || name;
}

/** Public cards and alerts use the full name when that person has asked for it. */
export function personLabel(user: Pick<User, "name" | "showFullNameOnPublic">) {
  return user.showFullNameOnPublic ? user?.name : firstName(user?.name);
}

export function nameForAudience(user: User, visibility?: Visibility) {
  if (visibility === "public" && !user.showFullNameOnPublic) return firstName(user?.name);
  return user?.name;
}

export function photoForAudience(user: User, visibility?: Visibility) {
  if (!user?.photoUrl) return undefined;
  if (visibility === "public" && !user.showPhotoOnPublic) return undefined;
  return user?.photoUrl;
}
