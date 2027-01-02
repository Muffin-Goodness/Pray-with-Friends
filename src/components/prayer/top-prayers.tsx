import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { PrayHandsButton } from "@/components/prayer/pray-button";
import { CommentThreadButton, InlineComments, visibleCommentCount } from "@/components/prayer/comment-sheet";
import { AnsweredBadge } from "@/components/prayer/prayer-card";
import { UrgentBadge } from "@/components/prayer/urgent-badge";
import { OriginalPrayer } from "@/components/prayer/original-prayer";
import { RequestedDate } from "@/components/prayer/requested-date";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { topPrayers, type TopPeriod } from "@/lib/top-prayers";
import { isHiddenUser } from "@/lib/hidden";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { cn } from "@/lib/utils";

export function TopPrayers({
  limit = 5,
  framed = true,
  expandTo = null,
  kind: kindProp,
}: {
  limit?: number;
  framed?: boolean;
  /** In-place expansion. Null keeps Show more as a link to Explore. */
  expandTo?: number | null;
  /** When set, Explore owns the kind switch and this list stays on one kind. */
  kind?: "top" | "answered";
}) {
  const [kindState, setKind] = useState<"top" | "answered">(kindProp ?? "top");
  const kind = kindProp ?? kindState;
  const [period, setPeriod] = useState<TopPeriod>("today");
  const [shown, setShown] = useState(limit);
  const me = useCurrentUser();
  const prayers = usePrayerStore((s) => s.prayers);
  const users = usePrayerStore((s) => s.users);
  const marks = usePrayerStore((s) => s.prayMarks ?? []);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const viewerReady = useViewerReady();
  void viewerReady;

  const cap = expandTo ?? limit;
  const ranked = topPrayers(prayers, marks, {
    meId: me?.id ?? "",
    joinedCommunityIds: joined,
    reportedIds: reported,
    period,
    answeredOnly: kind === "answered",
    limit: shown + 1,
  });
  const rows = ranked.slice(0, shown);
  const moreAvailable = ranked.length > shown && shown < cap;

  return (
    <section className={cn(framed && "mt-3 overflow-hidden rounded-2xl bg-surface text-fg")}>
      <div className={cn("px-4 pt-3 pb-2", !framed && "border-b border-border")}>
        {kindProp ? null : (
        <div
          className="flex rounded-full bg-surface-2 p-0.5"
          role="group"
          aria-label="Top prayers kind"
        >
          {(
            [
              ["top", "Top prayers"],
              ["answered", "Top answered prayers"],
            ] as const
          ).map(([id, label]) => {
            const on = kind === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setKind(id);
                  setShown(limit);
                }}
                className={cn(
                  "h-7 min-w-0 flex-1 rounded-full px-1.5 text-[11px] font-semibold leading-tight",
                  on ? "bg-primary text-primary-fg" : "text-muted hover:text-fg",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        )}
        <div className="mt-2 flex rounded-full bg-surface-2 p-0.5" role="group" aria-label="Top prayers period">
          {(
            [
              ["today", "Today"],
              ["week", "This week"],
            ] as const
          ).map(([id, label]) => {
            const on = period === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setPeriod(id);
                  setShown(limit);
                }}
                className={cn(
                  "h-8 flex-1 rounded-full text-sm font-semibold",
                  on ? "bg-primary text-primary-fg" : "text-muted hover:text-fg",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">
          {kind === "answered" ? "No answered prayers in this window yet." : "No prayers in this window yet."}
        </p>
      ) : (
        <ol>
          {rows.map((row, index) => {
            const author = users.find((u) => u.id === row.prayer.authorId);
            if (!author || isHiddenUser(author)) return null;
            return (
              <li key={row.prayer.id} className="px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="w-4 pt-3 text-sm font-bold tabular-nums text-muted">{index + 1}</span>
                  <UserAvatar user={author} size={36} visibility={row.prayer.visibility} />
                  <span className="min-w-0 flex-1">
                    <p className="min-w-0 whitespace-normal text-[15px] leading-snug [overflow-wrap:normal] [word-break:normal]">
                      <DisplayName user={author} visibility={row.prayer.visibility} full />
                      <span className="text-muted"> · </span>
                      <RequestedDate iso={row.prayer.createdAt} className="text-[13px]" />
                      {row.prayer.answered ? (
                        <span className="ml-1 inline-block align-middle">
                          <AnsweredBadge />
                        </span>
                      ) : null}
                    </p>
                    {row.prayer.urgentUntil ? (
                      <UrgentBadge until={row.prayer.urgentUntil} createdAt={row.prayer.createdAt} className="mt-1" />
                    ) : null}
                    <Link
                      to="/prayer/$id"
                      params={{ id: row.prayer.id }}
                      search={
                        row.prayer.visibility === "public" || row.prayer.alsoPublic ? { v: "public" } : {}
                      }
                      className="mt-0.5 line-clamp-2 block cursor-pointer text-sm leading-snug text-muted hover:underline"
                    >
                      {row.prayer.text}
                    </Link>
                  </span>
                </div>
                {kind === "answered" && row.prayer.originalText && row.prayer.originalText !== row.prayer.text ? (
                  <div className="ml-[4.75rem]">
                    <OriginalPrayer
                      text={row.prayer.originalText}
                      date={row.prayer.originalCreatedAt ?? row.prayer.createdAt}
                    />
                  </div>
                ) : null}
                <TopCommentRow
                  prayerId={row.prayer.id}
                  count={visibleCommentCount(
                    prayers,
                    row.prayer,
                    joined,
                    row.prayer.visibility === "public" || row.prayer.alsoPublic ? "public" : undefined,
                    me?.id ?? "",
                  )}
                  replyGroupId={
                    row.prayer.visibility === "public" || row.prayer.alsoPublic ? "public" : undefined
                  }
                  prayedCount={row.prayer.prayedCount}
                />
              </li>
            );
          })}
        </ol>
      )}
      {moreAvailable ? (
        <button
          type="button"
          onClick={() => setShown(cap)}
          className="block w-full px-4 py-3.5 text-left text-[15px] text-primary hover:bg-hover"
        >
          Show more
        </button>
      ) : expandTo == null ? (
        <Link to="/explore" className="block px-4 py-3.5 text-[15px] text-primary hover:bg-hover">
          Show more
        </Link>
      ) : null}
    </section>
  );
}

function TopCommentRow({
  prayerId,
  count,
  replyGroupId,
  prayedCount,
}: {
  prayerId: string;
  count: number;
  replyGroupId?: string;
  prayedCount: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1 ml-[4.75rem] max-w-full">
      <div className="flex flex-wrap items-center gap-2">
        <CommentThreadButton
          prayerId={prayerId}
          count={count}
          replyGroupId={replyGroupId}
          pressed={open}
          onOpenChange={setOpen}
        />
        <PrayHandsButton prayerId={prayerId} total={prayedCount} />
      </div>
      <div
        data-inline-comments
        className={cn(
          "overflow-hidden transition-[max-height] duration-300 ease-out",
          open ? "max-h-[48rem]" : "pointer-events-none max-h-0",
        )}
      >
        <InlineComments
          prayerId={prayerId}
          replyGroupId={replyGroupId}
          onClose={() => setOpen(false)}
          active={open}
        />
      </div>
    </div>
  );
}
