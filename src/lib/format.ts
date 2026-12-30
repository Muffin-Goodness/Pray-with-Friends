export function formatCount(n: number): string {
  if (n < 1) return "";
  if (n < 1000) return String(n);
  if (n < 10_000) {
    const v = (n / 1000).toFixed(1).replace(/\.0$/, "");
    return `${v}K`;
  }
  if (n < 1_000_000) return `${Math.floor(n / 1000)}K`;
  const v = (n / 1_000_000).toFixed(1).replace(/\.0$/, "");
  return `${v}M`;
}

export function formatCountAlways(n: number): string {
  if (n < 1000) return n.toLocaleString("en-US");
  if (n < 10_000) {
    const v = (n / 1000).toFixed(1).replace(/\.0$/, "");
    return `${v}K`;
  }
  if (n < 1_000_000) return `${Math.floor(n / 1000)}K`;
  const v = (n / 1_000_000).toFixed(1).replace(/\.0$/, "");
  return `${v}M`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatTimeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${Math.max(1, sec)}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  const stamp = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return sameYear ? stamp : `${stamp}, ${d.getFullYear()}`;
}

export function formatEditedStamp(iso: string): string {
  const d = new Date(iso);
  const when = Number.isNaN(d.getTime()) ? new Date() : d;
  const date = when.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const time = when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${date}, ${time}`;
}
export function formatRequestedDate(iso: string | undefined, now = Date.now()): { label: string; title: string } {
  const d = iso ? new Date(iso) : new Date(now);
  const when = Number.isNaN(d.getTime()) ? new Date(now) : d;
  const full = `${MONTHS[when.getMonth()]} ${when.getDate()}, ${when.getFullYear()}`;
  return { label: full, title: full };
}

export function formatLongDate(iso: string): string {
  return formatRequestedDate(iso).label;
}

export function formatJoined(iso: string): string {
  return `Joined ${formatRequestedDate(iso).label}`;
}

export function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
