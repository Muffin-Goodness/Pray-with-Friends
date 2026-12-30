import type { Community } from "./types";

/** Joined groups in the saved order. Unknown ids (new groups) stay at the end. */
export function orderedJoined(
  communities: readonly Community[],
  joined: readonly string[],
  order: readonly string[] | undefined,
) {
  const mine = communities.filter((c) => joined.includes(c.id));
  const rank = new Map((order ?? []).map((id, i) => [id, i]));
  return [...mine].sort((a, b) => {
    const ar = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
    const br = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
    if (ar !== br) return ar - br;
    return communities.findIndex((c) => c.id === a.id) - communities.findIndex((c) => c.id === b.id);
  });
}

export function moveIndex<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
