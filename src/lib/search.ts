import type { Prayer, User } from "./types";
import { viewerCanSeePrayer } from "./top-prayers";
import { isHiddenId, isHiddenUser } from "./hidden";
import { sharesPrayerGroup } from "./social";

export function searchQuery(raw: string) {
  return raw?.trim().replace(/^#/, "").toLowerCase();
}

export function matchPeople(users: User[], query: string) {
  if (!query || !Array.isArray(users)) return [];
  try {
    return users.filter((u) => {
      if (isHiddenUser(u)) return false;
      const name = String(u?.name ?? "").toLowerCase();
      const handle = String(u?.handle ?? "").toLowerCase();
      return name.includes(query) || handle.includes(query);
    });
  } catch {
    return [];
  }
}

export function matchPrayers(
  prayers: Prayer[],
  users: User[],
  query: string,
  meId: string,
  joined: readonly string[],
  reported: readonly string[],
) {
  if (!query || !Array.isArray(prayers)) return [];
  try {
    const names = new Map(
      (users ?? []).map((u) => [u.id, `${u.name ?? ""} ${u.handle ?? ""}`.toLowerCase()]),
    );
    const hidden = new Set(reported ?? []);
    return prayers.filter((p) => {
      if (!p || p.liftOfId || p.replyToId || hidden.has(p.id) || isHiddenId(p.authorId)) return false;
      if (!viewerCanSeePrayer(p, meId, joined ?? [])) return false;
      const text = String(p.text ?? "").toLowerCase();
      const tags = Array.isArray(p.tags) ? p.tags : [];
      return (
        text.includes(query) ||
        tags.some((t) => String(t).toLowerCase().includes(query)) ||
        (p.scripture?.ref?.toLowerCase().includes(query) ?? false) ||
        (names.get(p.authorId)?.includes(query) ?? false)
      );
    });
  } catch {
    return [];
  }
}

/** Answered prayers posted in groups the viewer belongs to, newest first. */
export function answeredGroupPrayers(
  prayers: Prayer[],
  query: string,
  meId: string,
  joined: readonly string[],
  reported: readonly string[],
) {
  if (!Array.isArray(prayers)) return [];
  const hidden = new Set(reported ?? []);
  const needle = query?.trim().toLowerCase();
  return prayers
    .filter((p) => {
      if (!p?.answered || p.replyToId || p.liftOfId || hidden.has(p.id) || isHiddenId(p.authorId)) return false;
      if (!viewerCanSeePrayer(p, meId, joined ?? [])) return false;
      if (!sharesPrayerGroup(meId, p, joined ?? [])) return false;
      if (!needle) return true;
      const tags = Array.isArray(p.tags) ? p.tags : [];
      return String(p.text ?? "").toLowerCase().includes(needle) || tags.some((tag) => String(tag).toLowerCase().includes(needle));
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
