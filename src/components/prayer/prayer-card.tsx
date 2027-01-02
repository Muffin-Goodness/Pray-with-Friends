import { Link, useNavigate } from "@tanstack/react-router";
import { Calendar, Ellipsis, ImageIcon, Pencil, PenLine, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ActionBar } from "@/components/prayer/action-bar";
import { visibleCommentCount, CommentHeart } from "@/components/prayer/comment-sheet";
import { performPray } from "@/components/prayer/pray-button";
import { PrayerText, ScriptureBlock } from "@/components/prayer/prayer-text";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { FollowButton } from "@/components/user/follow-button";
import { RequestedDate } from "@/components/prayer/requested-date";
import { EditedMark } from "@/components/prayer/edit-history";
import { PrayerUpdates } from "@/components/prayer/prayer-updates";
import { PrayingNowLine } from "@/components/prayer/praying-now";
import { PrayerChainPanel, PrayerChainTeaser } from "@/components/prayer/prayer-chain-panel";
import { ConfirmDelete } from "@/components/prayer/confirm-delete";
import { OriginalPrayer } from "@/components/prayer/original-prayer";
import { UrgentBadge } from "@/components/prayer/urgent-badge";
import { canCommentOnPrayer, canCommentOnPublicPrayer, prayerGroupIds, viewerSeesBoost } from "@/lib/social";
import { churchNameForPrayer } from "@/lib/churches";
import { isHiddenId, isHiddenUser, brandonVisibleOnPrayer } from "@/lib/hidden";
import { formatRequestedDate } from "@/lib/format";
import { nameForAudience } from "@/lib/privacy";
import { isOnDailyList } from "@/lib/daily-list";
import { usePrayerStore } from "@/lib/store";
import type { Community, Prayer, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PrayerCard({
  prayer,
  variant = "feed",
  asPublic = false,
  threadGroupId,
  doubleTapPray = false,
  tutorialFirst = false,
  showChain = false,
}: {
  prayer: Prayer;
  variant?: "feed" | "detail" | "embed";
  asPublic?: boolean;
  threadGroupId?: string;
  doubleTapPray?: boolean;
  tutorialFirst?: boolean;
  showChain?: boolean;
}) {
  const reported = usePrayerStore((s) => s.reportedPrayerIds.includes(prayer.id));
  const authorHidden = usePrayerStore((s) => {
    const author = s.users.find((u) => u.id === prayer.authorId);
    if (!author || !isHiddenUser(author)) return false;
    return !brandonVisibleOnPrayer(prayer.authorId, prayer, s.currentUserId);
  });
  if (prayer.liftOfId || reported || authorHidden) return null;
  return (
    <article
      data-tutorial={tutorialFirst ? "first-prayer" : undefined}
      className={cn("prayer-card bg-surface", variant !== "embed" && "border-b border-border")}
    >
      <InnerCard
        prayer={prayer}
        variant={variant}
        asPublic={asPublic}
        threadGroupId={threadGroupId}
        doubleTapPray={doubleTapPray}
        showChain={showChain}
      />
    </article>
  );
}

function InnerCard({
  prayer,
  variant,
  asPublic,
  threadGroupId,
  doubleTapPray,
  showChain,
}: {
  prayer: Prayer;
  variant: "feed" | "detail" | "embed";
  asPublic: boolean;
  threadGroupId?: string;
  doubleTapPray: boolean;
  showChain: boolean;
}) {
  const navigate = useNavigate();
  const users = usePrayerStore((s) => s.users);
  const prayers = usePrayerStore((s) => s.prayers);
  const communities = usePrayerStore((s) => s.communities);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const follows = usePrayerStore((s) => s.follows);
  const boosts = usePrayerStore((s) => s.boosts);
  const author = users.find((u) => u.id === prayer.authorId);
  const parent = prayer.replyToId ? prayers.find((p) => p.id === prayer.replyToId) : undefined;
  const parentAuthor = parent ? users.find((u) => u.id === parent.authorId) : undefined;
  if (!author || (isHiddenUser(author) && !brandonVisibleOnPrayer(author?.id, prayer, me))) return null;
  const face = asPublic ? "public" : prayer.visibility;
  const isDetail = variant === "detail";
  const isEmbed = variant === "embed";
  const following = new Set(follows.filter((f) => f.followerId === me).map((f) => f.followeeId));
  const boosterId = viewerSeesBoost(prayer, me, joined, asPublic)
    ? [...(boosts ?? [])]
        .filter((b) => b.prayerId === prayer.id && !isHiddenId(b.userId) && (prayer.visibility === "public" ? following.has(b.userId) : true))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]?.userId
    : undefined;
  const booster = boosterId ? users.find((u) => u.id === boosterId) : undefined;
  const showUrgent = Boolean(prayer.urgentUntil);
  const tapRef = useRef({
    at: 0,
    timer: 0,
    touchAt: 0,
    prayedAt: 0,
    moved: false,
    ignoreTouch: false,
    sx: 0,
    sy: 0,
  });
  useEffect(() => () => window.clearTimeout(tapRef.current.timer), []);

  const skipControl = (target: EventTarget | null) => {
    const el = target instanceof Element ? target : null;
    return Boolean(el?.closest?.("[data-comment-sheet], [data-inline-comments], [data-prayer-updates], [role='dialog'], a, button, input, textarea, select, label"));
  };

  function prayFromDouble(target: EventTarget, point: { x: number; y: number }) {
    window.clearTimeout(tapRef.current.timer);
    tapRef.current.at = 0;
    tapRef.current.prayedAt = Date.now();
    performPray(prayer.id, target, point, doubleTapPray ? { offerDaily: false } : undefined);
  }

  function openPrayer() {
    try {
      sessionStorage.setItem(
        "prayerx-prayer-from",
        JSON.stringify({ path: window.location.pathname, y: window.scrollY }),
      );
    } catch {
      /* ignore */
    }
    navigate({
      to: "/prayer/$id",
      params: { id: prayer.id },
      search: asPublic ? { v: "public" } : {},
    });
  }

  return (
    <div
      role={isDetail || isEmbed ? undefined : "link"}
      tabIndex={isDetail || isEmbed ? undefined : 0}
      onClick={(e) => {
        if (doubleTapPray && Date.now() - tapRef.current.touchAt < 700) return;
        if (Date.now() - tapRef.current.prayedAt < 500) return;
        const el = e.target as HTMLElement | null;
        if (skipControl(el)) return;
        const inBody = Boolean(el?.closest?.("[data-prayer-body]"));
        if (!(doubleTapPray || inBody)) {
          if (!isDetail && !isEmbed) openPrayer();
          return;
        }
        const now = Date.now();
        if (now - tapRef.current.at < 300) {
          tapRef.current.at = 0;
          prayFromDouble(e.currentTarget, { x: e.clientX, y: e.clientY });
          return;
        }
        tapRef.current.at = now;
        if (isDetail || isEmbed) return;
        tapRef.current.timer = window.setTimeout(openPrayer, doubleTapPray ? 320 : 280);
      }}
      onDoubleClick={
        doubleTapPray
          ? (e) => {
              if (skipControl(e.target)) return;
              if (Date.now() - tapRef.current.touchAt < 700) return;
              if (Date.now() - tapRef.current.prayedAt < 500) return;
              prayFromDouble(e.currentTarget, { x: e.clientX, y: e.clientY });
            }
          : undefined
      }
      onTouchStart={
        doubleTapPray
          ? (e) => {
              if (skipControl(e.target)) {
                tapRef.current.ignoreTouch = true;
                return;
              }
              const point = e.changedTouches[0];
              tapRef.current.ignoreTouch = false;
              tapRef.current.moved = false;
              tapRef.current.sx = point?.clientX ?? 0;
              tapRef.current.sy = point?.clientY ?? 0;
            }
          : undefined
      }
      onTouchMove={
        doubleTapPray
          ? (e) => {
              const point = e.changedTouches[0];
              if (!point) return;
              if (Math.hypot(point.clientX - tapRef.current.sx, point.clientY - tapRef.current.sy) > 12) {
                tapRef.current.moved = true;
              }
            }
          : undefined
      }
      onTouchEnd={
        doubleTapPray
          ? (e) => {
              if (tapRef.current.ignoreTouch || tapRef.current.moved) return;
              const point = e.changedTouches[0];
              if (!point) return;
              tapRef.current.touchAt = Date.now();
              const now = Date.now();
              if (now - tapRef.current.at < 300) {
                tapRef.current.at = 0;
                e.preventDefault();
                prayFromDouble(e.currentTarget, { x: point.clientX, y: point.clientY });
                return;
              }
              tapRef.current.at = now;
              if (isDetail || isEmbed) return;
              tapRef.current.timer = window.setTimeout(openPrayer, 320);
            }
          : undefined
      }
      onKeyDown={
        isDetail || isEmbed
          ? undefined
          : (e) => {
              if (e.key === "Enter") openPrayer();
            }
      }
      className={cn(
        "box-border min-w-0 max-w-full overflow-x-hidden px-4 py-3 transition-colors duration-150",
        !isDetail && !isEmbed && "cursor-pointer hover:bg-hover",
        doubleTapPray && "touch-manipulation",
      )}
    >
      {booster && !isHiddenUser(booster) ? (
        <p className="mb-1 text-xs font-semibold text-muted">Boosted by {booster.name}</p>
      ) : null}
      {parentAuthor && !isHiddenUser(parentAuthor) && !isDetail ? (
        <p className="mb-0.5 text-xs text-muted">
          Praying with{" "}
          <Link
            to="/$handle"
            params={{ handle: parentAuthor.handle }}
            className="text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {parentAuthor.name}
          </Link>
        </p>
      ) : null}
      <div className="min-w-0 max-w-full">
        <div className="flex items-center gap-2">
          <UserAvatar user={author} size={32} visibility={face} />
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">
              <DisplayName user={author} visibility={face} />
              <span className="text-muted">·</span>
              <RequestedDate iso={prayer.createdAt} />
              <EditedMark prayerId={prayer.id} at={prayer.editedAt} />
              <span className="text-muted">·</span>
              <GroupAudience prayer={prayer} communities={communities} />
              {prayer.answered ? <AnsweredBadge /> : null}
            </div>
            <div className="flex h-11 shrink-0 items-center gap-1">
              {showUrgent && prayer.urgentUntil ? (
                <UrgentBadge until={prayer.urgentUntil} createdAt={prayer.createdAt} />
              ) : null}
              <OverflowMenu prayerId={prayer.id} isOwn={author?.id === me} asPublic={asPublic} />
            </div>
          </div>
        </div>
        <div className="mt-0.5 flex items-start gap-2" data-prayer-body>
          <div className="min-w-0 flex-1">
            <PrayerText text={prayer.text} />
            {prayer.scripture ? <ScriptureBlock ref={prayer.scripture.ref} text={prayer.scripture.text} /> : null}
            {prayer.answered && prayer.originalText && prayer.originalText !== prayer.text ? (
              <OriginalPrayer text={prayer.originalText} date={prayer.originalCreatedAt ?? prayer.createdAt} />
            ) : null}
          </div>
          {prayer.replyToId ? (
            <CommentHeart prayerId={prayer.id} authorId={prayer.authorId} count={prayer.heartCount ?? 0} />
          ) : null}
        </div>
        {!prayer.replyToId ? <PrayerUpdates prayer={prayer} /> : null}
        {!prayer.replyToId && !isEmbed ? <PrayingNowLine prayerId={prayer.id} /> : null}
        {!prayer.replyToId && !isEmbed ? (
          showChain ? <PrayerChainPanel prayerId={prayer.id} /> : <PrayerChainTeaser prayerId={prayer.id} />
        ) : null}
        {!isEmbed ? (
          <ActionBar
            prayerId={prayer.id}
            authorId={author?.id}
            prayedCount={prayer.prayedCount}
            asPublic={asPublic}
            replyCount={visibleCommentCount(
              prayers,
              prayer,
              joined,
              threadGroupId ?? (asPublic || prayer.visibility === "public" ? "public" : undefined),
              me,
            )}
            allowComments={
              asPublic || prayer.visibility === "public"
                ? canCommentOnPublicPrayer(me, prayer.authorId, follows, author.commentPolicy ?? "mutual")
                : canCommentOnPrayer(me, prayer, joined, follows, author.commentPolicy ?? "mutual")
            }
            replyGroupId={threadGroupId ?? (asPublic || prayer.visibility === "public" ? "public" : undefined)}
          />
        ) : null}
      </div>
    </div>
  );
}

export function AnsweredBadge() {
  return (
    <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold leading-none text-accent">
      Answered
    </span>
  );
}

export function OverflowMenu({ prayerId, isOwn, asPublic: _asPublic = false }: { prayerId: string; isOwn: boolean; asPublic?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const deletePrayer = usePrayerStore((s) => s.deletePrayer);
  const prayer = usePrayerStore((s) => s.prayers.find((p) => p.id === prayerId));
  const users = usePrayerStore((s) => s.users);
  const author = users.find((user) => user?.id === prayer?.authorId);
  const canShareImage = Boolean(prayer && prayer.visibility !== "private" && (prayer.visibility === "public" || prayer.alsoPublic));
  const saves = usePrayerStore((s) => s.dailySaves);
  const hidden = usePrayerStore((s) => s.dailyHidden);
  const starred = usePrayerStore((s) => s.starredByMe);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const setDailyCadence = usePrayerStore((s) => s.setDailyCadence);
  const removeFromDaily = usePrayerStore((s) => s.removeFromDaily);
  const setShareImage = usePrayerStore((s) => s.setShareImage);
  const openEditPrayer = usePrayerStore((s) => s.openEditPrayer);
  const openUpdateComposer = usePrayerStore((s) => s.openUpdateComposer);
  const onDaily = isOnDailyList(prayer, starred, saves, hidden, reported);
  const menuItems = (
    <>
      {canShareImage && prayer && author ? (
        <MenuItem
          onClick={() => {
            setShareImage({
              text: prayer.text,
              author: nameForAudience(author, "public"),
              date: formatRequestedDate(prayer.createdAt).label,
            });
            setOpen(false);
          }}
        >
          <ImageIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 flex-1 whitespace-normal">Share as image</span>
        </MenuItem>
      ) : null}
      {isOwn ? (
        <MenuItem
          onClick={() => {
            setOpen(false);
            openEditPrayer(prayerId);
          }}
        >
          <Pencil className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 flex-1 whitespace-normal">Edit prayer</span>
        </MenuItem>
      ) : null}
      {isOwn ? (
        <MenuItem
          onClick={() => {
            setOpen(false);
            openUpdateComposer(prayerId);
          }}
        >
          <PenLine className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 flex-1 whitespace-normal">Add update</span>
        </MenuItem>
      ) : null}
      <MenuItem
        onClick={() => {
          setOpen(false);
          if (onDaily) {
            removeFromDaily(prayerId);
            toast("Removed from your daily prayers");
          } else {
            setDailyCadence(prayerId, "daily");
            toast("Added to your daily prayers");
          }
        }}
      >
        <Calendar className="size-4 shrink-0" strokeWidth={2} aria-hidden />
        <span className="min-w-0 flex-1 whitespace-normal">
          {onDaily ? "Remove from my daily prayers" : "Add to my daily prayers"}
        </span>
      </MenuItem>
      {prayer ? (
        <MenuItem
          onClick={() => {
            setOpen(false);
            void sharePrayer(prayer, isOwn);
          }}
        >
          Share
        </MenuItem>
      ) : null}
      <MenuItem
        danger
        onClick={() => {
          setOpen(false);
          setReporting(true);
        }}
      >
        Report prayer
      </MenuItem>
      {isOwn ? (
        <MenuItem
          danger
          onClick={() => {
            setOpen(false);
            setConfirming(true);
          }}
        >
          <Trash2 className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 flex-1 whitespace-normal">Delete</span>
        </MenuItem>
      ) : null}
    </>
  );

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="More"
        data-tutorial="actions"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="-mr-2 rounded-full p-1.5 text-muted hover:bg-accent/10 hover:text-accent"
      >
        <Ellipsis className="size-4.5" />
      </button>
      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[70] cursor-default"
            aria-label="Close menu"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div className="absolute right-0 z-[80] hidden w-56 overflow-hidden rounded-xl bg-surface py-1 text-fg shadow-[0_0_0_1px_var(--color-border)] shadow-float md:block">
            {menuItems}
          </div>
          {typeof document !== "undefined"
            ? createPortal(
                <div
                  role="menu"
                  aria-label="Prayer actions"
                  onClick={(e) => e.stopPropagation()}
                  className="fixed inset-x-0 bottom-0 z-[80] box-border max-w-[100vw] overflow-x-hidden rounded-t-2xl bg-surface pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg shadow-float md:hidden"
                >
                  <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-border" aria-hidden />
                  {menuItems}
                </div>,
                document.body,
              )
            : null}
        </>
      ) : null}
      {reporting ? <ReportDialog prayerId={prayerId} onClose={() => setReporting(false)} /> : null}
      {confirming ? (
        <ConfirmDelete
          title="Delete this prayer?"
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            deletePrayer(prayerId);
            if (window.location.pathname.includes(`/prayer/${prayerId}`)) {
              void navigate({ to: "/" });
            }
          }}
        />
      ) : null}
    </div>
  );
}

const REPORT_REASONS = [
  { id: "harmful" as const, label: "Harmful intent" },
  { id: "gossip" as const, label: "Mean / gossip" },
  { id: "other" as const, label: "Other" },
];

function ReportDialog({ prayerId, onClose }: { prayerId: string; onClose: () => void }) {
  const reportPrayer = usePrayerStore((s) => s.reportPrayer);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]["id"]>("harmful");
  const [note, setNote] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay px-4" onClick={(e) => e.stopPropagation()}>
      <div role="dialog" aria-modal="true" aria-labelledby="report-title" className="w-full max-w-md rounded-2xl bg-surface p-5 text-fg shadow-float">
        <h2 id="report-title" className="font-serif text-2xl font-semibold">
          Report prayer
        </h2>
        <p className="mt-2 text-sm text-muted">This will take the prayer down pending review.</p>
        <fieldset className="mt-4">
          <legend className="text-xs font-bold text-muted">Reason</legend>
          <div className="mt-2 flex flex-col gap-1">
            {REPORT_REASONS.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-hover">
                <input
                  type="radio"
                  name="report-reason"
                  checked={reason === item.id}
                  onChange={() => setReason(item.id)}
                  className="accent-primary"
                />
                <span className="text-sm font-semibold">{item.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-3 block">
          <span className="text-xs text-muted">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 240))}
            rows={3}
            className="mt-1 w-full resize-none rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-11 flex-1 rounded-full border border-border text-sm font-bold hover:bg-hover">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              reportPrayer(prayerId, reason, note?.trim() || undefined);
              toast("Thanks — this prayer was removed pending review.");
              onClose();
            }}
            className="h-11 flex-1 rounded-full bg-danger text-sm font-bold text-cream hover:opacity-90"
          >
            Submit report
          </button>
        </div>
      </div>
    </div>
  );
}

async function sharePrayer(prayer: Prayer, includeText: boolean) {
  const url = `${window.location.origin}/prayer/${prayer.id}`;
  const excerpt = prayer.text.replace(/\s+/g, " ")?.trim().slice(0, 180);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Pray with Friends", text: excerpt, url });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(includeText ? `${excerpt}\n${url}` : url);
  } catch {
    /* clipboard blocked */
  }
  toast("Link copied");
}

function MenuItem({
  children,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  onClick: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={cn(
        "flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-bold hover:bg-hover",
        danger ? "text-danger" : "text-fg",
      )}
    >
      {children}
    </button>
  );
}

function GroupAudience({ prayer, communities }: { prayer: Prayer; communities: Community[] }) {
  const profiles = usePrayerStore((s) => s.groupProfiles);
  if (prayer.visibility === "public" && !prayer.alsoPublic) {
    return <span className="min-w-0 break-words font-medium text-accent">Public</span>;
  }
  if (prayer.visibility === "private") {
    return <span className="min-w-0 break-words font-medium text-accent">Only me</span>;
  }
  const groups = prayerGroupIds(prayer);
  if (prayer.visibility === "church" && groups.length === 0) {
    const label = churchNameForPrayer(prayer, communities, profiles);
    return (
      <span className="min-w-0 break-words font-medium text-accent">
        {label}
        {prayer.alsoPublic ? " + Public" : ""}
      </span>
    );
  }
  if (groups.length === 0) {
    return <span className="min-w-0 break-words font-medium text-accent">Public</span>;
  }
  return (
    <span className="min-w-0 break-words font-medium text-accent">
      {groups.map((id, index) => {
        const name = profiles?.[id]?.name?.trim() || communities.find((c) => c.id === id)?.name || "Group";
        return (
          <span key={id}>
            {index > 0 ? " · " : null}
            <Link to="/communities/$id" params={{ id }} className="hover:underline" onClick={(e) => e.stopPropagation()}>
              {name}
            </Link>
          </span>
        );
      })}
      {prayer.alsoPublic || prayer.visibility === "public" ? " + Public" : null}
    </span>
  );
}

export function WhoCard({ user, showHandle = false }: { user: User; showHandle?: boolean }) {
  if (isHiddenUser(user)) return null;
  return (
    <div className="flex w-full min-w-0 max-w-full items-center gap-3 px-4 py-3 hover:bg-hover">
      <UserAvatar user={user} size={40} />
      <div className="min-w-0 flex-1">
        <DisplayName user={user} full={showHandle} />
        {showHandle ? <p className="truncate text-sm text-muted">@{user?.handle}</p> : null}
      </div>
      <FollowButton userId={user?.id} compact />
    </div>
  );
}
