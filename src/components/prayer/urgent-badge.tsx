import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export function urgentHoursLeft(until: string, now: number) {
  const left = new Date(until).getTime() - now;
  if (left <= 0) return null;
  return Math.floor(left / HOUR);
}

/** Urgent styling follows the prayer's created time, not the pin clock. */
export function urgentIsFresh(createdAt: string, now = Date.now()) {
  return now - new Date(createdAt).getTime() < DAY;
}

export function UrgentBadge({
  until,
  createdAt,
  className,
}: {
  until: string;
  createdAt?: string;
  className?: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [until, createdAt]);
  const stamp = createdAt ?? new Date(new Date(until).getTime() - DAY).toISOString();
  const fresh = urgentIsFresh(stamp, now);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1",
        fresh
          ? "bg-[#E5484D] text-white"
          : "border border-[#C8C8C8] bg-[#E5E5E5] text-[#8A8A8A] opacity-90",
        className,
      )}
    >
      {fresh ? <Clock className="size-3.5 shrink-0" strokeWidth={2.2} aria-hidden /> : null}
      <span className="text-[11px] font-bold leading-tight">Urgent</span>
    </span>
  );
}
