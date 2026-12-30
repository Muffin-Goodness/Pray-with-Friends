import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Heart } from "lucide-react";
import { toast } from "sonner";
import { FoldedHandsIcon } from "@/components/prayer/folded-hands-icon";
import { firePrayFeedback } from "@/components/prayer/pray-feedback";
import { playHeartBeat } from "@/lib/pray-chime";
import { formatCount, formatCountAlways } from "@/lib/format";
import { triggerPrayerHaptic } from "@/lib/native";
import {
  cooldownWaitLabel,
  formatPrayWhen,
  ordinal,
  prayCooldownLeft,
  prayStamps,
  userPrayCount,
  youPrayedLabel,
} from "@/lib/pray";
import { isOnDailyList } from "@/lib/daily-list";
import { usePrayerStore } from "@/lib/store";
import { DoveMark } from "@/components/dove/dove-mark";
import { cn } from "@/lib/utils";

export function performPray(
  prayerId: string,
  anchor: EventTarget | null,
  point?: { x: number; y: number },
  opts?: { offerDaily?: boolean },
) {
  const state = usePrayerStore.getState();
  const me = state.currentUserId;
  const prayer = state.prayers.find((p) => p.id === prayerId);
  const mine = userPrayCount(prayer, me, state.prayedByMe);
  const at = prayer?.prayedAt?.[me];
  const wait = mine > 0 ? prayCooldownLeft(at, Date.now()) : 0;
  if (wait > 0) {
    toast(cooldownWaitLabel(wait));
    return false;
  }
  const onDaily = isOnDailyList(
    prayer,
    state.starredByMe,
    state.dailySaves,
    state.dailyHidden,
    state.reportedPrayerIds,
  );
  const dailySaves = state.dailySaves;
  const dailyHidden = state.dailyHidden;
  firePrayFeedback(anchor, point);
  void triggerPrayerHaptic("pray");
  const times = state.togglePray(prayerId);
  if (times > mine) {
    window.dispatchEvent(new CustomEvent("prayerx-prayed", { detail: prayerId }));
    if (onDaily || opts?.offerDaily === false) {
      toast(`Prayed • ${ordinal(times)} time for this prayer`);
    } else {
      // First pray also saves to Daily. Hold that until they tap Add.
      usePrayerStore.setState({ dailySaves, dailyHidden });
      showPrayDailyOffer(prayerId, times);
    }
    return true;
  }
  return false;
}

const PRAY_OFFER_MS = 7000;
const PRAY_ADDED_MS = 1600;

function showPrayDailyOffer(prayerId: string, times: number, added = false) {
  const id = `pray-daily-${prayerId}`;
  toast.custom(
    () => (
      <PrayDailyOffer
        times={times}
        added={added}
        onAdd={() => {
          usePrayerStore.getState().setDailyCadence(prayerId, "daily");
          showPrayDailyOffer(prayerId, times, true);
        }}
      />
    ),
    {
      id,
      duration: added ? PRAY_ADDED_MS : PRAY_OFFER_MS,
      style: {
        background: "var(--px-pop-bg, #FAFAF8)",
        color: "var(--px-pop-fg, #1C1915)",
        border: "1px solid var(--px-pop-border, #F6CC46)",
        borderRadius: "16px",
        padding: "12px 14px",
        width: "min(356px, calc(100vw - 24px))",
        boxShadow: "0 8px 24px rgba(28, 25, 21, 0.12)",
      },
    },
  );
}

function PrayDailyOffer({
  times,
  added,
  onAdd,
}: {
  times: number;
  added: boolean;
  onAdd: () => void;
}) {
  if (added) {
    return (
      <p className="flex items-center gap-2 font-sans text-sm font-semibold text-[#1C1915]">
        <DoveMark mood="excited" size={40} open />
        Added to your daily prayers ✓
      </p>
    );
  }
  return (
    <div className="flex w-full items-center gap-3 font-sans text-[#1C1915]">
      <DoveMark mood="friendly" size={56} open />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Prayed • {ordinal(times)} time for this prayer</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="toast-secondary min-w-0 text-sm">Add this to your daily prayers?</p>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAdd();
            }}
          className="shrink-0 rounded-full bg-[#F6CC46] px-3 py-1 text-sm font-bold text-[#3a2a08]"
        >
          Add
        </button>
        </div>
      </div>
    </div>
  );
}

/** Daily page call to open the prayer room. Not the per-prayer hands button. */
export function PrayButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto flex h-12 min-w-40 items-center justify-center rounded-full bg-primary px-8 text-base font-bold text-primary-fg hover:bg-primary-hover"
    >
      Pray
    </button>
  );
}

/** Praying-hands control used on the feed, prayer detail, prayer room, and Top prayers. */
export function PrayHandsButton({
  prayerId,
  total,
  onPrayed,
  className,
}: {
  prayerId: string;
  total: number;
  onPrayed?: () => void;
  className?: string;
}) {
  const me = usePrayerStore((s) => s.currentUserId);
  const prayer = usePrayerStore((s) => s.prayers.find((p) => p.id === prayerId));
  const prayedByMe = usePrayerStore((s) => s.prayedByMe);
  const mine = userPrayCount(prayer, me, prayedByMe);
  const at = prayer?.prayedAt?.[me];
  const [now, setNow] = useState(() => Date.now());
  const [glowTick, setGlowTick] = useState(0);
  const [logOpen, setLogOpen] = useState(false);
  const wait = mine > 0 ? prayCooldownLeft(at, now) : 0;
  const colored = wait > 0;

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setNow(Date.now()), Math.min(wait, 1000) + 20);
    return () => window.clearTimeout(id);
  }, [wait, at]);

  useEffect(() => {
    const onPrayedGlow = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== prayerId) return;
      setGlowTick((n) => n + 1);
    };
    window.addEventListener("prayerx-prayed", onPrayedGlow);
    return () => window.removeEventListener("prayerx-prayed", onPrayedGlow);
  }, [prayerId]);

  const you = mine > 0 ? youPrayedLabel(mine) : "I prayed";
  const shown = formatCount(total);

  function pray(target: EventTarget | null) {
    if (!performPray(prayerId, target)) return;
    onPrayed?.();
  }

  return (
    <>
      <span className={cn("flex shrink-0 items-center", className)}>
        <span className="flex flex-nowrap items-center gap-x-0.5" data-tutorial="pray-cluster">
          <span className="flex items-center">
          <button
            type="button"
            aria-label={you}
            title={you}
            aria-pressed={colored}
            onClick={(e) => {
              e.stopPropagation();
              pray(e.currentTarget);
            }}
            className="group/act flex items-center rounded-full text-muted hover:text-prayed"
          >
            <span className="relative flex size-7 items-center justify-center rounded-full transition-colors duration-150 group-hover/act:bg-current/10 md:size-9">
              <FoldedHandsIcon prayed={colored} glowTick={glowTick} className="size-[18px]" />
            </span>
          </button>
          {shown ? (
            <span
              className="action-count shrink-0 text-[13px] leading-none text-muted tabular-nums md:[--action-hit:2.25rem]"
              style={{ "--glyph": "18px" } as React.CSSProperties}
            >
              {shown} prayers
            </span>
          ) : null}
          </span>
          {prayer?.answered ? <AnswerHeart prayerId={prayerId} count={prayer.heartCount ?? 0} /> : null}
          {mine > 0 ? (
            <button
              type="button"
              title={you}
              aria-label={you}
              aria-haspopup="dialog"
              aria-expanded={logOpen}
              onClick={(e) => {
                e.stopPropagation();
                setLogOpen(true);
              }}
              className="max-w-full shrink-0 rounded-full bg-[#F6CC46] px-1 py-0.5 text-[11px] leading-none font-bold whitespace-nowrap text-[#3a2a08]"
              data-tutorial="you-count"
            >
              You ×{mine}
            </button>
          ) : null}
        </span>
      </span>
      {logOpen ? (
        <PrayLogSheet
          count={mine}
          stamps={prayStamps(prayer, me)}
          onClose={() => setLogOpen(false)}
        />
      ) : null}
    </>
  );
}

function AnswerHeart({ prayerId, count }: { prayerId: string; count: number }) {
  const on = usePrayerStore((s) => (s.heartedByMe ?? []).includes(prayerId));
  const toggleHeart = usePrayerStore((s) => s.toggleHeart);
  const [pop, setPop] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Remove celebration" : "Celebrate this answered prayer"}
      onClick={(e) => {
        e.stopPropagation();
        if (!on) {
          setPop((n) => n + 1);
          playHeartBeat();
        }
        toggleHeart(prayerId);
      }}
      className="flex items-center gap-1 rounded-full text-muted"
    >
      <Heart
        key={pop}
        className={cn("size-[18px]", on && "fill-[#E0245E] text-[#E0245E]", pop > 0 && on && "heart-pop")}
        strokeWidth={1.8}
      />
      <span className={cn("text-[13px] leading-none tabular-nums", on && "text-[#E0245E]")}>{formatCountAlways(count)}</span>
    </button>
  );
}

function PrayLogSheet({
  count,
  stamps,
  onClose,
}: {
  count: number;
  stamps: string[];
  onClose: () => void;
}) {
  const dated = [...stamps].sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  const missing = Math.max(0, count - dated.length);
  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };
  const close = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();
  };
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center"
      role="presentation"
      onClick={stop}
      onPointerDown={stop}
      onPointerUp={stop}
      onMouseDown={stop}
    >
      <button type="button" aria-label="Close" className="absolute inset-0 bg-overlay" onClick={close} onPointerDown={stop} />
      <section
        role="dialog"
        aria-labelledby="pray-log-title"
        className="relative max-h-[min(28rem,calc(100dvh-2rem))] w-full max-w-sm overflow-y-auto rounded-2xl bg-surface p-4 text-fg shadow-float"
        onClick={stop}
        onPointerDown={stop}
        onPointerUp={stop}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="pray-log-title" className="font-serif text-lg font-semibold">
            Your prayers for this request
          </h2>
          <button
            type="button"
            aria-label="Close"
            onPointerDown={stop}
            onClick={close}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">{count} total</p>
        <ol className="mt-3 space-y-2">
          {dated.map((iso) => (
            <li key={iso} className="text-sm">
              {formatPrayWhen(iso)}
            </li>
          ))}
          {Array.from({ length: missing }, (_, i) => (
            <li key={`earlier-${i}`} className="text-sm text-muted">
              Earlier (time not recorded)
            </li>
          ))}
        </ol>
      </section>
    </div>,
    document.body,
  );
}
