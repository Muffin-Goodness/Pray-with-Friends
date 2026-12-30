import { prayingNowIds, prayingNowLabel } from "@/lib/praying-now";
import { usePrayerStore } from "@/lib/store";

export function PrayingNowLine({ prayerId }: { prayerId: string }) {
  const prayer = usePrayerStore((s) => s.prayers.find((p) => p.id === prayerId));
  const live = usePrayerStore((s) => s.livePraying?.[prayerId]);
  if (!prayer || prayer.replyToId) return null;
  const label = prayingNowLabel(prayingNowIds(prayer, live).length);
  if (!label) return null;
  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-[#4FA3D9]">
      <span className="size-1.5 shrink-0 rounded-full bg-[#4FA3D9]" aria-hidden />
      {label}
    </p>
  );
}
