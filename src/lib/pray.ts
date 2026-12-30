import type { Prayer } from "./types";

export const PRAY_COOLDOWN_MS = 5 * 60 * 1000;

export function userPrayCount(
  prayer: Pick<Prayer, "id" | "prayedBy"> | undefined,
  userId: string,
  prayedByMe: readonly string[],
): number {
  if (!prayer) return 0;
  const stored = prayer.prayedBy?.[userId];
  if (typeof stored === "number") return stored;
  return prayedByMe.includes(prayer.id) ? 1 : 0;
}

export function prayCooldownLeft(at: string | undefined, now = Date.now()): number {
  if (!at) return 0;
  const elapsed = now - new Date(at).getTime();
  if (Number.isNaN(elapsed)) return 0;
  return Math.max(0, PRAY_COOLDOWN_MS - elapsed);
}

export function formatCooldown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Toast copy while a pray is still on cooldown. */
export function cooldownWaitLabel(ms: number): string {
  if (ms < 60_000) return "You can pray again in less than a minute";
  const mins = Math.ceil(ms / 60_000);
  return `You can pray again in ${mins} min`;
}

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function youPrayedLabel(count: number): string {
  return `You've prayed ${count} ${count === 1 ? "time" : "times"} for this`;
}

/** Recorded pray times for this user, oldest first. Falls back to the last timestamp only. */
export function prayStamps(
  prayer: Pick<Prayer, "prayedLog" | "prayedAt"> | undefined,
  userId: string,
): string[] {
  if (!prayer) return [];
  const log = prayer.prayedLog?.[userId];
  if (log && log.length) return log;
  const at = prayer.prayedAt?.[userId];
  return at ? [at] : [];
}

/** Local date and time, e.g. "Sat, Nov 21, 2026 · 9:11 PM". */
export function formatPrayWhen(iso: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
  return `${date} · ${time}`;
}
