import type { Community, Prayer } from "./types";
import { churchNameForPrayer } from "./churches";
import { prayerGroupIds } from "./social";

export function audienceOf(prayer: Prayer, prayers: Prayer[]): Prayer {
  if (prayer.liftOfId) {
    return prayers.find((p) => p.id === prayer.liftOfId) ?? prayer;
  }
  return prayer;
}

export function audienceLabel(
  prayer: Prayer,
  communities: Community[],
  profiles?: Record<string, { name?: string } | undefined>,
): string {
  if (prayer.visibility === "public") return "Public";
  const groups = prayerGroupIds(prayer);
  const base =
    groups.length > 1
      ? groups.map((id) => communities.find((c) => c.id === id)?.name ?? "Group").join(" · ")
      : prayer.visibility === "church"
        ? churchNameForPrayer(prayer, communities, profiles)
        : prayer.visibility === "private"
          ? "Only me"
          : (communities.find((c) => c.id === (groups[0] || prayer.communityId))?.name ?? "Group");
  return prayer.alsoPublic ? `${base} + Public` : base;
}
