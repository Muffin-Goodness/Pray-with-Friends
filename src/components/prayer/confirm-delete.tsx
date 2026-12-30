import { createPortal } from "react-dom";

export function ConfirmDelete({
  title,
  onConfirm,
  onClose,
}: {
  title: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[220] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        className="w-full max-w-sm rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-5 text-[#1C1915]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-delete-title" className="text-base font-bold">
          {title}
        </h2>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 flex-1 rounded-full bg-[#E5484D] text-sm font-bold text-white"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-full border border-[#D9A92A] text-sm font-semibold"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
