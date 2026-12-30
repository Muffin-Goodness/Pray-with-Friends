import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Composer } from "@/components/prayer/composer";
import { PrayerCard } from "@/components/prayer/prayer-card";
import { GroupWeekCard } from "@/components/groups/community-moments";
import { DINNER_PROMPT } from "@/lib/group-week";
import { NotFound, PrivateHold } from "@/components/not-found";
import { AddPeopleScreen, EditGroupButton, EditGroupScreen, MembersScreenFor } from "@/components/groups/group-manage";
import { isGroupMember } from "@/lib/group-access";
import { rankFeed } from "@/lib/my-people";
import { groupMembers, memberCountLabel, prayerGroupIds } from "@/lib/social";
import { isHiddenId, brandonVisibleOnPrayer } from "@/lib/hidden";
import { isSealedGroup } from "@/lib/prayer-warriors";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { usePrayerStore, markScopeWhenReady } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/communities/$id")({ component: CommunityPage });

const DEFAULT_GROUP_IMAGE: Record<string, string> = {
  c_mens: "/groups/mens.jpg",
  c_life: "/groups/life.jpg",
  c_family: "/groups/family.jpg",
  c_night: "/groups/night.jpg",
  c_healing: "/groups/healing.jpg",
  c_campus: "/groups/campus.jpg",
  c_household: "/groups/family.jpg",
  church: "/groups/chapel.jpg",
};

function CommunityPage() {
  const { id } = Route.useParams();
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const isChurch = id === "church";
  const [screen, setScreen] = useState<"page" | "edit" | "members" | "add">("page");
  const [membersFrom, setMembersFrom] = useState<"page" | "edit">("page");
  const found = usePrayerStore((s) => s.communities.find((c) => c.id === id));
  const community = isChurch
    ? {
        id: "church",
        name: "Outpost Chapel",
        slug: "church",
        description: "Your church.",
        hue: 210,
        extraMembers: 0,
        kind: "church" as const,
      }
    : found;
  const me = usePrayerStore((s) => s.currentUserId);
  const users = usePrayerStore((s) => s.users);
  const toggle = usePrayerStore((s) => s.toggleJoin);
  const allPrayers = usePrayerStore((s) => s.prayers);
  const muted = usePrayerStore((s) => s.mutedUrgentIds);
  const memberships = usePrayerStore((s) => s.memberships);
  useEffect(() => markScopeWhenReady(id), [id]);
  const prayers = useMemo(
    () =>
      rankFeed(
        allPrayers.filter(
          (p) =>
            !p.replyToId &&
            !p.liftOfId &&
            (isChurch
              ? p.visibility === "church" && viewerCanSeePrayer(p, me, [])
              : prayerGroupIds(p).includes(id) && viewerCanSeePrayer(p, me, [])) &&
            (!isHiddenId(p.authorId) || brandonVisibleOnPrayer(p.authorId, p, me)),
        ),
        muted ?? [],
      ),
    [allPrayers, id, isChurch, me, memberships, muted, viewerReady],
  );

  const profiles = usePrayerStore((s) => s.groupProfiles);
  const leaders = usePrayerStore((s) => s.leaders);
  const profile = profiles?.[id];
  const displayName = profile?.name?.trim() || community?.name || (isChurch ? "Outpost Chapel" : "");
  const memberIds = memberships?.[id] ?? [];
  const isLeader = leaders?.[id] === me;
  const canSee = isGroupMember(id, me);
  const membersOnly = isSealedGroup(id) || community?.kind === "household";
  if (!viewerReady && membersOnly) return <PrivateHold />;

  if (!community || (isSealedGroup(id) && !canSee)) return <NotFound />;

  const members = groupMembers(id, users, memberIds);
  const countLabel = memberCountLabel(members.length);
  const named = { ...community, name: displayName };

  if (screen === "edit" && isLeader) {
    return (
      <EditGroupScreen
        community={named}
        title={displayName}
        image={profile?.image || DEFAULT_GROUP_IMAGE[id]}
        memberCount={members.length}
        savedName={profile?.name}
        onCancel={() => setScreen("page")}
        onMembers={() => {
          setMembersFrom("edit");
          setScreen("members");
        }}
        onSaved={() => setScreen("page")}
      />
    );
  }
  if (screen === "add" && isLeader && !isSealedGroup(id)) {
    return (
      <AddPeopleScreen
        groupId={id}
        groupName={displayName}
        memberIds={[...memberIds]}
        onDone={() => setScreen("members")}
      />
    );
  }
  if (screen === "members") {
    return (
      <MembersScreenFor
        groupId={id}
        title={`${displayName} members`}
        members={members}
        leaderId={leaders?.[id] ?? me}
        onBack={() => setScreen(membersFrom)}
        onAdd={() => setScreen("add")}
      />
    );
  }

  const open = canSee;

  return (
    <>
      <PageHeader title={displayName} back="/communities" />
      <div className="border-b border-border px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold">{displayName}</h2>
            {community.description ? (
              <p className="mt-1 text-sm leading-relaxed text-pretty text-muted">{community.description}</p>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setMembersFrom("page");
                setScreen("members");
              }}
              className="mt-2 text-sm font-semibold text-primary hover:underline"
            >
              {countLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/communities/${community.id}`;
                void navigator.clipboard.writeText(url).then(
                  () => toast("Link copied"),
                  () => toast("Link copied"),
                );
              }}
              className="mt-1 block max-w-full truncate text-left text-sm font-semibold text-primary hover:underline"
            >
              Copy invite link
            </button>
            {isLeader ? <EditGroupButton onClick={() => setScreen("edit")} /> : null}
          </div>
          {isChurch || isSealedGroup(id) ? null : (
          <button
            type="button"
            onClick={() => toggle(community.id)}
            className={cn(
              "h-9 shrink-0 rounded-full px-4 text-sm font-bold",
              canSee ? "border border-border text-fg" : "bg-primary text-primary-fg",
            )}
          >
            {canSee ? "Joined" : "Join"}
          </button>
          )}
        </div>
      </div>
      {community.kind === "household" && open ? (
        <div className="border-b border-[#D9A92A] bg-[#FAFAF8] px-4 py-3">
          <p className="text-sm font-extrabold text-[#3a2a08]">Family circle</p>
          <p className="mt-1 text-sm text-[#3A3A3A]">Private to this household. Only people in the circle can see these prayers.</p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-[#1C1915]">{DINNER_PROMPT}</p>
        </div>
      ) : null}
      {open ? <GroupWeekCard groupId={community.id} /> : null}
      {community.kind === "household" && !open ? (
        <p className="px-4 py-8 text-sm text-muted">This family circle is private.</p>
      ) : open ? (
        <Composer placeholder="Write a prayer for this group" communityId={community.id} />
      ) : (
        <p className="border-b border-border px-4 py-4 text-sm text-muted">
          Join this group to write a prayer for it.
        </p>
      )}
      {!open ? null : prayers.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted">No prayers in this group yet.</p>
      ) : (
        prayers.map((p) => <PrayerCard key={p.id} prayer={p} threadGroupId={community.id} showChain />)
      )}
    </>
  );
}
