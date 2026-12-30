import { RequestedDate } from "@/components/prayer/requested-date";

export function OriginalPrayer({ text, date }: { text: string; date: string }) {
  return (
    <div
      className="mt-2 rounded-xl border border-border px-3 py-2"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <p className="text-xs font-bold text-muted">Original prayer</p>
      <RequestedDate iso={date} className="text-xs" />
      <p className="mt-1 whitespace-pre-wrap text-sm leading-snug text-fg">{text}</p>
    </div>
  );
}
