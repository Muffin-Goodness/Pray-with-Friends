import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { UrgentBadge } from "@/components/prayer/urgent-badge";
import { RequestedDate } from "@/components/prayer/requested-date";
import { UserAvatar } from "@/components/user/avatar";
import { DoveMark, type OpenDoveMood } from "@/components/dove/dove-mark";
import { personLabel } from "@/lib/privacy";
import { isHiddenId, isHiddenUser } from "@/lib/hidden";
import { isGroupMember } from "@/lib/group-access";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { useCurrentUser, usePrayerStore, markScopeWhenReady } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import type { NotificationType } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({ component: NotificationsPage });

const COPY: Record<Exclude<NotificationType, "prayed" | "follow_request">, string> = {
  reply: "prayed with you",
  follow: "followed you",
  mention: "mentioned you",
  urgent: "asked for urgent prayer",
  boost: "boosted your prayer",
  update: "posted an update on a prayer you prayed for",
  answered: "marked a prayer you prayed for as answered",
  anniversary: "asked you to give thanks again",
  digest: "sent this week's group summary",
};

function NotificationsPage() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const navigate = useNavigate();
  const me = useCurrentUser();
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const notifications = usePrayerStore((s) => s.notifications);
  const users = usePrayerStore((s) => s.users);
  const prayers = usePrayerStore((s) => s.prayers);
  const markRead = usePrayerStore((s) => s.markNotificationsRead);
  const approve = usePrayerStore((s) => s.approveFollowRequest);
  const decline = usePrayerStore((s) => s.declineFollowRequest);
  const followRequests = usePrayerStore((s) => s.followRequests);
  const pending = useMemo(
    () => followRequests.filter((r) => me != null && r.toId === me?.id && !isHiddenId(r.fromId)),
    [followRequests, me?.id],
  );
  const muted = usePrayerStore((s) => s.mutedUrgentIds);
  const muteUrgent = usePrayerStore((s) => s.muteUrgent);
  const mine = notifications.filter((n) => !n.recipientId || me != null && n.recipientId === me?.id);
  const pendingFrom = new Set(pending.map((r) => r.fromId));
  const unread = mine.some((n) => !n.read && n.type !== "follow_request") || pending.length > 0;

  const sorted = [...mine]
    .filter((n) => !(n.type === "urgent" && (muted ?? []).includes(n.actorId)))
    .filter((n) => !isHiddenId(n.actorId))
    .filter((n) => n.type !== "follow_request" || pendingFrom.has(n.actorId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const shownRequests = new Set(
    sorted.filter((n) => n.type === "follow_request").map((n) => n.actorId),
  );
  const orphanRequests = pending.filter((r) => !shownRequests.has(r.fromId));

  useEffect(() => markScopeWhenReady("notifications"), []);

  if (!viewerReady) {
    return (
      <>
        <PageHeader title="Notifications" />
        <div className="min-h-[50vh]" aria-busy="true" />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        trailing={
          unread ? (
            <button
              type="button"
              onClick={() => markRead()}
              className="shrink-0 text-sm font-semibold text-primary hover:underline"
            >
              Mark all read
            </button>
          ) : null
        }
      />
      {sorted.length === 0 && orphanRequests.length === 0 ? (
        <p className="px-4 py-10 text-sm text-muted">No notifications yet.</p>
      ) : null}
      {sorted.map((n) => {
        const actor = users.find((u) => u.id === n.actorId);
        const prayer = n.prayerId ? prayers.find((p) => p.id === n.prayerId) : undefined;
        if (!actor || isHiddenUser(actor)) return null;
        if (n.type === "digest" && (!viewerReady || (n.groupId && !(me != null && isGroupMember(n.groupId, me?.id))))) return null;
        const canReadPrayer = Boolean(viewerReady && prayer && viewerCanSeePrayer(prayer, me?.id ?? "",  []));
        if (prayer && isHiddenId(prayer.authorId)) return null;
        const openProfile = () => navigate({ to: "/$handle", params: { handle: actor.handle } });
        return (
          <div
            key={n.id}
            className={cn(
              "flex cursor-pointer gap-3 border-b border-border px-4 py-4 hover:bg-hover",
              !n.read && "bg-accent/10",
            )}
            onClick={() => {
              if (n.type === "digest" && n.groupId) {
                if (me != null && isGroupMember(n.groupId, me?.id)) {
                  void navigate({ to: "/communities/$id", params: { id: n.groupId } });
                }
                return;
              }
              if (n.type === "follow" || !prayer || !canReadPrayer) openProfile();
              else void navigate({ to: "/prayer/$id", params: { id: prayer.id } });
            }}
          >
            <DoveMark mood={notifMood(n.type)} size={46} />
            <div className="min-w-0 flex-1">
              <UserAvatar user={actor} size={32} />
              <p className="mt-2 text-sm">
                <Link
                  to="/$handle"
                  params={{ handle: actor.handle }}
                  className="inline-flex min-h-11 cursor-pointer items-center font-bold"
                  onClick={(e) => e.stopPropagation()}
                >
                  {n.type === "prayed" ? personLabel(actor) : actor.name}
                </Link>{" "}
                <span className="text-muted">
                  {n.body
                    ? n.body
                    : n.type === "prayed"
                    ? "prayed for you"
                    : n.type === "follow_request"
                      ? "requested to follow you"
                      : COPY[n.type]}
                </span>
                <span className="text-muted"> · </span>
                <RequestedDate iso={n.createdAt} />
              </p>
              {prayer && canReadPrayer ? (
                <div className="mt-1 flex flex-col items-start gap-1.5">
                  {n.type === "urgent" && prayer.urgentUntil ? (
                    <UrgentBadge until={prayer.urgentUntil} createdAt={prayer.createdAt} />
                  ) : null}
                  <p className="line-clamp-2 text-sm text-muted">
                    {prayer.text}{" "}
                    <RequestedDate iso={prayer.createdAt} calendar className="text-sm" />
                  </p>
                </div>
              ) : null}
              {n.type === "follow_request" ? (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      approve(actor.id);
                    }}
                    className="h-8 rounded-full bg-[#F6CC46] px-3 text-sm font-bold text-[#3A2A05]"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      decline(actor.id);
                    }}
                    className="h-8 rounded-full border border-border px-3 text-sm font-semibold"
                  >
                    Decline
                  </button>
                </div>
              ) : null}
              {n.type === "urgent" ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    muteUrgent(actor.id);
                  }}
                  className="mt-2 h-8 max-w-full rounded-full border border-border px-3 text-sm font-semibold"
                >
                  Mute urgent alerts from {personLabel(actor)}
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
      {orphanRequests.map((request) => {
        const actor = users.find((u) => u.id === request.fromId);
        if (!actor || isHiddenUser(actor)) return null;
        return (
          <div key={request.id} className="flex gap-3 border-b border-border bg-accent/10 px-4 py-4">
            <DoveMark mood="friendly" size={46} />
            <div className="min-w-0 flex-1">
              <UserAvatar user={actor} size={32} />
              <p className="mt-2 text-sm">
                <Link
                  to="/$handle"
                  params={{ handle: actor.handle }}
                  className="inline-flex min-h-11 cursor-pointer items-center font-bold"
                >
                  {actor.name}
                </Link>{" "}
                <span className="text-muted">requested to follow you</span>
                <span className="text-muted"> · </span>
                <RequestedDate iso={request.createdAt} />
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => approve(actor.id)}
                  className="h-8 rounded-full bg-[#F6CC46] px-3 text-sm font-bold text-[#3A2A05]"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => decline(actor.id)}
                  className="h-8 rounded-full border border-border px-3 text-sm font-semibold"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

function notifMood(type: NotificationType): OpenDoveMood {
  if (type === "urgent" || type === "reply" || type === "mention") return "caring";
  if (type === "answered" || type === "prayed" || type === "boost" || type === "anniversary") return "excited";
  return "friendly";
}
