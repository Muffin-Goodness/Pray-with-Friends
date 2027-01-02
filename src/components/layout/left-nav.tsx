import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronDown,
  ChevronUp,
  CircleEllipsis,
  Globe,
  House,
  Keyboard,
  Pencil,
  Search,
  Settings,
  Star,
  User,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand";
import { ComposeIcon } from "@/components/prayer/compose-icon";
import { replayTutorial } from "@/lib/tutorial";
import { StreakBadge } from "@/components/dove/streak-badge";
import { ThemePill } from "@/components/theme/theme-toggle";
import { DoveTurn } from "@/components/dove/dove-turn";
import { UserAvatar } from "@/components/user/avatar";
import { useCurrentUser, usePrayerStore, notificationBadgeCount } from "@/lib/store";
import { orderedJoined, moveIndex } from "@/lib/group-order";
import { viewerCanListGroup } from "@/lib/group-access";
import { useViewerReady } from "@/lib/viewer-ready";
import { useReorderDrag } from "@/components/groups/reorder";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/", label: "Home", icon: House, match: (p: string) => p === "/" },
  { to: "/explore", label: "Explore", icon: Search, match: (p: string) => p.startsWith("/explore") || p.startsWith("/search") },
  { to: "/notifications", label: "Notifications", icon: Bell, match: (p: string) => p.startsWith("/notifications") },
  { to: "/daily", label: "Daily", icon: Star, match: (p: string) => p.startsWith("/daily") },
  { to: "/communities", label: "Communities", icon: Users, match: (p: string) => p.startsWith("/communities") },
] as const;

export function LeftNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const feed = useRouterState({
    select: (s) => (s.location.search as { feed?: string }).feed,
  });
  const me = useCurrentUser();
  const unread = usePrayerStore((s) =>
    notificationBadgeCount(s.notifications, s.followRequests, me?.id ?? "", s.seenAt?.notifications),
  );
  const openCompose = usePrayerStore((s) => s.openCompose);
  const profileActive = path === `/${me?.handle}`;

  return (
    <header className="sticky top-0 hidden h-dvh shrink-0 flex-col items-end px-2 text-cream md:flex md:w-nav">
      <div className="flex h-full w-full flex-col xl:w-[275px] xl:items-stretch">
        <Link
          to="/"
          aria-label="Pray with Friends home"
          className="mt-1 self-start rounded-2xl px-2 py-2 transition-colors duration-150 hover:bg-cream/10 xl:mt-2 xl:px-3"
        >
          <span className="xl:hidden">
            <BrandLockup variant="mark" />
          </span>
          <span className="hidden xl:block">
            <BrandLockup variant="full" />
          </span>
        </Link>

        <nav className="mt-1 flex flex-col">
          {ITEMS.map((item) => {
            const active = item.label === "Explore" ? item.match(path) && feed !== "public" : item.match(path);
            const Icon = item.icon;
            const badge = item.label === "Notifications" ? unread : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-label={item.label}
                className="group flex items-center"
              >
                <span
                  className={cn(
                    "relative my-0.5 flex items-center gap-5 rounded-full py-3 pr-6 pl-3 transition-colors duration-150 group-hover:bg-cream/10",
                    "xl:pr-7",
                  )}
                >
                  <span className="relative">
                    <Icon
                      className="size-7"
                      strokeWidth={active ? 2.4 : 1.8}
                      fill={active && item.label !== "Explore" ? "currentColor" : "none"}
                    />
                    {badge > 0 ? (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#E5484D] px-1 text-[11px] font-bold text-white tabular-nums">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "hidden text-xl xl:inline",
                      active ? "font-bold" : "font-medium",
                    )}
                  >
                    {item.label}
                  </span>
                </span>
              </Link>
            );
          })}

          <Link
            to="/explore"
            search={{ feed: "public" }}
            aria-label="Public prayers"
            className="group flex items-center"
          >
            <span className="relative my-0.5 flex items-center gap-5 rounded-full py-3 pr-6 pl-3 transition-colors duration-150 group-hover:bg-cream/10 xl:pr-7">
              <Globe className="size-7" strokeWidth={feed === "public" && path.startsWith("/explore") ? 2.4 : 1.8} />
              <span
                className={cn(
                  "hidden text-xl xl:inline",
                  feed === "public" && path.startsWith("/explore") ? "font-bold" : "font-medium",
                )}
              >
                Public prayers
              </span>
            </span>
          </Link>

          <Link to="/$handle" params={{ handle: me?.handle }} aria-label="Me" className="group flex items-center">
            <span className="relative my-0.5 flex items-center gap-5 rounded-full py-3 pr-6 pl-3 transition-colors duration-150 group-hover:bg-cream/10 xl:pr-7">
              <User className="size-7" strokeWidth={profileActive ? 2.4 : 1.8} fill={profileActive ? "currentColor" : "none"} />
              <span className={cn("hidden text-xl xl:inline", profileActive ? "font-bold" : "font-medium")}>
                Me
              </span>
            </span>
          </Link>

          <MoreMenu />

          <SidebarGroups />

          <div className="mt-2 flex w-full flex-col items-start gap-1.5 px-1 xl:flex-row xl:items-center xl:gap-2 xl:px-3">
            <StreakBadge tone="onNavy" hideDove />
            <ThemePill />
          </div>

          <button
            type="button"
            onClick={() => {
              const groupId = path.match(/^\/communities\/([^/]+)$/)?.[1];
              openCompose(undefined, undefined, groupId);
            }}
            className="gold-glimmer mt-2 flex size-13 items-center justify-center self-start rounded-full shadow-sm active:scale-[0.96] xl:h-13 xl:w-[233px] xl:self-auto"
            aria-label="Compose prayer"
            title="Ask for prayer"
          >
            <ComposeIcon className="size-7" />
          </button>
        </nav>

        <SidebarDove />

        <Link
          to="/$handle"
          params={{ handle: me?.handle }}
          className="mb-3 flex shrink-0 items-center gap-3 rounded-full p-3 transition-colors duration-150 hover:bg-cream/10"
        >
          <UserAvatar user={me} size={40} link={false} />
          <span className="hidden min-w-0 flex-1 md:block">
            <span className="block whitespace-normal text-sm font-bold leading-tight">{me?.name}</span>
            <span className="block whitespace-normal text-sm text-chrome-muted">Edit profile</span>
          </span>
        </Link>
      </div>
    </header>
  );
}

function SidebarGroups() {
  const viewerReady = useViewerReady();
  const communities = usePrayerStore((s) => s.communities);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const groupOrder = usePrayerStore((s) => s.groupOrder);
  const setGroupOrder = usePrayerStore((s) => s.setGroupOrder);
  const meId = usePrayerStore((s) => s.currentUserId);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const mine = orderedJoined(communities, joined, groupOrder).filter((c) => viewerReady && viewerCanListGroup(c.id, meId));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const shown = editing
    ? draft.map((id) => communities.find((c) => c.id === id)).filter((c): c is (typeof communities)[number] => Boolean(c))
    : mine;
  const bind = useReorderDrag("side", "y", shown.map((c) => c.id), setDraft);
  if (mine.length === 0 && !editing) return null;
  return (
    <div className="mt-1 hidden xl:block">
      <div className="flex items-center justify-between px-3">
        <p className="text-sm font-bold text-cream/80">Groups</p>
        <button
          type="button"
          aria-label={editing ? "Done" : "Edit order"}
          onClick={() => {
            if (editing) {
              setGroupOrder(draft);
              setEditing(false);
            } else {
              setDraft(mine.map((c) => c.id));
              setEditing(true);
            }
          }}
          className="flex h-8 items-center gap-1 rounded-full px-2 text-sm font-semibold text-cream/80 hover:bg-cream/10"
        >
          {editing ? "Done" : <Pencil className="size-4" />}
        </button>
      </div>
      <ul className="max-h-48 overflow-y-auto">
        {shown.map((c, index) => (
          <li key={c.id} data-reorder-group={editing ? "side" : undefined} data-reorder-index={editing ? index : undefined} className="flex items-center">
            {editing ? (
              <>
                <button type="button" aria-label={`Move ${c.name} up`} className="flex size-8 items-center justify-center" onClick={() => setDraft((ids) => moveIndex(ids, index, index - 1))}>
                  <ChevronUp className="size-4" />
                </button>
                <button type="button" className="min-w-0 flex-1 cursor-grab touch-none truncate py-2 text-left text-sm font-semibold" {...bind(index)}>
                  {c.name}
                </button>
                <button type="button" aria-label={`Move ${c.name} down`} className="flex size-8 items-center justify-center" onClick={() => setDraft((ids) => moveIndex(ids, index, index + 1))}>
                  <ChevronDown className="size-4" />
                </button>
              </>
            ) : (
              <Link to="/communities/$id" params={{ id: c.id }} className="block truncate px-3 py-2 text-sm font-semibold hover:underline">
                {c.name}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SidebarDove() {
  const openAccolades = usePrayerStore((s) => s.setAccoladesOpen);
  return (
    <button
      type="button"
      onClick={() => openAccolades(true)}
      aria-label="View your accolades"
      className="flex min-h-0 flex-1 cursor-pointer items-center justify-center px-2 py-3"
    >
      <DoveTurn />
    </button>
  );
}

function MoreMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const setShortcuts = usePrayerStore((s) => s.setShortcutsOpen);
  const me = useCurrentUser();

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex w-full items-center"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="my-0.5 flex items-center gap-5 rounded-full py-3 pr-6 pl-3 transition-colors duration-150 group-hover:bg-cream/10 xl:pr-7">
          <CircleEllipsis className="size-7" strokeWidth={1.8} />
          <span className="hidden text-xl font-medium xl:inline">More</span>
        </span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute bottom-14 left-0 z-50 w-72 overflow-hidden rounded-xl bg-surface py-1 text-fg shadow-[0_0_0_1px_var(--color-border)] shadow-float"
        >
          <Link
            to="/$handle"
            params={{ handle: me?.handle }}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-4 px-4 py-3.5 text-[15px] font-bold hover:bg-hover"
          >
            <User className="size-5" />
            Edit profile
          </Link>
          <Link
            to="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-4 px-4 py-3.5 text-[15px] font-bold hover:bg-hover"
          >
            <Settings className="size-5" />
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              replayTutorial();
            }}
            className="flex w-full items-center gap-4 px-4 py-3.5 text-left text-[15px] font-bold hover:bg-hover"
          >
            <CircleEllipsis className="size-5" />
            Replay tutorial
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShortcuts(true);
            }}
            className="flex w-full items-center gap-4 px-4 py-3.5 text-left text-[15px] font-bold hover:bg-hover"
          >
            <Keyboard className="size-5" />
            Keyboard shortcuts
          </button>
        </div>
      ) : null}
    </div>
  );
}
