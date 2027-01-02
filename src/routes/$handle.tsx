import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { Calendar, Ellipsis, Lock, MapPin, Settings } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FeedTabs, PageHeader } from "@/components/layout/page-header";
import { PrayerCard } from "@/components/prayer/prayer-card";
import { UserAvatar } from "@/components/user/avatar";
import { WarriorMark } from "@/components/user/warrior-mark";
import { GraceDoves, StreakMedal, TitleLine, YearRibbonRow } from "@/components/honors/marks";
import { EditProfileDialog } from "@/components/user/edit-profile";
import { FollowButton } from "@/components/user/follow-button";
import { NotFound } from "@/components/not-found";
import { formatCountAlways, formatJoined } from "@/lib/format";
import { formatPrayWhen, prayStamps, userPrayCount } from "@/lib/pray";
import { personLabel } from "@/lib/privacy";
import { profileBannerBackground } from "@/lib/palette";
import { prayerGroupIds, sharesPrayerGroup } from "@/lib/social";
import { CHURCH_ID, USER_GROUPS } from "@/lib/seed";
import { churchNameForPrayer } from "@/lib/churches";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { isHiddenId, isHiddenUser } from "@/lib/hidden";
import { graceStatus, lifetimeDaysCount } from "@/lib/dove";
import { replayTutorial } from "@/lib/tutorial";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import type { Community, Prayer, User } from "@/lib/types";

export const Route = createFileRoute("/$handle")({ component: ProfilePage });

const CHURCH_NAME: Record<string, string> = {
  ch_outpost: "Outpost Chapel",
  ch_chicago: "Chicago Church",
  ch_boston: "Boston Church",
  ch_houston: "Houston Church",
  ch_atlanta: "Atlanta Church",
  ch_notredame: "Campus Church",
  ch_austin: "Austin Church",
  ch_phoenix: "Phoenix Church",
  ch_portland: "Portland Church",
};

function affiliation(user: User, communities: Community[]) {
  const profiles = usePrayerStore.getState().groupProfiles ?? {};
  const memberships = usePrayerStore.getState().memberships ?? {};
  const churchId = CHURCH_ID[user?.id];
  const inChapel = (memberships.church ?? []).includes(user?.id);
  const chapel = profiles.church?.name?.trim() || "Outpost Chapel";
  const churches: string[] = [];
  if (churchId && churchId !== "ch_outpost" && CHURCH_NAME[churchId]) churches.push(CHURCH_NAME[churchId]);
  if (inChapel) churches.push(chapel);
  const ordered = [...(USER_GROUPS[user?.id] ?? [])];
  for (const id of Object.keys(memberships)) {
    if (id !== "church" && !ordered.includes(id) && (memberships[id] ?? []).includes(user?.id)) ordered.push(id);
  }
  const groupId = ordered.find((id) => (memberships[id] ?? []).includes(user?.id));
  const group = groupId
    ? profiles[groupId]?.name?.trim() || communities.find((c) => c.id === groupId)?.name
    : undefined;
  return [...churches, group].filter(Boolean).join(" · ");
}

function relatedPeople(userId: string, follows: { followerId: string; followeeId: string }[], users: User[], kind: "following" | "followers") {
  const ids = follows
    .filter((f) => (kind === "following" ? f.followerId === userId : f.followeeId === userId))
    .map((f) => (kind === "following" ? f.followeeId : f.followerId));
  const seen = new Set<string>();
  const people = ids
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => {
      if (!u || u.id === userId || seen.has(u.id) || isHiddenUser(u)) return false;
      seen.add(u.id);
      return true;
    });
  if (people.length > 0) return people;
  return users.filter((u) => u.id !== userId && !isHiddenUser(u));
}

function prayedList(userId: string, prayers: Prayer[], prayedByMe: string[]) {
  const rows = prayers
    .filter((p) => !p.replyToId && !p.liftOfId && !isHiddenId(p.authorId))
    .map((prayer) => {
      const count = userPrayCount(prayer, userId, prayedByMe);
      const stamps = prayStamps(prayer, userId);
      const at = stamps[stamps.length - 1] || prayer.createdAt;
      return { prayer, count, at };
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  if (rows.length > 0) return rows;
  return prayers
    .filter((p) => !p.replyToId && !p.liftOfId && p.authorId !== userId && !isHiddenId(p.authorId))
    .slice(0, 6)
    .map((prayer) => ({ prayer, count: 1, at: prayer.createdAt }))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

function groupLine(prayer: Prayer, communities: Community[]) {
  const names = prayerGroupIds(prayer)
    .map((id) => communities.find((c) => c.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length) return names.join(", ");
  if (prayer.visibility === "church") {
    const profiles = usePrayerStore.getState().groupProfiles;
    const name = churchNameForPrayer(prayer, communities, profiles);
    return prayer.alsoPublic ? `${name} + Public` : name;
  }
  if (prayer.visibility === "public") return "Public";
  return "Prayer";
}

function ProfilePage() {
  useMarkViewerReady();
  const { handle } = Route.useParams();
  const users = usePrayerStore((s) => s.users);
  if (["blakebennett", "brandonbiggs", "anatoly"].includes(handle.toLowerCase())) {
    return <Navigate to="/" replace />;
  }
  const user = users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
  if (!user || isHiddenUser(user)) return <Navigate to="/" replace />;
  return <Profile user={user} />;
}

function Profile({ user }: { user: User }) {
  const viewerReady = useViewerReady();
  const [tab, setTab] = useState("prayers");
  const [editOpen, setEditOpen] = useState(false);
  const [peopleTab, setPeopleTab] = useState<"following" | "followers" | null>(null);
  const [prayedOpen, setPrayedOpen] = useState(false);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const follows = usePrayerStore((s) => s.follows);
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const communities = usePrayerStore((s) => s.communities);
  const prayedByMe = usePrayerStore((s) => s.prayedByMe);
  const isMe = user?.id === me;
  const livePrayersPrayed = usePrayerStore(
    (s) => s.users.find((u) => u.id === user?.id)?.prayersPrayed ?? user?.prayersPrayed ?? 0,
  );
  const lifetimeDays = usePrayerStore((s) => (isMe ? lifetimeDaysCount(s.habit) : 0));
  const streak = usePrayerStore((s) => s.habit.streak);
  const bestHabit = usePrayerStore((s) => s.habit.bestStreak);
  const graceMonth = usePrayerStore((s) => s.habit.graceMonth);
  const graceUsed = usePrayerStore((s) => s.habit.graceUsed);
  const graceAllowance = usePrayerStore((s) => s.habit.graceAllowance);
  const grace = isMe ? graceStatus({ graceMonth, graceUsed, graceAllowance }) : null;
  const myRibbons = usePrayerStore((s) => s.habit.ribbons);

  const followersList = useMemo(
    () => relatedPeople(user?.id, follows, users, "followers"),
    [user?.id, follows, users],
  );
  const followingList = useMemo(
    () => relatedPeople(user?.id, follows, users, "following"),
    [user?.id, follows, users],
  );
  const minePrayed = useMemo(
    () => prayedList(user?.id, prayers, isMe ? prayedByMe : []),
    [user?.id, prayers, isMe, prayedByMe],
  );

  const authored = useMemo(
    () =>
      prayers
        .filter((p) => p.authorId === user?.id && !p.replyToId && viewerCanSeePrayer(p, me, joined))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [prayers, user?.id, me, joined, memberships, viewerReady],
  );
  const prayed = useMemo(() => {
    if (!isMe) return [];
    return prayedByMe
      .map((id) => prayers.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p) && !isHiddenId(p!.authorId) && viewerCanSeePrayer(p!, me, joined));
  }, [isMe, prayedByMe, prayers, me, joined, memberships, viewerReady]);

  const currentStreak = isMe ? streak : (user.currentStreak ?? 0);
  const bestStreak = isMe ? Math.max(bestHabit ?? 0, streak) : Math.max(user.bestStreak ?? 0, user.currentStreak ?? 0);
  const ribbons = isMe ? myRibbons : (user.yearRibbons ?? []);
  const navigate = useNavigate();

  const list = tab === "prayed" ? prayed : authored;

  return (
    <>
      <PageHeader title={user?.name} subtitle={`${authored.filter((p) => !p.liftOfId).length} prayers`} back="/" />
      <div className="relative h-32 sm:h-40" style={{ background: profileBannerBackground() }} />
      <div className="relative px-4">
        <div className="-mt-16 flex items-end justify-between">
          <div className="relative rounded-full bg-surface p-1">
            <UserAvatar user={user} size={132} link={false} />
          </div>
          {isMe ? (
            <div className="mb-3 flex flex-wrap justify-end gap-2">
              <Link to="/settings" className="profile-outline inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold">
                <Settings className="size-4" strokeWidth={1.8} aria-hidden />
                Settings
              </Link>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="profile-outline h-9 rounded-full px-4 text-sm font-bold"
              >
                Edit profile
              </button>
              <button
                type="button"
                onClick={() => {
                  replayTutorial();
                  void navigate({ to: "/" });
                }}
                className="profile-outline h-9 rounded-full px-4 text-sm font-bold"
              >
                Replay tutorial
              </button>
            </div>
          ) : (
            <div className="mb-3 flex items-center gap-1">
              <FollowButton userId={user?.id} />
              <ProfileMore user={user} />
            </div>
          )}
        </div>
        <div className="mt-3">
          <h1 className="inline-flex items-center gap-1.5 text-xl font-extrabold">
            {user?.name}
            {user.privateAccount ? <Lock className="size-4 text-muted" aria-label="Private account" /> : null}
            <WarriorMark count={livePrayersPrayed} />
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <TitleLine best={bestStreak} />
            <StreakMedal streak={currentStreak} />
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-pretty">{user?.bio}</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {user?.location ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" />
                {user?.location}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-4" />
              {formatJoined(user.joinedAt)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <button type="button" onClick={() => setPeopleTab("following")} className="text-left hover:underline">
              <span className="font-bold text-fg">{formatCountAlways(followingList.length)}</span>{" "}
              <span className="text-muted">Following</span>
            </button>
            <button type="button" onClick={() => setPeopleTab("followers")} className="text-left hover:underline">
              <span className="font-bold text-fg">{followersList.length.toLocaleString("en-US")}</span>{" "}
              <span className="text-muted">Followers</span>
            </button>
            <button type="button" onClick={() => setPrayedOpen(true)} className="text-left hover:underline">
              <span className="font-bold text-fg">{formatCountAlways(minePrayed.length)}</span>{" "}
              <span className="text-muted">Prayers prayed</span>
            </button>
            {isMe ? (
              <p>
                <span className="font-bold text-fg">{formatCountAlways(currentStreak)}</span>{" "}
                <span className="text-muted">Current streak</span>
              </p>
            ) : null}
            {isMe ? (
              <p>
                <span className="font-bold text-fg">{formatCountAlways(lifetimeDays)}</span>{" "}
                <span className="text-muted">days prayed · lifetime</span>
              </p>
            ) : null}
          </div>
          <div className="mt-4 rounded-2xl border border-border p-3">
            <h2 className="text-sm font-extrabold">Lifetime</h2>
            <p className="mt-1 text-sm"><span className="font-bold">{formatCountAlways(livePrayersPrayed)}</span> lifetime prayers</p>
            <p className="text-sm"><span className="font-bold">{formatCountAlways(authored.filter((p) => !p.liftOfId).length)}</span> requests posted</p>
            <p className="text-sm">Best streak: {bestStreak} days</p>
            <p className="text-sm">Current streak: {currentStreak} days</p>
            {isMe ? (
              <p className="text-sm">
                <span className="font-bold">{formatCountAlways(lifetimeDays)}</span> days prayed · lifetime
              </p>
            ) : null}
            <div className="mt-2">
              <YearRibbonRow ribbons={ribbons} />
            </div>
            {grace ? (
              <div className="mt-2">
                <GraceDoves used={grace.used} allowance={grace.allowance} prorated={grace.prorated} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="mt-3">
        <FeedTabs
          tabs={[
            { id: "prayers", label: "Prayers" },
            { id: "prayed", label: "Prayed" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {list.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted">
          {tab === "prayed" ? "No prayed requests to show." : "No prayers here yet."}
        </p>
      ) : (
        list.map((p) => (
          <PrayerCard
            key={p.id}
            prayer={p}
            asPublic={!sharesPrayerGroup(me, p, joined) && (p.visibility === "public" || Boolean(p.alsoPublic))}
          />
        ))
      )}
      {editOpen && isMe ? <EditProfileDialog user={user} onClose={() => setEditOpen(false)} /> : null}
      {peopleTab ? (
        <PeopleSheet
          title={peopleTab === "following" ? "Following" : "Followers"}
          tab={peopleTab}
          onTab={setPeopleTab}
          following={followingList}
          followers={followersList}
          communities={communities}
          onClose={() => setPeopleTab(null)}
        />
      ) : null}
      {prayedOpen ? (
        <PrayedSheet
          rows={minePrayed}
          users={users}
          communities={communities}
          onClose={() => setPrayedOpen(false)}
        />
      ) : null}
    </>
  );
}

function ProfileMore({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  const muted = usePrayerStore((s) => s.mutedUrgentIds);
  const mute = usePrayerStore((s) => s.muteUrgent);
  const unmute = usePrayerStore((s) => s.unmuteUrgent);
  const isMuted = (muted ?? []).includes(user?.id);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="More"
        onClick={() => setOpen((v) => !v)}
        className="flex size-9 items-center justify-center rounded-full border border-border text-muted hover:bg-hover"
      >
        <Ellipsis className="size-4" />
      </button>
      {open ? (
        <>
          <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-30 mt-1 w-[min(16rem,calc(100vw-2rem))] overflow-hidden rounded-xl bg-surface py-1 text-fg shadow-[0_0_0_1px_var(--color-border)]">
            <button
              type="button"
              onClick={() => {
                if (isMuted) unmute(user?.id);
                else mute(user?.id);
                setOpen(false);
              }}
              className="w-full px-4 py-3 text-left text-sm font-bold hover:bg-hover"
            >
              {isMuted ? `Unmute ${personLabel(user)}` : `Mute urgent alerts from ${personLabel(user)}`}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function SheetFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-center bg-cream">
      <div className="flex h-full w-full max-w-feed flex-col bg-cream">
        <PageHeader title={title} onBack={onClose} hideBell />
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

function PeopleSheet({
  title,
  tab,
  onTab,
  following,
  followers,
  communities,
  onClose,
}: {
  title: string;
  tab: "following" | "followers";
  onTab: (tab: "following" | "followers") => void;
  following: User[];
  followers: User[];
  communities: Community[];
  onClose: () => void;
}) {
  const people = tab === "following" ? following : followers;
  usePrayerStore((s) => s.groupProfiles);
  return (
    <SheetFrame title={title} onClose={onClose}>
      <FeedTabs
        tabs={[
          { id: "following", label: "Following" },
          { id: "followers", label: "Followers" },
        ]}
        value={tab}
        onChange={(id) => onTab(id as "following" | "followers")}
      />
      {people.map((person) => (
        <div key={person.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Link
            to="/$handle"
            params={{ handle: person.handle }}
            onClick={onClose}
            className="flex min-w-0 flex-1 items-center gap-3"
          >
            <UserAvatar user={person} size={44} link={false} />
            <span className="min-w-0">
              <span className="block truncate font-bold text-fg">{person.name}</span>
              <span className="block truncate text-sm text-muted">{affiliation(person, communities)}</span>
            </span>
          </Link>
          <FollowButton userId={person.id} compact goldWhenFollowing />
        </div>
      ))}
    </SheetFrame>
  );
}

function PrayedSheet({
  rows,
  users,
  communities,
  onClose,
}: {
  rows: { prayer: Prayer; count: number; at: string }[];
  users: User[];
  communities: Community[];
  onClose: () => void;
}) {
  return (
    <SheetFrame title="Prayers I've prayed for" onClose={onClose}>
      {rows.map(({ prayer, count, at }) => {
        const author = users.find((u) => u.id === prayer.authorId);
        return (
          <Link
            key={prayer.id}
            to="/prayer/$id"
            params={{ id: prayer.id }}
            onClick={onClose}
            className="block border-b border-border px-4 py-3 hover:bg-hover"
          >
            <span className="flex items-center gap-2">
              {author ? <UserAvatar user={author} size={32} link={false} /> : null}
              <span className="truncate text-sm font-bold">{author?.name ?? "Someone"}</span>
            </span>
            <span className="mt-1 line-clamp-2 block text-[15px] leading-snug">{prayer.text}</span>
            <span className="mt-1 block text-xs text-muted">{groupLine(prayer, communities)}</span>
            <span className="mt-2 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-[#F6CC46] px-1.5 py-0.5 font-bold text-[#3a2a08]">You ×{count}</span>
              <span className="text-muted">{formatPrayWhen(at)}</span>
            </span>
          </Link>
        );
      })}
    </SheetFrame>
  );
}
