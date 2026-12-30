import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function BadgeSheet({
  open,
  onClose,
  visual,
  name,
  explanation,
  earned,
  nextLabel,
  progress,
}: {
  open: boolean;
  onClose: () => void;
  visual: ReactNode;
  name: string;
  explanation: string;
  earned?: string | null;
  nextLabel?: string | null;
  progress?: number | null;
}) {
  if (!open || typeof document === "undefined") return null;
  const pct = Math.max(0, Math.min(100, Math.round((progress ?? 0) * 100)));
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-label={name}
        className="relative w-full max-w-sm rounded-t-2xl bg-surface px-5 pt-4 text-fg shadow-float sm:rounded-2xl"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full text-muted hover:bg-hover"
        >
          <X className="size-4" />
        </button>
        <div className="flex justify-center pt-2">{visual}</div>
        <h2 className="mt-3 text-center text-lg font-bold">{name}</h2>
        <p className="mt-1 text-center text-sm text-muted">{explanation}</p>
        {earned ? <p className="mt-2 text-center text-xs text-muted">Earned {earned}</p> : null}
        {nextLabel ? (
          <div className="mt-4">
            <p className="text-sm font-semibold">{nextLabel}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-[#F6CC46]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
