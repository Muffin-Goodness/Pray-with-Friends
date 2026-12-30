import { createPortal } from "react-dom";
import { formatEditedStamp } from "@/lib/format";
import { usePrayerStore } from "@/lib/store";

export function EditedMark({ prayerId, at }: { prayerId: string; at?: string }) {
  const open = usePrayerStore((s) => s.openEditHistory);
  if (!at) return null;
  return (
    <button
      type="button"
      className="text-xs text-muted hover:underline"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        open(prayerId);
      }}
    >
      edited {formatEditedStamp(at)}
    </button>
  );
}

export function EditHistoryHost() {
  const prayerId = usePrayerStore((s) => s.editHistoryFor);
  const prayer = usePrayerStore((s) => s.prayers.find((item) => item.id === prayerId));
  const close = usePrayerStore((s) => s.openEditHistory);
  if (!prayerId || typeof document === "undefined") return null;
  const history =
    prayer?.editHistory?.length
      ? prayer.editHistory
      : prayer
        ? [{ text: prayer.text, at: prayer.createdAt }]
        : [];
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => close(null)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-history-title"
        className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4 text-[#1C1915]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="edit-history-title" className="text-base font-bold text-[#4FA3D9]">
          Edit history
        </h2>
        <ol className="mt-3 space-y-3">
          {history.map((revision, index) => (
            <li key={`${revision.at}-${index}`} className="rounded-xl border border-[#D9A92A]/70 bg-white px-3 py-2">
              <p className="text-xs font-bold text-[#3A2A05]">
                {index === 0 ? "Original" : "Edited"} · {formatEditedStamp(revision.at)}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-snug">{revision.text}</p>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => close(null)}
          className="mt-3 h-10 rounded-full border border-[#D9A92A] px-4 text-sm font-semibold"
        >
          Close
        </button>
      </div>
    </div>,
    document.body,
  );
}
