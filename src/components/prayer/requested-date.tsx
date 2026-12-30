import { useState } from "react";
import { formatRequestedDate } from "@/lib/format";
import { cn } from "@/lib/utils";

function postedTime(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  const when = Number.isNaN(d.getTime()) ? new Date() : d;
  return when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function withTime(label: string, iso: string | undefined) {
  const d = iso ? new Date(iso) : new Date();
  const when = Number.isNaN(d.getTime()) ? new Date() : d;
  const thisYear = when.getFullYear() === new Date().getFullYear();
  const date = thisYear ? label.replace(/, \d{4}$/, "") : label;
  return `${date} · ${postedTime(iso)}`;
}

export function RequestedDate({
  iso,
  prefix,
  className,
}: {
  iso?: string;
  prefix?: string;
  /** Kept so existing call sites stay valid. Dates are always the full year. */
  calendar?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { label, title } = formatRequestedDate(iso);
  const date = open ? withTime(label, iso) : label;
  const text = prefix ? `${prefix} ${date}` : date;
  return (
    <button
      type="button"
      title={title}
      aria-expanded={open}
      aria-label={open ? `${text}. Hide time` : `${text}. Show time`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setOpen((value) => !value);
      }}
      className={cn(
        "inline cursor-pointer border-0 bg-transparent p-0 text-left font-[inherit] shrink-0 text-sm text-muted hover:underline",
        className,
      )}
    >
      <time dateTime={iso} suppressHydrationWarning>{text}</time>
    </button>
  );
}
