import { Link, useRouterState } from "@tanstack/react-router";
import { Users, X, Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand";
import { LeftNav } from "@/components/layout/left-nav";
import { RightRail } from "@/components/layout/right-rail";
import { Composer } from "@/components/prayer/composer";
import { PrayerRoom } from "@/components/prayer/prayer-room";
import { PrayBurstHost } from "@/components/prayer/pray-feedback";
import { BoostFlightHost } from "@/components/prayer/boost-flight";
import { AccoladesPanel } from "@/components/dove/accolades-panel";
import { usePrayedToday } from "@/components/dove/streak-badge";
import { DoveHost } from "@/components/dove/dove-host";
import { PlayfulDove } from "@/components/dove/playful-dove";
import { RibbonCelebration } from "@/components/honors/ribbon-celebration";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { isHiddenUser } from "@/lib/hidden";
import { unseenInScope } from "@/lib/my-people";
import { hasRoomSession } from "@/lib/room-session";
import { clearChunkReloadGuard } from "@/lib/chunk-reload";
import { TutorialHost } from "@/components/tutorial/coach";
import { CommunityMoments } from "@/components/groups/community-moments";
import { DailyReminderBanner } from "@/components/prayer/daily-reminder-banner";
import { FirstPrayNote } from "@/components/prayer/first-pray-note";
import { tutorialIsOpen } from "@/lib/tutorial";
import { armDailyListReminder, migrateDailyReminderFromHabit } from "@/lib/daily-reminder";
import { dateKey } from "@/lib/dove";
import { cn } from "@/lib/utils";
import { useViewerReady } from "@/lib/viewer-ready";
import {
  cancelDailyPrayerReminder,
  cancelEveningDoveNudge,
  initNativeShellBehavior,
  initPrayerPushNotifications,
  listenForEveningNudgeOpen,
  registerOfflineWorker,
  scheduleDailyPrayerReminder,
  scheduleEveningDoveNudge,
} from "@/lib/native";

export function StoreHydration() {
  useEffect(() => {
    try {
    clearChunkReloadGuard();
    registerOfflineWorker();
    initNativeShellBehavior();
    void initPrayerPushNotifications((token, platform) => {
      try {
        localStorage.setItem("prayerx-push-token", JSON.stringify({ token, platform }));
      } catch {
        /* private mode */
      }
    });
    const syncReminder = () => {
      const habit = usePrayerStore.getState().habit;
      if (!habit?.reminderEnabled) {
        void cancelDailyPrayerReminder();
        return;
      }
      const [hh, mm] = (habit.reminderTime || "20:00").split(":").map(Number);
      void scheduleDailyPrayerReminder(Number.isNaN(hh) ? 20 : hh, Number.isNaN(mm) ? 0 : mm);
    };
    listenForEveningNudgeOpen(() => usePrayerStore.getState().openPrayerRoom());
    const syncNudge = () => {
      const habit = usePrayerStore.getState().habit;
      if (habit.nudgeEnabled === false) {
        void cancelEveningDoveNudge();
        return;
      }
      const [hh, mm] = (habit.nudgeTime || "20:00").split(":").map(Number);
      const today = dateKey();
      const skip = habit.lastPrayedDate === today || habit.nudgeFiredOn === today;
      void scheduleEveningDoveNudge(Number.isNaN(hh) ? 20 : hh, Number.isNaN(mm) ? 0 : mm, skip);
    };
    const bootReminders = () => {
      migrateDailyReminderFromHabit();
      syncReminder();
      syncNudge();
      armDailyListReminder();
    };
    const unsubHydrate = usePrayerStore.persist.onFinishHydration(bootReminders);
    if (usePrayerStore.persist.hasHydrated()) bootReminders();
    const unsub = usePrayerStore.subscribe((state, prev) => {
      if (
        state.habit.reminderEnabled !== prev.habit.reminderEnabled ||
        state.habit.reminderTime !== prev.habit.reminderTime
      ) {
        syncReminder();
      }
      if (
        state.habit.nudgeEnabled !== prev.habit.nudgeEnabled ||
        state.habit.nudgeTime !== prev.habit.nudgeTime ||
        state.habit.nudgeFiredOn !== prev.habit.nudgeFiredOn ||
        state.habit.lastPrayedDate !== prev.habit.lastPrayedDate
      ) {
        syncNudge();
      }
    });
    return () => {
      unsubHydrate();
      unsub();
    };
    } catch {
      /* a native plugin problem must not show the error screen */
      return;
    }
  }, []);
  return null;
}

const SECTION_ROOTS = new Set(["/", "/daily", "/communities"]);

function isSectionRoot(path: string) {
  return SECTION_ROOTS.has(path);
}

/** Drop any router-saved scroll for this path so a late restore cannot put the feed back. */
function clearSavedSectionScroll(path: string) {
  try {
    history.scrollRestoration = "manual";
  } catch {
    /* ignore */
  }
  try {
    const key = "tsr-scroll-restoration-v1_3";
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const cache = JSON.parse(raw) as Record<string, unknown>;
    let changed = false;
    for (const entry of Object.keys(cache)) {
      let pathname = entry;
      try {
        pathname = new URL(entry, window.location.origin).pathname;
      } catch {
        /* key is already a path */
      }
      if (pathname === path) {
        delete cache[entry];
        changed = true;
      }
    }
    if (changed) sessionStorage.setItem(key, JSON.stringify(cache));
  } catch {
    /* private mode */
  }
}

/** The feed scrolls on body (window.scrollY stays 0). Reset every scroller that actually moved. */
function snapFeedToTop() {
  window.scrollTo(0, 0);
  const targets: Array<Element | null> = [
    document.scrollingElement,
    document.documentElement,
    document.body,
    document.querySelector(".mobile-feed-pad"),
  ];
  for (const el of targets) {
    if (el) el.scrollTop = 0;
  }
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    if (el.scrollTop > 0) el.scrollTop = 0;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  useViewerReady();
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (!isSectionRoot(path)) return;
    clearSavedSectionScroll(path);
    const previousAnchor = document.body.style.overflowAnchor;
    document.body.style.overflowAnchor = "none";
    let locked = true;
    let snapping = false;
    const snap = () => {
      if (!locked || snapping) return;
      snapping = true;
      snapFeedToTop();
      snapping = false;
    };
    const onScroll = () => {
      if (!locked) return;
      if (window.scrollY <= 0 && document.documentElement.scrollTop <= 0 && document.body.scrollTop <= 0) return;
      snap();
    };
    snap();
    const frame = window.requestAnimationFrame(snap);
    const soon = window.setTimeout(snap, 0);
    const later = window.setTimeout(snap, 60);
    const late = window.setTimeout(snap, 200);
    window.addEventListener("scroll", onScroll, true);
    const unlock = window.setTimeout(() => {
      locked = false;
      document.body.style.overflowAnchor = previousAnchor;
    }, 500);
    return () => {
      locked = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(soon);
      window.clearTimeout(later);
      window.clearTimeout(late);
      window.clearTimeout(unlock);
      window.removeEventListener("scroll", onScroll, true);
      document.body.style.overflowAnchor = previousAnchor;
    };
  }, [path]);
  useEffect(() => {
    const raw = sessionStorage.getItem("prayerx-return-scroll");
    if (!raw) return;
    let saved: { path?: string; y?: number };
    try {
      saved = JSON.parse(raw) as { path?: string; y?: number };
    } catch {
      return;
    }
    if (saved.path !== path) return;
    sessionStorage.removeItem("prayerx-return-scroll");
    const y = saved.y ?? 0;
    const restore = () => window.scrollTo(0, y);
    restore();
    const frame = window.requestAnimationFrame(restore);
    const timer = window.setTimeout(restore, 80);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [path]);
  const doveRef = useRef<HTMLButtonElement>(null);
  const [dovePulse, setDovePulse] = useState(0);

  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      const el = doveRef.current;
      if (!el) return;
      el.dataset.scrolling = "true";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        delete el.dataset.scrolling;
      }, 180);
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.clearTimeout(timer);
    };
  }, []);
  const me = useCurrentUser();
  const composeOpen = usePrayerStore((s) => s.composeOpen);
  const openPrayerRoom = usePrayerStore((s) => s.openPrayerRoom);
  const closePrayerRoom = usePrayerStore((s) => s.closePrayerRoom);
  const prayerRoomOpen = usePrayerStore((s) => s.prayerRoomOpen);
  const streak = usePrayerStore((s) => s.habit?.streak ?? 0);
  const prayedToday = usePrayedToday();
  const setShortcuts = usePrayerStore((s) => s.setShortcutsOpen);
  const shortcutsOpen = usePrayerStore((s) => s.shortcutsOpen);
  const prayers = usePrayerStore((s) => s.prayers);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const follows = usePrayerStore((s) => s.follows);
  const seenAt = usePrayerStore((s) => s.seenAt);
  const boosts = usePrayerStore((s) => s.boosts);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const following = useMemo(
    () => new Set(follows.filter((f) => me != null && f.followerId === me?.id).map((f) => f.followeeId)),
    [follows, me?.id],
  );
  const chapelDot = useMemo(
    () => unseenInScope(prayers, "home", me?.id ?? "",  joined, following, boosts ?? [], seenAt, reported),
    [prayers, me?.id, joined, following, boosts, seenAt, reported],
  );

  useEffect(() => {
    function onPop() {
      if (!hasRoomSession()) return;
      const parts = window.location.pathname.split("/").filter(Boolean);
      const reserved = new Set(["daily", "explore", "notifications", "search", "communities", "settings", "prayer", "follow-requests"]);
      if (parts.length === 1 && !reserved.has(parts[0] ?? "")) return;
      usePrayerStore.getState().openPrayerRoom();
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (tutorialIsOpen()) return;
      const t = e.target as HTMLElement | null;
      const typing =
        t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      const store = usePrayerStore.getState();
      if (e.key === "Escape") {
        store.closeCompose();
        store.closePrayerRoom();
        store.setShortcutsOpen(false);
        return;
      }
      if (typing || store.prayerRoomOpen) return;
      if (e.key === "n") {
        e.preventDefault();
        store.openCompose();
      }
      if (e.key === "?") {
        e.preventDefault();
        store.setShortcutsOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-full bg-bg text-cream md:min-h-dvh">
      <div className="mx-auto flex min-h-full w-full max-w-app justify-center md:min-h-dvh">
        <LeftNav />
        <div
          className="flex min-h-full w-full min-w-0 max-w-full flex-1 overflow-x-clip border-x border-border md:min-h-dvh md:max-w-feed"
        >
          <div className="mobile-feed-pad flex min-h-full w-full min-w-0 max-w-full flex-col overflow-x-clip bg-cream text-fg md:min-h-dvh md:pb-0">
            <div className="app-header flex items-center gap-3 bg-primary px-4 py-2 text-sm font-semibold text-primary-fg">
              <span className="min-w-0 truncate">Praying as {me?.name}</span>
            </div>
            {children}
          </div>
        </div>
        <RightRail />
      </div>

      {prayerRoomOpen || composeOpen ? null : (
        <div className="mobile-fab-row md:hidden">
          <button
            type="button"
            onClick={() => {
              setDovePulse((n) => n + 1);
              usePrayerStore.getState().setAccoladesOpen(true);
            }}
            aria-label={
              streak === 1
                ? "1 day prayer streak. View your accolades"
                : `${streak} day prayer streak. View your accolades`
            }
            title="Your prayer accolades"
            ref={doveRef}
            className={cn(
              "mobile-compose-fab relative inline-flex items-center gap-1.5 rounded-full border py-1 pr-4 pl-1 shadow-[0_0_16px_rgba(246,204,70,0.6)] transition-colors duration-300",
              prayedToday ? "border-[#D9A92A] bg-[#FBE7A1]" : "border-[#E5E5E5] bg-[#FFFFFF]",
            )}
          >
            <PlayfulDove variant="fab" pulse={dovePulse} />
            <span className="text-lg font-bold leading-none tabular-nums text-[#3A2A05]">{streak}</span>
            {prayedToday ? (
              <span
                className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full border border-[#D9A92A] bg-[#F6CC46]"
                style={{ animation: "px-prayed-badge-pop 280ms cubic-bezier(0.22, 1, 0.36, 1)" }}
              >
                <Check className="size-3 text-white" strokeWidth={3} aria-hidden />
              </span>
            ) : null}
          </button>
        </div>
      )}

      <nav className="mobile-bottom-nav z-30 flex items-stretch bg-[#4FA3D9] text-white md:hidden">
        <Tab to="/communities" icon={Users} active={path.startsWith("/communities")} label="Groups" kind="side" />
        <Tab to="/" icon={ChapelIcon} active={path === "/"} label="Chapel" dot={chapelDot} kind="home" />
        <Tab to="/daily" icon={TabHandsIcon} active={path.startsWith("/daily")} label="Daily" kind="side" />
      </nav>

      {composeOpen ? <ComposeModal /> : null}
      {prayerRoomOpen ? <PrayerRoom /> : null}
      <DoveHost />
      <AccoladesPanel />
      <RibbonCelebration />
      <PrayBurstHost />
      <BoostFlightHost />
      <TutorialHost />
      <CommunityMoments />
      <FirstPrayNote />
      <DailyReminderBanner />
      {shortcutsOpen ? <ShortcutsDialog /> : null}
    </div>
  );
}

function ChapelIcon({
  className,
  strokeWidth = 1.8,
}: {
  className?: string;
  strokeWidth?: number;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 0.7v3.1" />
      <path d="M10.1 2h3.8" />
      <path d="M12 4.4 3 12h2.4V21h13.2v-9H21L12 4.4Z" />
      <path d="M10.2 21v-4.4h3.6V21" />
    </svg>
  );
}

/** Bottom bar only. Outer silhouette of the folded hands — not the card icon. */
function TabHandsIcon({
  className,
  strokeWidth = 1.8,
}: {
  className?: string;
  strokeWidth?: number;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth * (36 / 20)}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g transform="translate(2 2) scale(0.5556)">
        <path
          fill="none"
          d="M15.5 0 L17 0.4 L17.9 2 L19.4 0.1 L21.7 0.8 L25 19.9 L28.1 22.8 L29.7 22 L32.3 22.8 L35.9 26 L35.9 35.9 L24.1 35.6 L23 33.7 L23.2 30.7 L19.5 28.6 L17.9 25.8 L15.9 29 L12.6 30.8 L12.9 33.7 L11.8 35.6 L0 35.9 L0 26 L3.6 22.8 L5.8 22 L7.8 22.8 L10.8 20.1 L13.8 1.5 Z"
        />
        <path d="M18 3 V25.2" strokeWidth={1.4} />
      </g>
    </svg>
  );
}

function Tab({
  to,
  icon: Icon,
  label,
  dot = false,
  active,
  kind = "side",
}: {
  to: string;
  icon: typeof Users | typeof TabHandsIcon | typeof ChapelIcon;
  active: boolean;
  label: string;
  dot?: boolean;
  kind?: "home" | "side";
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const onThisPage = to === "/" ? path === "/" : path === to;
  return (
    <Link
      to={to}
      aria-label={dot ? `${label}, new prayers` : label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 items-center justify-center bg-[#4FA3D9] pt-[14px] pb-[calc(14px+env(safe-area-inset-bottom,0px))] text-white",
        kind === "home" ? "mobile-nav-home" : "mobile-nav-side",
      )}
      onClick={(event) => {
        if (!onThisPage) return;
        event.preventDefault();
        const seen = new Set<Element>();
        const nodes = [document.scrollingElement, document.body, document.documentElement];
        for (const el of nodes) {
          if (!el || seen.has(el)) continue;
          seen.add(el);
          if (el.scrollTop > 0) el.scrollTo({ top: 0, behavior: "smooth" });
        }
      }}
    >
      <span
        className={cn(
          "relative flex size-11 items-center justify-center rounded-full",
          active && "bg-white text-[#4FA3D9]",
        )}
      >
        <Icon className="size-6" strokeWidth={1.8} fill="none" />
        {dot ? <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[#D92D20]" aria-hidden /> : null}
      </span>
    </Link>
  );
}

/** Visible viewport while the mobile keyboard is open. iOS does not shrink 100vh. */
function useComposeFrame() {
  const [frame, setFrame] = useState<{ top: number; height: number; keyboard: boolean } | null>(null);
  useEffect(() => {
    const view = window.visualViewport;
    const mq = window.matchMedia("(max-width: 767px)");
    if (!view) return;
    const apply = () => {
      if (!mq.matches) {
        setFrame(null);
        return;
      }
      const obscured = Math.max(0, window.innerHeight - view.offsetTop - view.height);
      const keyboard = obscured > 80;
      setFrame({
        top: view.offsetTop,
        height: Math.max(220, Math.round(view.height)),
        keyboard,
      });
    };
    apply();
    view.addEventListener("resize", apply);
    view.addEventListener("scroll", apply);
    mq.addEventListener("change", apply);
    return () => {
      view.removeEventListener("resize", apply);
      view.removeEventListener("scroll", apply);
      mq.removeEventListener("change", apply);
    };
  }, []);
  return frame;
}

function ComposeModal() {
  const close = usePrayerStore((s) => s.closeCompose);
  const replyToId = usePrayerStore((s) => s.replyToId);
  const replyGroupId = usePrayerStore((s) => s.replyGroupId);
  const composeCommunityId = usePrayerStore((s) => s.composeCommunityId);
  const editingId = usePrayerStore((s) => s.editingPrayerId);
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const parent = !editingId && replyToId ? prayers.find((p) => p.id === replyToId) : undefined;
  const editing = editingId ? prayers.find((p) => p.id === editingId) : undefined;
  const parentAuthor = parent ? users.find((u) => u.id === parent.authorId) : undefined;
  const frame = useComposeFrame();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    if (!mq.matches) return;
    const root = document.documentElement;
    const body = document.body;
    const prev = {
      rootOverflow: root.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const y = window.scrollY;
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${y}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev.rootOverflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, y);
    };
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-x-0 z-50 flex items-stretch justify-center bg-surface md:inset-0 md:items-start md:bg-overlay md:pt-[10vh]",
        frame ? "" : "inset-0",
      )}
      style={frame ? { top: frame.top, height: frame.height } : undefined}
    >
      <button
        type="button"
        className="absolute inset-0 hidden md:block"
        aria-label="Dismiss"
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Edit prayer" : "Compose prayer"}
        data-keyboard={frame?.keyboard ? "open" : "closed"}
        className="relative box-border flex h-full w-full min-w-0 max-w-full flex-col overflow-hidden bg-surface text-fg md:h-auto md:max-h-[90dvh] md:w-[min(100%-2rem,600px)] md:max-w-xl md:rounded-2xl md:shadow-[0_0_0_1px_var(--color-border)]"
      >
        <div className="flex shrink-0 items-center gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1">
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="flex size-11 items-center justify-center rounded-full hover:bg-hover md:size-9"
          >
            <X className="size-5" />
          </button>
          <BrandLockup variant="compact" tone="onLight" />
        </div>
        {parent && parentAuthor && !isHiddenUser(parentAuthor) ? (
          <p className="shrink-0 px-4 pt-1 text-sm text-muted">
            Praying with <span className="text-primary">{parentAuthor.name}</span>
          </p>
        ) : null}
        <Composer
          key={editing?.id ?? replyToId ?? "new"}
          autoFocus
          sheet
          keyboardOpen={Boolean(frame?.keyboard)}
          replyToId={editing ? undefined : replyToId}
          replyGroupId={replyGroupId ?? undefined}
          communityId={editing || replyToId ? undefined : composeCommunityId ?? undefined}
          editing={editing}
          bordered={false}
          onPosted={close}
          onCancel={close}
          placeholder={
            replyToId
              ? "Pray with them…"
              : composeCommunityId
                ? "Write a prayer for this group"
                : "What’s on your heart?"
          }
          hideAvatar={!replyToId && !composeCommunityId}
        />
      </div>
    </div>
  );
}

function ShortcutsDialog() {
  const close = () => usePrayerStore.getState().setShortcutsOpen(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay">
      <button type="button" className="absolute inset-0" aria-label="Dismiss" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="relative w-[min(100%-2rem,420px)] rounded-2xl bg-surface p-6 text-fg shadow-[0_0_0_1px_var(--color-border)]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="shortcuts-title" className="text-xl font-bold">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="rounded-full p-1.5 hover:bg-hover"
          >
            <X className="size-5" />
          </button>
        </div>
        <ul className="space-y-3 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-muted">New prayer</span>
            <kbd className="rounded-md border border-border px-2 py-0.5 font-sans text-fg">n</kbd>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted">Shortcuts</span>
            <kbd className="rounded-md border border-border px-2 py-0.5 font-sans text-fg">?</kbd>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted">Close</span>
            <kbd className="rounded-md border border-border px-2 py-0.5 font-sans text-fg">esc</kbd>
          </li>
        </ul>
      </div>
    </div>
  );
}
