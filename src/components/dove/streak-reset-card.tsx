import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouterState } from "@tanstack/react-router";
import { lifetimeDaysCount } from "@/lib/dove";
import { formatCountAlways } from "@/lib/format";
import { usePrayerStore } from "@/lib/store";
import { DoveMark } from "@/components/dove/dove-mark";

function previewRequested(search: string) {
  return /(?:^|[?&])previewStreakReset=(?:1|true)(?:&|$)/.test(search);
}

export function StreakResetHost() {
  const open = usePrayerStore((s) => Boolean(s.habit?.streakResetOpen));
  const lifetime = usePrayerStore((s) => lifetimeDaysCount(s.habit));
  const dismiss = usePrayerStore((s) => s.dismissStreakReset);
  const openCompose = usePrayerStore((s) => s.openCompose);
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const preview = previewRequested(search);
  const [previewClosed, setPreviewClosed] = useState(false);

  useEffect(() => {
    setPreviewClosed(false);
  }, [search]);

  const show = open || (preview && !previewClosed);
  if (!show || typeof document === "undefined") return null;

  function close() {
    if (open) dismiss();
    if (preview) setPreviewClosed(true);
  }

  function prayNow() {
    close();
    openCompose();
  }

  return createPortal(
    <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="streak-reset-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-5 text-center text-[#1C1915]"
      >
        <DoveMark mood="caring" size={72} className="mx-auto" />
        <h2 id="streak-reset-title" className="mt-3 font-serif text-2xl font-semibold leading-snug">
          His grace is sufficient… Pray with Friends', not so much.
        </h2>
        <p className="mt-3 text-sm italic leading-relaxed text-[#3A2A05]">
          “My grace is sufficient for thee: for my strength is made perfect in weakness.” — 2 Corinthians 12:9 (KJV)
        </p>
        <div className="mx-auto mt-4 max-w-[16rem] rounded-xl border border-[#D9A92A] bg-[#F6CC46] px-4 py-3">
          <p className="font-serif text-4xl font-bold leading-none text-[#3A2A05]">{formatCountAlways(lifetime)}</p>
          <p className="mt-1 text-xs font-bold tracking-wide text-[#3A2A05]">days prayed · lifetime</p>
        </div>
        <p className="mt-3 text-sm leading-relaxed">
          Those prayers still contribute to your lifetime count. But most importantly, they've helped so many people and
          have helped you spend more time with God.
        </p>
        <p className="mx-auto mt-4 inline-flex rounded-full border border-[#D9A92A] bg-white px-3 py-1 text-sm font-bold text-[#3A2A05]">
          Streak: 0 → start again today
        </p>
        <p className="mt-4 text-sm leading-relaxed">Thank you for every one of them. Let's start a new streak together.</p>
        <div className="mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={prayNow}
            className="h-11 w-full rounded-full bg-[#F6CC46] text-sm font-bold text-[#3A2A05]"
          >
            Pray now
          </button>
          <button type="button" onClick={close} className="text-sm font-semibold text-[#4FA3D9] underline">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
