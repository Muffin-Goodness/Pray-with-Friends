import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { AnsweredBadge, OverflowMenu, PrayerCard } from "@/components/prayer/prayer-card";
import { PrayerText, ScriptureBlock } from "@/components/prayer/prayer-text";
import { ActionBar } from "@/components/prayer/action-bar";
import { UrgentBadge } from "@/components/prayer/urgent-badge";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { NotFound, PrivateHold } from "@/components/not-found";
import { RequestedDate } from "@/components/prayer/requested-date";
import { EditedMark } from "@/components/prayer/edit-history";
import { PrayerUpdates } from "@/components/prayer/prayer-updates";
import { PrayingNowLine } from "@/components/prayer/praying-now";
import { PrayerChainPanel } from "@/components/prayer/prayer-chain-panel";
import { OriginalPrayer } from "@/components/prayer/original-prayer";
import { canCommentOnPrayer, canCommentOnPublicPrayer, prayerGroupIds, prayerIncludesPublic } from "@/lib/social";
import { isGroupMember } from "@/lib/group-access";
import { isHiddenId, isHiddenUser, brandonVisibleOnPrayer } from "@/lib/hidden";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prayer/$id")({
  validateSearch: (s: Record<string, unknown>): { v?: "public" } => ({
    v: s.v === "public" ? "public" : undefined,
  }),
  component: PrayerDetail,
});

function PrayerDetail() {
  const { id } = Route.useParams();
  const { v } = Route.useSearch();
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const communities = usePrayerStore((s) => s.communities);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const follows = usePrayerStore((s) => s.follows);

  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const prayer = prayers.find((p) => p.id === id && !p.liftOfId) ?? prayers.find((p) => p.id === id);
  if (!prayer || reported.includes(prayer.id)) return <NotFound />;

  const target = prayer.liftOfId ? prayers.find((p) => p.id === prayer.liftOfId) : prayer;
  if (!target) return <NotFound />;
  const worldReadable = target.visibility === "public" || Boolean(target.alsoPublic);
  if (!viewerReady && !worldReadable) return <PrivateHold />;
  if (!viewerCanSeePrayer(target, me, joined)) return <NotFound />;

  const author = users.find((u) => u.id === target.authorId);
  if (!author || (isHiddenUser(author) && !brandonVisibleOnPrayer(author?.id, target, me))) return <NotFound />;

  return (
    <PrayerDetailBody
      key={target.id}
      target={target}
      prayers={prayers}
      communities={communities}
      me={me}
      joined={joined}
      follows={follows}
      publicSearch={v === "public"}
      author={author}
    />
  );
}

function PrayerDetailBody({
  target,
  prayers,
  communities,
  me,
  joined,
  follows,
  publicSearch,
  author,
}: {
  target: NonNullable<ReturnType<typeof usePrayerStore.getState>["prayers"][number]>;
  prayers: ReturnType<typeof usePrayerStore.getState>["prayers"];
  communities: ReturnType<typeof usePrayerStore.getState>["communities"];
  me: string;
  joined: string[];
  follows: ReturnType<typeof usePrayerStore.getState>["follows"];
  publicSearch: boolean;
  author: ReturnType<typeof usePrayerStore.getState>["users"][number];
}) {
  const groups = prayerGroupIds(target);
  const memberships = usePrayerStore((s) => s.memberships);
  const myGroups = groups.filter((id) => isGroupMember(id, me));
  const publicOn = prayerIncludesPublic(target);
  const showSwitcher = myGroups.length > 1;
  const [thread, setThread] = useState(publicSearch && publicOn ? "public" : (myGroups?.[0] ?? "public"));
  useEffect(() => {
    if (thread === "public" || isGroupMember(thread, me)) return;
    const next = prayerGroupIds(target).find((id) => isGroupMember(id, me));
    setThread(next ?? "public");
  }, [memberships, thread, me, target]);
  const viewingPublic = thread === "public" || (publicOn && myGroups.length === 0) || target.visibility === "public";
  const allowComments = viewingPublic
    ? canCommentOnPublicPrayer(me, target.authorId, follows, author.commentPolicy ?? "mutual")
    : myGroups.includes(thread) && canCommentOnPrayer(me, target, joined, follows, author.commentPolicy ?? "mutual");
  const replies = prayers
    .filter((p) => {
      if (p.replyToId !== target.id || isHiddenId(p.authorId)) return false;
      if (viewingPublic) {
        return target.visibility === "public" ? !p.replyGroupId || p.replyGroupId === "public" : p.replyGroupId === "public";
      }
      return (p.replyGroupId ?? (groups.length <= 1 ? target.communityId : undefined)) === thread;
    })
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const parent = target.replyToId ? prayers.find((p) => p.id === target.replyToId) : undefined;
  const router = useRouter();
  function returnToSource() {
    let dest: string | null = null;
    let y = 0;
    try {
      const raw = sessionStorage.getItem("prayerx-prayer-from");
      sessionStorage.removeItem("prayerx-prayer-from");
      if (raw) {
        const parsed = JSON.parse(raw) as { path?: string; y?: number };
        dest = parsed.path || "/";
        y = parsed.y ?? 0;
      }
    } catch {
      /* ignore */
    }
    if (!dest) {
      if (window.history.length > 1) router.history.back();
      else void router.navigate({ to: "/" });
      return;
    }
    try {
      sessionStorage.setItem("prayerx-return-scroll", JSON.stringify({ path: dest, y }));
    } catch {
      /* ignore */
    }
    void router.navigate({ href: dest });
  }
  const tabs = [
    ...myGroups.map((id) => ({ id, label: communities.find((c) => c.id === id)?.name ?? "Group" })),
    ...(publicOn ? [{ id: "public", label: "Public" }] : []),
  ];

  return (
    <>
      <PageHeader title="Prayer" onBack={returnToSource} />
      {parent && !isHiddenId(parent.authorId) ? <PrayerCard prayer={parent} variant="embed" /> : null}
      <article className="border-b border-border bg-surface px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
          <UserAvatar user={author} size={48} visibility={viewingPublic ? "public" : target.visibility} />
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
              <DisplayName user={author} size="md" visibility={viewingPublic ? "public" : target.visibility} />
              <span className="text-muted">·</span>
              <RequestedDate iso={target.createdAt} />
              <EditedMark prayerId={target.id} at={target.editedAt} />
              {target.answered ? <AnsweredBadge /> : null}
            </div>
          </div>
          </div>
          {target.urgentUntil ? (
            <UrgentBadge until={target.urgentUntil} createdAt={target.createdAt} className="shrink-0" />
          ) : null}
          <OverflowMenu
            prayerId={target.id}
            isOwn={author?.id === me}
            asPublic={viewingPublic && target.visibility !== "public"}
          />
        </div>
        <div className="mt-3">
          <PrayerText text={target.text} className="whitespace-pre-wrap text-xl leading-snug text-pretty text-fg" />
          {target.scripture ? (
            <ScriptureBlock ref={target.scripture.ref} text={target.scripture.text} />
          ) : null}
          {target.answered && target.originalText && target.originalText !== target.text ? (
            <OriginalPrayer text={target.originalText} date={target.originalCreatedAt ?? target.createdAt} />
          ) : null}
          <PrayerUpdates prayer={target} />
          <PrayingNowLine prayerId={target.id} />
          <PrayerChainPanel prayerId={target.id} allowCreate />
        </div>
        <p className="mt-4 text-sm text-muted">
          <RequestedDate iso={target.createdAt} />
          <EditedMark prayerId={target.id} at={target.editedAt} />
        </p>
        {showSwitcher ? (
          <div className="mt-3 flex gap-1 overflow-x-auto" role="tablist" aria-label="Comment threads">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={thread === tab.id}
                onClick={() => setThread(tab.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-sm font-bold",
                  thread === tab.id ? "bg-primary text-primary-fg" : "text-muted hover:bg-hover",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="mt-1 border-t border-border">
          <ActionBar
            prayerId={target.id}
            authorId={author?.id}
            prayedCount={target.prayedCount}
            asPublic={viewingPublic && target.visibility !== "public"}
            replyCount={replies.length}
            allowComments={allowComments}
            replyGroupId={viewingPublic ? "public" : thread}
          />
        </div>
      </article>
      {replies.map((r) => (
        <PrayerCard key={r.id} prayer={r} />
      ))}
    </>
  );
}