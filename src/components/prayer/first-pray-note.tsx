import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { tutorialIsOpen } from "@/lib/tutorial";

const KEY = "prayerx_first_pray_note";

function noteSeen() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function markNoteSeen() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* private mode */
  }
}

/** Shown once, the first time this person taps pray. Not part of the coach-mark tour. */
export function FirstPrayNote() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onPray = () => {
      if (noteSeen() || tutorialIsOpen()) return;
      markNoteSeen();
      setOpen(true);
    };
    window.addEventListener("prayerx-prayed", onPray);
    return () => window.removeEventListener("prayerx-prayed", onPray);
  }, []);

  if (!open) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[4.75rem] z-[80] flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4 text-[#1C1915] shadow-[0_12px_40px_rgba(28,25,21,0.18)]">
        <p className="text-[15px] leading-snug">
          When you pray, take a moment to actually pray for that person. Your prayer count and the gold streak pill track
          your faithfulness each day.
        </p>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-9 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]"
          >
            OK
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
