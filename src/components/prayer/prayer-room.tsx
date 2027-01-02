import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { BrandLockup } from "@/components/brand";
import { StreakBadge } from "@/components/dove/streak-badge";
import { ActionBar } from "@/components/prayer/action-bar";
import { UrgentBadge } from "@/components/prayer/urgent-badge";
import { PrayerText, ScriptureBlock } from "@/components/prayer/prayer-text";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { RequestedDate } from "@/components/prayer/requested-date";
import { OriginalPrayer } from "@/components/prayer/original-prayer";
import { dailyRoomQueue, savedPrayerIds, type DailyCadence } from "@/lib/daily-list";
import { nextFiveMore } from "@/lib/prayer-room";
import { canCommentOnPrayer, canCommentOnPublicPrayer } from "@/lib/social";
import { visibleCommentCount } from "@/components/prayer/comment-sheet";
import { performPray } from "@/components/prayer/pray-button";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { isHiddenId, isHiddenUser } from "@/lib/hidden";
import { toastPrayerListRemoval } from "@/lib/prayer-list-toast";
import { usePrayerStore, blockComposeOpens, requestPublicHome } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { stashRoomSession, takeRoomSession } from "@/lib/room-session";
import type { Prayer } from "@/lib/types";
import { cn } from "@/lib/utils";

type Phase = "card" | "offer" | "done";

function fiveCtx() {
  const state = usePrayerStore.getState();
  const me = state.currentUserId;
  const prayed = new Set(state.prayedByMe);
  for (const prayer of state.prayers) {
    if ((prayer.prayedBy?.[me] ?? 0) > 0) prayed.add(prayer.id);
  }
  return {
    meId: me,
    myGroupIds: state.joinedCommunities,
    starredIds: savedPrayerIds(state.starredByMe, state.dailySaves),
    reportedIds: state.reportedPrayerIds,
    followingIds: state.follows.filter((f) => f.followerId === me).map((f) => f.followeeId),
    follows: state.follows,
    prayedIds: [...prayed],
  };
}

export function PrayerRoom() {
  const open = usePrayerStore((s) => s.prayerRoomOpen);
  const close = usePrayerStore((s) => s.closePrayerRoom);
  const navigate = useNavigate();
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const me = usePrayerStore((s) => s.currentUserId);
  const viewerReady = useViewerReady();
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const follows = usePrayerStore((s) => s.follows);

  const [queue, setQueue] = useState<Prayer[]>([]);
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("card");
  const [fromDaily, setFromDaily] = useState(true);
  const [dailyCount, setDailyCount] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const advanceTimer = useRef<number | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const roomTap = useRef({ at: 0, lock: 0 });

  function clearAdvance() {
    if (advanceTimer.current != null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }

  useEffect(() => {
    if (!open) return;
    const saved = takeRoomSession();
    if (saved) {
      const byId = new Map(usePrayerStore.getState().prayers.map((p) => [p.id, p]));
      const restored = saved.queueIds
        .map((id) => byId.get(id))
        .filter((p): p is Prayer => Boolean(p) && !isHiddenId(p!.authorId));
      setQueue(restored);
      setIndex(Math.min(saved.index, Math.max(0, restored.length - 1)));
      setSeen(saved.seen);
      setPhase(restored.length ? saved.phase : "done");
      setFromDaily(saved.fromDaily);
      setDailyCount(saved.dailyCount ?? (saved.fromDaily ? restored.length : 0));
      setCommentsOpen(false);
    } else {
      const state = usePrayerStore.getState();
      const due = dailyRoomQueue(
        state.prayers,
        state.starredByMe,
        state.dailySaves,
        state.dailyHidden,
        state.reportedPrayerIds,
      ).filter(
        (p) => viewerCanSeePrayer(p, state.currentUserId, state.joinedCommunities) && !isHiddenId(p.authorId),
      );
      const ids = due.map((p) => p.id);
      setSeen(ids);
      setIndex(0);
      if (due.length) {
        setQueue(due);
        setDailyCount(due.length);
        setPhase("card");
        setFromDaily(true);
      } else {
        setQueue([]);
        setDailyCount(0);
        setPhase("offer");
        setFromDaily(false);
      }
      setCommentsOpen(false);
    }
    const t = window.setTimeout(() => panelRef.current?.focus(), 30);
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
    };
    html.classList.add("prayer-room-open");
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    return () => {
      window.clearTimeout(t);
      clearAdvance();
      html.classList.remove("prayer-room-open");
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQueue((prev) => prev.filter((p) => viewerReady && viewerCanSeePrayer(p, me, []) && !isHiddenId(p.authorId)));
  }, [open, memberships, me, viewerReady]);

  if (!open) return null;

  const queued = queue[index];
  const current = queued ? (prayers.find((p) => p.id === queued.id) ?? queued) : undefined;
  const remainingLabel =
    phase === "card" && queue.length ? `${index + 1} of ${queue.length} remaining` : null;
  const moreLeft =
    nextFiveMore(
      prayers.filter((p) => !reported.includes(p.id)),
      seen,
      fiveCtx(),
      1,
    ).length > 0;
  const author = current ? users.find((u) => u.id === current.authorId) : undefined;
  const authorHidden = !author || isHiddenUser(author);

  function finishRound() {
    const leftover = nextFiveMore(usePrayerStore.getState().prayers, seen, fiveCtx(), 1);
    setPhase(leftover.length ? "offer" : "done");
  }
  function advance() {
    clearAdvance();
    if (index + 1 < queue.length) {
      setIndex(index + 1);
      return;
    }
    finishRound();
  }
  function goBack() {
    clearAdvance();
    if (index > 0) setIndex(index - 1);
  }
  function afterPray() {
    clearAdvance();
    advanceTimer.current = window.setTimeout(() => {
      advanceTimer.current = null;
      advance();
    }, 1000);
  }
  function roomDoublePray(anchor: EventTarget, point: { x: number; y: number }) {
    if (!current) return;
    const now = Date.now();
    if (now < roomTap.current.lock) return;
    roomTap.current.lock = now + 450;
    const onList = index < dailyCount;
    const prayed = performPray(current.id, anchor, point, onList ? { offerDaily: false } : undefined);
    if (prayed) afterPray();
  }
  function dropCurrent() {
    if (!current) return null;
    clearAdvance();
    const id = current.id;
    const removedAt = queue.findIndex((p) => p.id === id);
    const snapshot = {
      prayer: current,
      index: removedAt,
      countedDaily: removedAt >= 0 && removedAt < dailyCount,
    };
    const next = queue.filter((p) => p.id !== id);
    if (snapshot.countedDaily) setDailyCount((n) => Math.max(0, n - 1));
    setQueue(next);
    if (!next.length) {
      setPhase(moreLeft ? "offer" : "done");
    } else {
      setIndex((i) => Math.min(i, next.length - 1));
    }
    return snapshot;
  }
  function restoreDropped(snapshot: { prayer: Prayer; index: number; countedDaily: boolean } | null) {
    if (!snapshot) return;
    setQueue((prev) => {
      if (prev.some((p) => p.id === snapshot.prayer.id)) return prev;
      const next = [...prev];
      next.splice(Math.max(0, Math.min(snapshot.index, next.length)), 0, snapshot.prayer);
      return next;
    });
    if (snapshot.countedDaily) setDailyCount((n) => n + 1);
    setIndex(Math.max(0, snapshot.index));
    setPhase("card");
  }
  function loadFive() {
    const batch = nextFiveMore(usePrayerStore.getState().prayers, seen, fiveCtx(), 5);
    if (!batch.length) {
      setPhase("done");
      return;
    }
    setSeen((prev) => [...prev, ...batch.map((p) => p.id)]);
    setIndex(queue.length);
    setQueue((prev) => [...prev, ...batch]);
    setFromDaily(false);
    setPhase("card");
  }
  function backToLast() {
    if (!queue.length) return;
    clearAdvance();
    setIndex(queue.length - 1);
    setPhase("card");
  }
  function onSwipe(dx: number, dy: number) {
    if (commentsOpen) return;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx > 0) {
      if (phase === "card") goBack();
      else backToLast();
      return;
    }
    if (phase === "card") advance();
  }
  function leaveToHome() {
    clearAdvance();
    setCommentsOpen(false);
    blockComposeOpens();
    usePrayerStore.getState().closeCompose();
    const origin = window.location.pathname;
    close();
    if (origin === "/" || origin === "") {
      requestPublicHome();
      void navigate({ to: "/" });
      window.setTimeout(() => window.scrollTo(0, 0), 0);
    }
  }
  function leaveForProfile(handle: string) {
    stashRoomSession({
      queueIds: queue.map((p) => p.id),
      index,
      seen,
      phase,
      fromDaily,
      dailyCount,
    });
    close();
    void navigate({ to: "/$handle", params: { handle } });
  }
  const offerKind = phase === "done" ? "done" : seen.length === 0 ? "empty" : "complete";

  useEffect(() => {
    setCommentsOpen(false);
  }, [index]);

  return createPortal(
    <div ref={overlayRef} className="prayer-room-overlay flex flex-col text-cream">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="prayer-room-title"
        tabIndex={-1}
        className="mx-auto flex h-full min-h-0 w-full max-w-feed flex-col overflow-hidden outline-none"
      >
        <header className="flex items-center gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <button
            type="button"
            aria-label="Leave prayer room"
            onClick={leaveToHome}
            className="flex size-11 items-center justify-center rounded-full text-cream hover:bg-cream/10"
          >
            <X className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 id="prayer-room-title" className="sr-only">
              Prayer room
            </h2>
            <BrandLockup variant="compact" tone="onNavy" />
          </div>
          <StreakBadge tone="onNavy" />
          {remainingLabel ? (
            <p className="shrink-0 pr-2 text-sm font-semibold tabular-nums text-chrome-muted" aria-live="polite">
              {remainingLabel}
            </p>
          ) : null}
        </header>
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {phase === "card" && current && author && !authorHidden ? (
            <>
              <article
                key={current.id}
                className="prayer-room-card flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl bg-surface p-6 text-fg shadow-float touch-manipulation"
                style={{ touchAction: "manipulation" }}
                onDoubleClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button, a, input, textarea, [data-inline-comments], [data-comment-sheet]")) return;
                  roomDoublePray(e.currentTarget, { x: e.clientX, y: e.clientY });
                }}
                onTouchStart={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button, a, input, textarea")) {
                    touchStart.current = null;
                    return;
                  }
                  const point = e.changedTouches[0];
                  touchStart.current = point ? { x: point.clientX, y: point.clientY } : null;
                }}
                onTouchEnd={(e) => {
                  if (!touchStart.current) return;
                  const point = e.changedTouches[0];
                  if (!point) return;
                  const dx = point.clientX - touchStart.current.x;
                  const dy = point.clientY - touchStart.current.y;
                  touchStart.current = null;
                  const target = e.target as HTMLElement | null;
                  const onComments = Boolean(
                    target?.closest("[data-inline-comments], [data-comment-sheet], button, a, input, textarea"),
                  );
                  if (!onComments && Math.abs(dx) < 24 && Math.abs(dy) < 24) {
                    const now = Date.now();
                    if (now - roomTap.current.at < 300) {
                      roomTap.current.at = 0;
                      e.preventDefault();
                      roomDoublePray(e.currentTarget, { x: point.clientX, y: point.clientY });
                      return;
                    }
                    roomTap.current.at = now;
                    return;
                  }
                  roomTap.current.at = 0;
                  onSwipe(dx, dy);
                }}
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                  {index < dailyCount ? "Daily list" : "Five more"}
                  </p>
                  <div className="flex shrink-0 items-start gap-2">
                    {current.urgentUntil ? (
                      <UrgentBadge until={current.urgentUntil} createdAt={current.createdAt} />
                    ) : null}
                    <CadenceMenu prayerId={current.id} onRemoved={dropCurrent} onUndo={restoreDropped} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <UserAvatar
                    user={author}
                    size={48}
                    visibility={current.visibility}
                    beforeNavigate={() => leaveForProfile(author?.handle)}
                  />
                  <div className="min-w-0">
                    <DisplayName
                      user={author}
                      size="md"
                      visibility={current.visibility}
                      beforeNavigate={() => leaveForProfile(author?.handle)}
                    />
                    <RequestedDate
                      iso={current.createdAt}
                      prefix="Requested"
                      calendar
                      className="mt-0.5 block text-xs"
                    />
                  </div>
                </div>
                <div className="mt-5 flex-1">
                  <PrayerText
                    text={current.text}
                    className="whitespace-pre-wrap font-serif text-2xl leading-snug text-pretty text-fg"
                  />
                  {current.scripture ? (
                    <ScriptureBlock ref={current.scripture.ref} text={current.scripture.text} />
                  ) : null}
                  {current.answered && current.originalText && current.originalText !== current.text ? (
                    <OriginalPrayer
                      text={current.originalText}
                      date={current.originalCreatedAt ?? current.createdAt}
                    />
                  ) : null}
                </div>
                <div className="mt-6">
                  <ActionBar
                    prayerId={current.id}
                    authorId={author?.id}
                    prayedCount={current.prayedCount}
                    replyCount={visibleCommentCount(
                      prayers,
                      current,
                      joined,
                      current.visibility === "public" ? "public" : undefined,
                      me,
                    )}
                    allowComments={
                      current.visibility === "public"
                        ? canCommentOnPublicPrayer(me, current.authorId, follows, author.commentPolicy ?? "mutual")
                        : canCommentOnPrayer(me, current, joined, follows, author.commentPolicy ?? "mutual")
                    }
                    replyGroupId={current.visibility === "public" ? "public" : undefined}
                    onOpenProfile={leaveForProfile}
                    onThreadChange={setCommentsOpen}
                    inlineComment
                    commentOpen={commentsOpen}
                    largeTargets
                    onPrayed={afterPray}
                  />
                </div>
              </article>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous prayer"
                  disabled={index === 0}
                  onClick={goBack}
                  className="flex size-14 shrink-0 items-center justify-center rounded-full border border-cream/25 text-cream hover:bg-cream/10 disabled:opacity-35"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  aria-label="Next prayer"
                  onClick={advance}
                  className="ml-auto flex size-14 shrink-0 items-center justify-center rounded-full border border-cream/25 text-cream hover:bg-cream/10"
                >
                  <ChevronRight className="size-6" />
                </button>
              </div>
            </>
          ) : null}
          {phase === "offer" || phase === "done" ? (
            <OfferPanel
              kind={offerKind}
              afterDaily={fromDaily && index < dailyCount}
              moreLeft={moreLeft && phase === "offer"}
              canGoBack={queue.length > 0}
              onBack={backToLast}
              onSwipe={onSwipe}
              onFive={loadFive}
              onExit={leaveToHome}
            />
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function OfferPanel({
  kind,
  afterDaily,
  moreLeft,
  canGoBack,
  onBack,
  onSwipe,
  onFive,
  onExit,
}: {
  kind: "done" | "empty" | "complete";
  afterDaily: boolean;
  moreLeft: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onSwipe: (dx: number, dy: number) => void;
  onFive: () => void;
  onExit: () => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const exhausted = kind === "done" || (kind === "empty" && !moreLeft);
  return (
    <div
      className="m-auto w-full max-w-md rounded-xl bg-surface p-6 text-center text-fg shadow-float"
      onTouchStart={(e) => {
        const point = e.changedTouches[0];
        start.current = point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const point = e.changedTouches[0];
        if (!point) return;
        const dx = point.clientX - start.current.x;
        const dy = point.clientY - start.current.y;
        start.current = null;
        onSwipe(dx, dy);
      }}
    >
      <p className="font-serif text-3xl font-semibold">
        {exhausted
          ? "You've prayed for everyone for now"
          : kind === "empty"
            ? "Your daily list is empty"
            : afterDaily
              ? "Daily list complete"
              : "Round complete"}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {exhausted
          ? "There aren't any more requests you haven't prayed for yet. Rest here."
          : kind === "empty"
            ? "Pray or write a prayer and it will wait here. Or pray five from people around you."
            : afterDaily
              ? "You've prayed through today's list."
              : "Those five are done. Continue with five more, or rest here."}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        {canGoBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex h-14 items-center justify-center gap-1 rounded-full border border-border text-base font-bold text-fg hover:bg-hover active:scale-[0.96]"
          >
            <ChevronLeft className="size-5" />
            Back to list
          </button>
        ) : null}
        {moreLeft ? (
          <button
            type="button"
            aria-label="Pray for 5 more"
            onClick={onFive}
            className="flex h-14 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-fg hover:bg-primary-hover active:scale-[0.96]"
          >
            Pray for 5 more
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Leave prayer room"
          onClick={onExit}
          className={cn(
            "h-14 rounded-full text-base font-bold active:scale-[0.96]",
            moreLeft ? "border border-border text-fg hover:bg-hover" : "bg-primary text-primary-fg hover:bg-primary-hover",
          )}
        >
          Done
        </button>
      </div>
    </div>
  );
}

const CADENCE_LABEL: Record<DailyCadence, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

function CadenceMenu({
  prayerId,
  onRemoved,
  onUndo,
}: {
  prayerId: string;
  onRemoved: () => { prayer: Prayer; index: number; countedDaily: boolean } | null;
  onUndo: (card: { prayer: Prayer; index: number; countedDaily: boolean } | null) => void;
}) {
  const saves = usePrayerStore((s) => s.dailySaves);
  const hidden = usePrayerStore((s) => s.dailyHidden);
  const setCadence = usePrayerStore((s) => s.setDailyCadence);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const save = saves.find((s) => s.prayerId === prayerId);
  const label = hidden.includes(prayerId) || !save ? "Daily" : CADENCE_LABEL[save.cadence];
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label} prayer options`}
        onClick={() => setOpen((v) => !v)}
        className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-fg hover:bg-hover"
      >
        {label}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl bg-surface py-1 text-fg shadow-[0_0_0_1px_var(--color-border)] shadow-float"
        >
          <MenuItem
            label="Make daily"
            onClick={() => {
              setCadence(prayerId, "daily");
              setOpen(false);
            }}
          />
          <MenuItem
            label="Make weekly prayer"
            onClick={() => {
              setCadence(prayerId, "weekly");
              setOpen(false);
            }}
          />
          <MenuItem
            label="Make monthly prayer"
            onClick={() => {
              setCadence(prayerId, "monthly");
              setOpen(false);
            }}
          />
          <MenuItem
            label="Remove from prayer list"
            danger
            onClick={() => {
              const card = onRemoved();
              setOpen(false);
              toastPrayerListRemoval(prayerId, () => onUndo?.(card));
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function MenuItem({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn("block w-full px-3 py-2.5 text-left text-sm hover:bg-hover", danger ? "text-danger" : "text-fg")}
    >
      {label}
    </button>
  );
}
