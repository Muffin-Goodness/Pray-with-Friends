import { useEffect, useState } from "react";
import { dismissDailyReminderBanner, onDailyReminderBanner } from "@/lib/daily-reminder";

export function DailyReminderBanner() {
  const [note, setNote] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => onDailyReminderBanner(setNote), []);

  if (!note) return null;
  return (
    <div className="fixed inset-x-4 bottom-[calc(var(--mobile-nav-height)+16px)] z-[60] mx-auto max-w-md rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] px-4 py-3 text-[#1C1915] shadow-sm md:bottom-6">
      <p className="text-sm font-bold">{note.title}</p>
      <p className="mt-1 text-sm">{note.body}</p>
      <button
        type="button"
        onClick={() => {
          setNote(null);
          dismissDailyReminderBanner();
        }}
        className="mt-2 h-8 rounded-full bg-[#F6CC46] px-3 text-sm font-bold text-[#3A2A05]"
      >
        OK
      </button>
    </div>
  );
}
