import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Ellipsis, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { CreateGroup } from "@/components/layout/home-feed-tabs";
import { HeaderAvatar, PageHeader } from "@/components/layout/page-header";
import { SearchField } from "@/components/search/search-field";
import { UserAvatar } from "@/components/user/avatar";
import { memberCountLabel, groupMembers } from "@/lib/social";
import { cardLabel } from "@/components/groups/group-manage";
import { unseenCountInGroup } from "@/lib/my-people";
import { orderedJoined, moveIndex } from "@/lib/group-order";
import { playPrayChime } from "@/lib/pray-chime";
import { isHiddenId } from "@/lib/hidden";
import { viewerCanListGroup } from "@/lib/group-access";
import { isSealedGroup } from "@/lib/prayer-warriors";
import { CHURCH_ID } from "@/lib/seed";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import type { Community, Follow, Prayer } from "@/lib/types";
import { cn } from "@/lib/utils";

const NO_HIDDEN: string[] = [];

export const Route = createFileRoute("/communities")({ component: CommunitiesLayout });

const PHOTOS: Record<string, string> = {
  c_mens: "/groups/mens.jpg",
  c_life: "/groups/life.jpg",
  c_family: "/groups/family.jpg",
  c_night: "/groups/night.jpg",
  c_healing: "/groups/healing.jpg",
  c_campus: "/groups/campus.jpg",
  c_household: "/groups/family.jpg",
  church: "/groups/chapel.jpg",
};

const LETTERS: Record<string, string> = {
  c_mens: "M",
  c_life: "L",
  c_family: "F",
  c_night: "N",
  c_healing: "H",
  c_campus: "C",
  c_household: "O",
  church: "✝",
};

/** Demo lines from friends, family, and life group. Repeats of the same person and prayer update in place. */
const ACTIVITY_SCRIPT: {
  userId: string;
  prayerId: string;
  mode: "now" | "burst" | "group" | "request" | "chapel" | "night" | "about" | "times";
  target?: string;
  count: number;
  live: boolean;
  tag?: string;
  windowMin?: number;
  seedMinutes?: number;
}[] = [
  { userId: "u_hannah", prayerId: "p_unseen_family", mode: "now", count: 1, live: true },
  { userId: "u_james", prayerId: "p_unseen_mens", mode: "group", target: "Men’s group", count: 1, live: false },
  { userId: "u_david", prayerId: "p_jordan_public", mode: "request", count: 1, live: false },
  { userId: "u_miriam", prayerId: "p3", mode: "chapel", count: 1, live: true },
  { userId: "u_eli", prayerId: "p2", mode: "night", count: 1, live: false },
  { userId: "u_ruth", prayerId: "p_unseen_life", mode: "burst", count: 8, live: false },
  { userId: "u_luke", prayerId: "p_jordan_public", mode: "request", count: 1, live: false },
  { userId: "u_sarah", prayerId: "p_mom_surgery", mode: "about", target: "Mom's surgery", count: 1, live: false, tag: "Family", seedMinutes: 2 },
  { userId: "u_caleb_t", prayerId: "p_unseen_family", mode: "times", count: 3, live: false, tag: "Family", seedMinutes: 7 },
  { userId: "u_marcus", prayerId: "p_unseen_life", mode: "about", target: "the Life Group request", count: 1, live: false, tag: "Life Group", seedMinutes: 3 },
  { userId: "u_gracekim", prayerId: "p_unseen_life", mode: "burst", count: 5, live: false, tag: "Life Group", windowMin: 10, seedMinutes: 9 },
];

type ActivityRow = {
  key: string;
  userId: string;
  prayerId: string;
  mode: (typeof ACTIVITY_SCRIPT)[number]["mode"];
  target?: string;
  count: number;
  live: boolean;
  tag?: string;
  windowMin?: number;
  minutes: number;
  fresh: boolean;
  flashId: number;
};

function activityParts(row: ActivityRow) {
  if (row.count <= 1 && row.mode === "now") return { before: "is praying now", count: null as number | null, after: "" };
  if (row.count <= 1 && row.mode === "group") return { before: `just prayed for ${row.target ?? "the group"}`, count: null, after: "" };
  if (row.mode === "about") {
    if (row.count <= 1) return { before: `prayed for ${row.target ?? "a request"}`, count: null, after: "" };
    return { before: "prayed ", count: row.count, after: ` times for ${row.target ?? "a request"}` };
  }
  if (row.count <= 1 && row.mode === "request") return { before: "prayed for your request", count: null, after: "" };
  if (row.count <= 1 && row.mode === "chapel") return { before: `is praying with ${savedName("church") || "Outpost Chapel"}`, count: null, after: "" };
  if (row.count <= 1 && row.mode === "night") return { before: "just prayed for Night Watch", count: null, after: "" };
  if (row.mode === "burst") {
    return { before: "prayed ", count: row.count, after: ` times in the last ${row.windowMin ?? 5} minutes` };
  }
  return { before: "prayed ", count: row.count, after: " times" };
}

function activityPlain(row: ActivityRow) {
  const parts = activityParts(row);
  return parts.count == null ? parts.before : `${parts.before}${parts.count}${parts.after}`;
}

function seedActivities(): ActivityRow[] {
  const script = ACTIVITY_SCRIPT.filter((item) => !isHiddenId(item.userId));
  const opening = script.slice(0, 5).map((item, index) => ({
    ...item,
    key: `seed-${item.userId}-${item.prayerId}`,
    minutes: index === 0 ? 0 : index === 1 ? 2 : index * 2,
    fresh: false,
    flashId: 0,
  }));
  const added = script.filter((item) => item.tag).map((item) => ({
    ...item,
    key: `seed-${item.userId}-${item.prayerId}`,
    minutes: item.seedMinutes ?? 2,
    fresh: false,
    flashId: 0,
  }));
  return [...opening, ...added].sort((a, b) => a.minutes - b.minutes);
}

function timeLabel(minutes: number) {
  if (minutes < 1) return "now";
  return `${minutes}m`;
}

const CHURCH_LABEL: Record<string, string> = {
  ch_outpost: "Outpost Chapel",
  ch_chicago: "Chicago Church",
  ch_boston: "Boston Church",
  ch_houston: "Houston Church",
  ch_atlanta: "Atlanta Church",
  ch_notredame: "Campus Church",
  ch_austin: "Austin Church",
  ch_phoenix: "Phoenix Church",
  ch_portland: "Portland Church",
  ch_wheaton: "Wheaton Church",
};

function isFamilyGroup(c: Community) {
  return c.kind === "family" || c.id === "c_family" || c.slug === "family";
}

function isLifeGroup(c: Community) {
  return c.kind === "life" || c.id === "c_life" || /life|small/.test(`${c.slug} ${c.name}`.toLowerCase());
}

function savedName(id: string) {
  return usePrayerStore.getState().groupProfiles?.[id]?.name?.trim() || "";
}

function churchName(me: string, joined: string[], communities: Community[]) {
  const renamed = savedName("church");
  const joinedChurch = communities.find((c) => joined.includes(c.id) && (c.kind === "church" || c.id === "church"));
  if (joinedChurch) {
    if (joinedChurch.id === "church") return renamed || "Outpost Chapel";
    return savedName(joinedChurch.id) || joinedChurch.name;
  }
  if (joined.includes("church")) return renamed || CHURCH_LABEL[CHURCH_ID[me] ?? ""] || "Outpost Chapel";
  return CHURCH_LABEL[CHURCH_ID[me] ?? ""] ?? null;
}

function liveScope(me: string, joined: string[], communities: Community[], follows: Follow[]) {
  const mine = communities.filter((c) => joined.includes(c.id));
  const inFamily = mine.some(isFamilyGroup);
  const inLife = mine.some(isLifeGroup);
  const church = churchName(me, joined, communities);
  const following = follows.filter((f) => f.followerId === me).map((f) => f.followeeId);
  const followers = new Set(follows.filter((f) => f.followeeId === me).map((f) => f.followerId));
  const mutual = following.some((id) => followers.has(id));
  const head = following.length > 0 && !mutual ? "Following" : "Friends";
  const parts = [head];
  if (inFamily) parts.push("Family");
  if (inLife) parts.push("Life Group");
  if (church) parts.push(church);
  return { label: parts.join(" · "), inFamily, inLife, church };
}

function activityGroupIds(row: ActivityRow, prayer: Prayer | undefined) {
  const ids = new Set<string>();
  if (row.tag === "Family") ids.add("c_family");
  if (row.tag === "Life Group") ids.add("c_life");
  if (row.mode === "group") ids.add("c_mens");
  if (row.mode === "chapel") ids.add("church");
  if (row.mode === "night") ids.add("c_night");
  if (prayer?.visibility === "church") ids.add("church");
  if (prayer?.communityId) ids.add(prayer.communityId);
  for (const id of prayer?.groupIds ?? []) ids.add(id);
  return [...ids];
}

function hiddenGroupName(id: string, communities: readonly Community[]) {
  const renamed = savedName(id);
  if (renamed) return renamed;
  if (id === "church") return "Outpost Chapel";
  return communities.find((c) => c.id === id)?.name ?? "Group";
}

function toastGroupHidden(groupId: string) {
  const id = `hide-group-${groupId}`;
  toast.custom(
    () => (
      <p className="flex items-center gap-2 font-sans text-sm text-[#1C1915]">
        <span>Group hidden</span>
        <span aria-hidden>·</span>
        <button
          type="button"
          className="font-bold text-[#9A6A00]"
          onClick={() => {
            usePrayerStore.getState().unhideGroup(groupId);
            toast.dismiss(id);
          }}
        >
          Undo
        </button>
      </p>
    ),
    {
      id,
      duration: 4000,
      style: {
        background: "var(--px-pop-bg, #FAFAF8)",
        color: "var(--px-pop-fg, #1C1915)",
        border: "1px solid var(--px-pop-border, #F6CC46)",
        borderRadius: "999px",
        padding: "10px 16px",
      },
    },
  );
}

function rowAllowed(row: ActivityRow, scope: { inFamily: boolean; inLife: boolean; church: string | null }) {
  if (!row.tag) return true;
  if (row.tag === "Family") return scope.inFamily;
  if (row.tag === "Life Group") return scope.inLife;
  if (/church|chapel/i.test(row.tag)) return Boolean(scope.church) && (!scope.church || row.tag === scope.church || row.tag === "Church");
  return true;
}

function CommunitiesLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (/^\/communities\/[^/]+/.test(path)) return <Outlet />;
  return <CommunitiesPage />;
}

function shortName(c: Community) {
  if (c.id === "c_mens") return "Men’s";
  if (c.id === "c_life") return "Life";
  if (c.id === "c_family") return "Family";
  return c.name;
}

function CommunitiesPage() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const communities = usePrayerStore((s) => s.communities);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const groupOrder = usePrayerStore((s) => s.groupOrder);
  const setGroupOrder = usePrayerStore((s) => s.setGroupOrder);
  const discoverPublic = usePrayerStore((s) => s.discoverPublic);
  const setDiscoverPublic = usePrayerStore((s) => s.setDiscoverPublic);
  const hiddenIds = usePrayerStore((s) => s.hiddenGroupsByUser?.[s.currentUserId] ?? NO_HIDDEN);
  const meId = usePrayerStore((s) => s.currentUserId);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const prayers = usePrayerStore((s) => s.prayers);
  const seenAt = usePrayerStore((s) => s.seenAt);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const unhideGroup = usePrayerStore((s) => s.unhideGroup);
  usePrayerStore((s) => s.groupProfiles);
  const navigate = useNavigate();
  const hiddenSet = new Set(hiddenIds);
  const listedHidden = hiddenIds.filter((id) => !isSealedGroup(id));
  const mine = orderedJoined(communities, joined, groupOrder).filter(
    (c) => viewerReady && viewerCanListGroup(c.id, meId) && (!hiddenSet.has(c.id) || isSealedGroup(c.id)),
  );
  const rest = communities.filter((c) => {
    if (isSealedGroup(c.id) || c.kind === "household") return false;
    if (!viewerReady) return true;
    return !joined.includes(c.id) && !hiddenSet.has(c.id);
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  const editingMine = draft
    .map((id) => communities.find((c) => c.id === id))
    .filter((c): c is Community => Boolean(c));
  const tiles = editing ? editingMine : mine;
  const tileFresh = (id: string) => unseenCountInGroup(prayers, id, seenAt, reported);

  return (
    <div className="bg-[#FAFAF8]">
      <PageHeader title="Communities" subtitle="Prayer groups" leading={<HeaderAvatar />} />
      <div className="px-3 pt-3 pb-2">
        <SearchField placeholder="Search people, groups, and prayers" fieldClassName="bg-white" />
        <button
          type="button"
          onClick={() => {
            if (discoverPublic) {
              setDiscoverPublic(false);
              return;
            }
            setDiscoverPublic(true);
            void navigate({ to: "/explore", search: { feed: "public" } });
          }}
          className="mt-1 px-2 text-xs font-semibold text-muted"
        >
          {discoverPublic ? "Hide public prayers" : "Discover public prayers"}
        </button>
      </div>

      <div className="flex items-center justify-between px-4 pt-2 pb-3">
        <h2 className="text-base font-extrabold text-[#1C2430]">Your groups</h2>
        <button
          type="button"
          onClick={() => {
            if (editing) {
              const kept = (groupOrder ?? joined).filter((id) => hiddenSet.has(id) && !draft.includes(id));
              setGroupOrder([...draft, ...kept]);
              setEditing(false);
            } else {
              setDraft(mine.map((c) => c.id));
              setEditing(true);
            }
          }}
          className="text-sm font-bold text-[#D9A92A]"
        >
          {editing ? "Done" : "Edit"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 px-4" data-tutorial="groups">
        {tiles.map((c, index) => (
          <GroupTile
            key={c.id}
            community={c}
            joined
            fresh={tileFresh(c.id)}
            editing={editing}
            onLeft={() => setDraft((ids) => moveIndex(ids, index, index - 1))}
            onRight={() => setDraft((ids) => moveIndex(ids, index, index + 1))}
          />
        ))}
        {editing || hiddenSet.has("church") ? null : (
          <GroupTile
            community={{
              id: "church",
              name: "Outpost Chapel",
              slug: "church",
              description: "Your church",
              hue: 210,
              extraMembers: 0,
              kind: "church",
            }}
            joined
            church
            fresh={tileFresh("church")}
          />
        )}
        {editing
          ? null
          : rest.map((c) => (
              <GroupTile key={c.id} community={c} joined={false} fresh={0} />
            ))}
        {editing ? null : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D9A92A] bg-white text-[#D9A92A]"
          >
            <Plus className="size-7" strokeWidth={1.8} />
            <span className="text-sm font-semibold text-[#3a2a08]">Create</span>
          </button>
        )}
      </div>
      {creating ? (
        <div className="mt-3">
          <CreateGroup onClose={() => setCreating(false)} onCreated={() => setCreating(false)} />
        </div>
      ) : null}

      <ActivityFeed hiddenIds={hiddenIds} />

      {listedHidden.length > 0 ? (
        <div className="px-4 pt-6 pb-28">
          <button
            type="button"
            onClick={() => setShowHidden((open) => !open)}
            className="text-sm font-semibold text-muted"
            aria-expanded={showHidden}
          >
            Hidden groups ({listedHidden.length})
          </button>
          {showHidden ? (
            <ul className="mt-3 overflow-hidden rounded-2xl border border-[#D9A92A] bg-white">
              {listedHidden.map((id) => (
                <li key={id} className="flex items-center justify-between gap-3 border-b border-[#E7E2D8] px-3 py-2.5 last:border-b-0">
                  <span className="min-w-0 truncate text-sm font-semibold text-[#1C2430]">
                    {hiddenGroupName(id, communities)}
                  </span>
                  <button
                    type="button"
                    onClick={() => unhideGroup(id)}
                    className="shrink-0 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 py-1 text-sm font-bold text-[#3a2a08]"
                  >
                    Unhide
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ActivityFeed({ hiddenIds }: { hiddenIds: readonly string[] }) {
  const viewerReady = useViewerReady();
  const users = usePrayerStore((s) => s.users);
  const prayers = usePrayerStore((s) => s.prayers);
  const togglePray = usePrayerStore((s) => s.togglePray);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const communities = usePrayerStore((s) => s.communities);
  const follows = usePrayerStore((s) => s.follows);
  const me = usePrayerStore((s) => s.currentUserId);
  usePrayerStore((s) => s.groupProfiles);
  const scope = liveScope(me, joined, communities, follows);
  const [rows, setRows] = useState<ActivityRow[]>(seedActivities);
  const [open, setOpen] = useState<ActivityRow | null>(null);
  const [prayedKey, setPrayedKey] = useState<string | null>(null);
  const cursor = useRef(5);
  const hiddenSet = new Set(hiddenIds);

  useEffect(() => {
    const timer = window.setInterval(() => {
      let next = ACTIVITY_SCRIPT[cursor.current % ACTIVITY_SCRIPT.length]!;
      let guard = 0;
      while (isHiddenId(next.userId) && guard < ACTIVITY_SCRIPT.length) {
        cursor.current += 1;
        guard += 1;
        next = ACTIVITY_SCRIPT[cursor.current % ACTIVITY_SCRIPT.length]!;
      }
      cursor.current += 1;
      if (isHiddenId(next.userId)) return;
      setRows((prev) => {
        const same = prev.findIndex((row) => row.userId === next.userId && row.prayerId === next.prayerId);
        if (same >= 0) {
          return prev.map((row, index) =>
            index === same ? { ...row, count: row.count + 1, flashId: row.flashId + 1, fresh: false } : row,
          );
        }
        const item: ActivityRow = {
          ...next,
          key: `live-${next.userId}-${next.prayerId}`,
          minutes: 0,
          fresh: true,
          flashId: 0,
        };
        return [
          item,
          ...prev.map((row) => ({
            ...row,
            fresh: false,
            minutes: row.minutes < 1 ? 2 : Math.min(row.minutes + 2, 14),
          })),
        ].slice(0, 12);
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  const liveOpen = open ? (rows.find((row) => row.key === open.key) ?? open) : null;
  const openedUser = liveOpen ? users.find((u) => u.id === liveOpen.userId) : undefined;
  const openedPrayer = liveOpen ? prayers.find((p) => p.id === liveOpen.prayerId) : undefined;
  const visibleRows = rows.filter((row) => {
    if (!rowAllowed(row, scope)) return false;
    if (isHiddenId(row.userId)) return false;
    const prayer = prayers.find((p) => p.id === row.prayerId);
    return !activityGroupIds(row, prayer).some((id) => hiddenSet.has(id));
  });

  if (!viewerReady) return null;

  return (
    <section className="mt-6" aria-label="Live prayer activity">
      <style>{`
        @keyframes px-activity-in {
          from { opacity: 0; transform: translateY(-12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes px-count-flash {
          0% { color: #9A6A00; background-color: rgba(246, 204, 70, 0.55); }
          100% { color: inherit; background-color: transparent; }
        }
        @keyframes px-gold-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.45); }
        }
        @keyframes px-row-bing {
          0% { box-shadow: inset 0 0 0 0 #F6CC46, inset 0 0 0 rgba(246, 204, 70, 0); }
          18% { box-shadow: inset 0 0 0 2px #F6CC46, inset 0 0 18px rgba(246, 204, 70, 0.75); }
          100% { box-shadow: inset 0 0 0 2px rgba(246, 204, 70, 0), inset 0 0 0 rgba(246, 204, 70, 0); }
        }
      `}</style>
      <div className="flex items-start gap-2 px-4">
        <span className="relative mt-[7px] flex size-2.5 shrink-0">
          <span className="absolute inset-0 rounded-full bg-[#F6CC46]" style={{ animation: "px-gold-pulse 1.6s ease-in-out infinite" }} />
        </span>
        <h2 className="shrink-0 text-base font-extrabold leading-tight text-[#1C2430]">Live</h2>
        <span className="min-w-0 flex-1 text-xs font-semibold leading-snug text-muted">{scope.label}</span>
      </div>
      <ul className="mt-2 overflow-hidden">
        {visibleRows.map((row) => {
          const user = users.find((u) => u.id === row.userId);
          if (!user || isHiddenId(user?.id)) return null;
          return (
            <li
              key={row.key}
              style={row.fresh ? { animation: "px-activity-in 420ms ease" } : undefined}
            >
              <button
                type="button"
                onClick={() => {
                  setPrayedKey(null);
                  setOpen(row);
                }}
                className="relative flex w-full items-center gap-3 border-b border-[#E7E2D8] px-4 py-3 text-left"
              >
                {row.flashId > 0 ? (
                  <span
                    key={row.flashId}
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{ animation: "px-row-bing 0.6s ease forwards" }}
                  />
                ) : null}
                <UserAvatar user={user} size={44} link={false} className="!rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline gap-1">
                    <span className="truncate text-sm font-extrabold text-[#1C2430]">{user?.name}</span>
                    {row.tag ? <span className="shrink-0 text-xs font-medium text-muted">· {row.tag}</span> : null}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm text-[#3d4654]">
                    {row.live ? (
                      <span
                        className="size-2 shrink-0 rounded-full bg-[#F6CC46]"
                        style={{ animation: "px-gold-pulse 1.6s ease-in-out infinite" }}
                        aria-hidden
                      />
                    ) : null}
                    <span className="truncate">
                      {(() => {
                        const parts = activityParts(row);
                        if (parts.count == null) return parts.before;
                        return (
                          <>
                            {parts.before}
                            <span
                              key={row.flashId}
                              className="rounded-sm font-bold tabular-nums"
                              style={row.flashId > 0 ? { animation: "px-count-flash 1.2s ease" } : undefined}
                            >
                              {parts.count}
                            </span>
                            {parts.after}
                          </>
                        );
                      })()}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted">{timeLabel(row.minutes)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {liveOpen && openedUser
        ? createPortal(
            <div
              className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 sm:items-center"
              onClick={() => setOpen(null)}
            >
              <div
                role="dialog"
                aria-label={`${openedUser.name} ${activityPlain(liveOpen)}`}
                className="w-full max-w-md rounded-t-3xl bg-[#FAFAF8] px-5 pt-5 pb-8 shadow-xl sm:rounded-3xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <UserAvatar user={openedUser} size={48} className="!rounded-xl" />
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-[#1C2430]">{openedUser.name}</p>
                    <p className="text-sm text-[#3d4654]">{activityPlain(liveOpen)}</p>
                  </div>
                </div>
                {openedPrayer ? (
                  <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-[#1C2430]">{openedPrayer.text}</p>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (openedPrayer) togglePray(openedPrayer.id);
                    playPrayChime();
                    setPrayedKey(liveOpen.key);
                  }}
                  className="mt-5 h-11 w-full rounded-full bg-[#F6CC46] text-sm font-bold text-[#3A2A05]"
                >
                  {prayedKey === liveOpen.key ? "Prayed" : "Pray too"}
                </button>
                {openedPrayer ? (
                  <Link
                    to="/prayer/$id"
                    params={{ id: openedPrayer.id }}
                    className="mt-3 block text-center text-sm font-semibold text-[#4FA3D9]"
                    onClick={() => setOpen(null)}
                  >
                    Open prayer
                  </Link>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}

function GroupTile({
  community,
  joined,
  church = false,
  fresh,
  editing = false,
  onLeft,
  onRight,
}: {
  community: Community;
  joined: boolean;
  church?: boolean;
  fresh: number;
  editing?: boolean;
  onLeft?: () => void;
  onRight?: () => void;
}) {
  const photo = usePrayerStore((s) => s.groupProfiles?.[community.id]?.image) || PHOTOS[community.id];
  const edited = usePrayerStore((s) => s.groupProfiles?.[community.id]?.name);
  const letter = edited?.trim()
    ? edited?.trim().slice(0, 1).toUpperCase()
    : (LETTERS[community.id] ?? community.name.slice(0, 1));
  const blue = community.id === "c_life" || community.id === "c_night" || community.id === "church";
  const users = usePrayerStore((s) => s.users);
  const memberIds = usePrayerStore((s) => s.memberships?.[community.id] ?? []);
  const memberCount = groupMembers(community.id, users, memberIds).length;
  const label = cardLabel(community.id, community.name, edited);
  const subtitle = church ? "Church" : joined ? memberCountLabel(memberCount) : "Join";
  const hideGroup = usePrayerStore((s) => s.hideGroup);
  const [menu, setMenu] = useState(false);
  const body = (
    <>
      <span className="relative block aspect-[5/4] overflow-hidden bg-[#E7E2D8]">
        {photo ? (
          <img src={photo} alt="" className="size-full object-cover" />
        ) : (
          <img src="/groups/life.jpg" alt="" className="size-full object-cover" />
        )}
        {fresh > 1 ? (
          <span className="absolute top-1.5 right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E5484D] px-1 text-[11px] font-bold text-white">
            {fresh > 9 ? "9+" : fresh}
          </span>
        ) : fresh === 1 ? (
          <span className="absolute top-2 right-2 size-2.5 rounded-full bg-[#E5484D]" />
        ) : null}
        <span
          className={cn(
            "absolute bottom-2 left-2 flex size-8 items-center justify-center rounded-lg text-sm font-extrabold shadow-sm",
            blue ? "bg-[#4FA3D9] text-white" : "bg-[#F6CC46] text-[#3a2a08]",
          )}
        >
          {letter}
        </span>
      </span>
      <span className="block px-1.5 py-2 text-center">
        <span className="block truncate text-sm font-extrabold text-[#1C2430]">{label}</span>
        <span className="block text-xs text-muted">{subtitle}</span>
      </span>
    </>
  );
  if (editing) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#D9A92A] bg-white">
        {body}
        <span className="flex justify-center gap-1 pb-2">
          <button type="button" aria-label={`Move ${community.name} left`} onClick={onLeft} className="flex size-7 items-center justify-center rounded-full text-[#D9A92A]">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label={`Move ${community.name} right`} onClick={onRight} className="flex size-7 items-center justify-center rounded-full text-[#D9A92A]">
            <ChevronRight className="size-4" />
          </button>
        </span>
      </div>
    );
  }
  return (
    <div className="relative">
      <Link
        to="/communities/$id"
        params={{ id: community.id }}
        className="block overflow-hidden rounded-2xl border border-[#D9A92A] bg-white"
      >
        {body}
      </Link>
      <button
        type="button"
        aria-label={`Options for ${label}`}
        aria-expanded={menu}
        onClick={() => setMenu((open) => !open)}
        className="absolute top-1.5 left-1.5 z-10 flex size-7 items-center justify-center rounded-full border border-[#D9A92A] bg-[#FAFAF8]/95 text-[#1C2430]"
      >
        <Ellipsis className="size-4" />
      </button>
      {menu ? (
        <>
          <button type="button" aria-label="Close group options" className="fixed inset-0 z-20 cursor-default" onClick={() => setMenu(false)} />
          <button
            type="button"
            onClick={() => {
              setMenu(false);
              hideGroup(community.id);
              toastGroupHidden(community.id);
            }}
            className="absolute top-9 left-0 z-30 whitespace-nowrap rounded-xl border border-[#D9A92A] bg-[#FAFAF8] px-3 py-2 text-left text-sm font-semibold text-[#1C1915] shadow-sm"
          >
            Hide group
          </button>
        </>
      ) : null}
    </div>
  );
}
