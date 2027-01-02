import { useEffect, useRef, useState } from "react";
import { Heart, MessageCircle, X } from "lucide-react";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { formatCount } from "@/lib/format";
import { RequestedDate } from "@/components/prayer/requested-date";
import {
  canCommentOnPublicPrayer,
  prayerGroupIds,
  prayerIncludesPublic,
} from "@/lib/social";
import { isGroupMember } from "@/lib/group-access";
import { isHiddenId } from "@/lib/hidden";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Prayer } from "@/lib/types";

export function visibleCommentCount(
  prayers: readonly Pick<Prayer, "id" | "replyToId" | "replyGroupId" | "authorId">[],
  prayer: Prayer,
  joined: readonly string[],
  replyGroupId?: string,
  meId?: string,
) {
  void joined;
  const viewer = meId || usePrayerStore.getState().currentUserId;
  const thread = initialThread(prayer, viewer, replyGroupId);
  const groups = prayerGroupIds(prayer);
  return prayers.filter((p) => p.replyToId === prayer.id && !isHiddenId(p.authorId) && inThread(p, prayer, thread, groups)).length;
}

export function CommentThreadButton({
  prayerId,
  count = 0,
  large = false,
  pressed = false,
  onOpenChange,
}: {
  prayerId: string;
  count?: number;
  replyGroupId?: string;
  large?: boolean;
  inline?: boolean;
  pressed?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenProfile?: (handle: string) => void;
}) {
  const commented = usePrayerStore((s) =>
    s.prayers.some((p) => p.replyToId === prayerId && p.authorId === s.currentUserId),
  );

  return (
    <button
      type="button"
      aria-label="Comments"
      title="Comments"
      aria-expanded={pressed}
      onClick={(e) => {
        e.stopPropagation();
        onOpenChange?.(!pressed);
      }}
      aria-pressed={commented}
      className="group/act flex shrink-0 items-center rounded-full text-muted hover:text-primary"
    >
      <span
        className={cn(
          "relative flex size-7 shrink-0 items-center justify-center rounded-full transition-colors duration-150 group-hover/act:bg-current/10",
          !large && "md:size-9",
          commented && "group-hover/act:bg-transparent",
        )}
      >
        {commented ? (
          <span className="flex size-7 origin-center scale-[1.2] items-center justify-center rounded-full bg-[#4FA3D9]">
            <MessageCircle className="size-[18px] text-white" strokeWidth={2.2} />
          </span>
        ) : (
          <MessageCircle className={cn("size-[18px]", large && "pointer-events-none")} strokeWidth={1.8} />
        )}
      </span>
      {count > 0 ? (
        <span
          className={cn(
            "action-count pr-0.5 text-[13px] tabular-nums leading-none",
            !large && "md:[--action-hit:2.25rem]",
          )}
          style={{ "--glyph": commented ? "calc(1.75rem * 1.2)" : "18px" } as React.CSSProperties}
        >
          {formatCount(count)}
        </span>
      ) : null}
    </button>
  );
}

export function InlineComments({
  prayerId,
  replyGroupId,
  onClose,
  onOpenProfile,
  active = true,
}: {
  prayerId: string;
  replyGroupId?: string;
  onClose: () => void;
  onOpenProfile?: (handle: string) => void;
  active?: boolean;
}) {
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const me = usePrayerStore((s) => s.currentUserId);
  const memberships = usePrayerStore((s) => s.memberships);
  const follows = usePrayerStore((s) => s.follows);
  const compose = usePrayerStore((s) => s.compose);
  const prayer = prayers.find((p) => p.id === prayerId);
  const meUser = users.find((u) => u.id === me);
  const [text, setText] = useState("");
  const [thread, setThread] = useState(() => initialThread(prayer, me, replyGroupId));
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showAll, setShowAll] = useState(false);

  const groups = prayer ? prayerGroupIds(prayer) : [];
  const myGroups = groups.filter((id) => isGroupMember(id, me));
  const publicOn = prayer ? prayerIncludesPublic(prayer) : false;
  const author = prayer ? users.find((u) => u.id === prayer.authorId) : undefined;
  const replies = (prayer ? prayers : [])
    .filter((p) => p.replyToId === prayerId && !isHiddenId(p.authorId) && inThread(p, prayer!, thread, groups))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const previewLimit = 5;
  const shown = showAll || replies.length <= previewLimit ? replies : replies.slice(0, previewLimit);
  const canWrite = prayer
    ? me === prayer.authorId
      ? true
      : thread === "public"
        ? canCommentOnPublicPrayer(me, prayer.authorId, follows, author?.commentPolicy ?? "mutual")
        : myGroups.includes(thread)
    : false;

  useEffect(() => {
    if (!active) setShowAll(false);
  }, [active, prayerId]);

  useEffect(() => {
    if (thread === "public" || isGroupMember(thread, me)) return;
    setThread(initialThread(prayer, me, replyGroupId));
  }, [memberships, thread, me, prayer, replyGroupId]);

  useEffect(() => {
    if (!active || !canWrite) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [active, canWrite, prayerId]);

  function post() {
    const body = text?.trim();
    if (!body || !canWrite) return;
    const id = compose({
      text: body,
      replyToId: prayerId,
      replyGroupId: thread === "public" ? "public" : thread,
    });
    if (id) setText("");
  }

  const tabs = [
    ...myGroups.map((id) => ({ id, label: "Group" })),
    ...(publicOn ? [{ id: "public", label: "Public" }] : []),
  ];
  const communities = usePrayerStore((s) => s.communities);
  const labeled = tabs.map((tab) =>
    tab.id === "public" ? tab : { ...tab, label: communities.find((c) => c.id === tab.id)?.name ?? "Group" },
  );

  return (
    <div className="pt-2 pb-1" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {labeled.length > 1 ? (
        <div className="mb-2 flex gap-1 overflow-x-auto">
          {labeled.map((tab) => (
            <button
              key={tab.id}
              type="button"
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
      {canWrite ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            post();
          }}
        >
          {meUser ? <UserAvatar user={meUser} size={32} link={false} /> : null}
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder="Write a comment"
            className="box-border min-h-11 w-0 min-w-0 flex-1 basis-0 resize-none rounded-xl border border-border bg-cream px-3 py-2 text-[16px] leading-snug text-fg outline-none"
          />
          <button
            type="submit"
            disabled={!text?.trim()}
            className="h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg disabled:opacity-40"
          >
            Post
          </button>
          <button
            type="button"
            aria-label="Close comments"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover"
          >
            <X className="size-4" />
          </button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">
            {thread === "public" ? "Only mutual follows can comment" : "Only members of this group can comment."}
          </p>
          <button
            type="button"
            aria-label="Close comments"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      {replies.length > 0 ? (
        <ul
          className={cn(
            "mt-3 flex flex-col gap-4",
            showAll && replies.length > previewLimit && "max-h-[32rem] overflow-y-auto overscroll-contain",
          )}
        >
          {shown.map((reply) => {
            const who = users.find((u) => u.id === reply.authorId);
            if (!who) {
              return (
                <li key={reply.id} className="text-sm">
                  <p className="whitespace-pre-wrap leading-snug">{reply.text}</p>
                </li>
              );
            }
            return (
              <li key={reply.id} className="flex items-start gap-2.5 text-sm">
                <UserAvatar
                  user={who}
                  size={32}
                  beforeNavigate={onOpenProfile ? () => onOpenProfile(who.handle) : undefined}
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-1.5">
                    <DisplayName
                      user={who}
                      full
                      beforeNavigate={onOpenProfile ? () => onOpenProfile(who.handle) : undefined}
                    />
                    <RequestedDate iso={reply.createdAt} className="text-xs" />
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap leading-snug">{reply.text}</p>
                </div>
                <CommentHeart prayerId={reply.id} authorId={reply.authorId} count={reply.heartCount ?? 0} />
              </li>
            );
          })}
        </ul>
      ) : null}
      {replies.length > previewLimit && !showAll ? (
        <button
          type="button"
          className="mt-3 text-left text-sm font-semibold text-primary hover:underline"
          onClick={() => setShowAll(true)}
        >
          View all {replies.length} comments
        </button>
      ) : null}
    </div>
  );
}

function initialThread(prayer: Prayer | undefined, meId: string, replyGroupId?: string) {
  if (replyGroupId === "public") return "public";
  if (replyGroupId && isGroupMember(replyGroupId, meId)) return replyGroupId;
  if (!prayer || prayer.visibility === "public") return "public";
  const mine = prayerGroupIds(prayer).filter((id) => isGroupMember(id, meId));
  return mine?.[0] ?? "public";
}

function inThread(
  reply: Pick<Prayer, "replyGroupId">,
  parent: Prayer,
  thread: string,
  groups: string[],
) {
  if (thread === "public") {
    if (parent.visibility === "public") return !reply.replyGroupId || reply.replyGroupId === "public";
    return reply.replyGroupId === "public";
  }
  return (reply.replyGroupId ?? (groups.length <= 1 ? parent.communityId : undefined)) === thread;
}

export function CommentHeart({
  prayerId,
  authorId,
  count,
}: {
  prayerId: string;
  authorId: string;
  count: number;
}) {
  const me = usePrayerStore((s) => s.currentUserId);
  const on = usePrayerStore((s) => (s.commentHeartedByMe ?? []).includes(prayerId));
  const toggle = usePrayerStore((s) => s.toggleCommentHeart);
  const [pop, setPop] = useState(0);
  const mine = authorId === me;
  if (mine && count <= 0) return null;
  const icon = (
    <Heart
      key={pop}
      className={cn(
        "size-3.5",
        on ? "fill-[#E0245E] text-[#E0245E]" : "text-muted",
        pop > 0 && "comment-heart-pop",
      )}
      strokeWidth={1.8}
    />
  );
  const tally =
    count > 0 ? (
      <span className={cn("text-[12px] leading-none tabular-nums", on ? "text-[#E0245E]" : "text-muted")}>
        {count}
      </span>
    ) : null;
  if (mine) {
    return (
      <span className="mt-0.5 flex h-5 shrink-0 items-center gap-0.5" aria-label={`${count} hearts`}>
        {icon}
        {tally}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Remove heart" : "Heart this comment"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPop((n) => n + 1);
        toggle(prayerId);
      }}
      className="mt-0.5 flex h-5 shrink-0 items-center gap-0.5 rounded-full"
    >
      {icon}
      {tally}
    </button>
  );
}
