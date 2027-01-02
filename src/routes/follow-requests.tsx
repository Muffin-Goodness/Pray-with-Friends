import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { UserAvatar } from "@/components/user/avatar";
import { isHiddenUser } from "@/lib/hidden";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { useMarkViewerReady } from "@/lib/reveal-viewer";

export const Route = createFileRoute("/follow-requests")({ component: FollowRequestsPage });

function FollowRequestsPage() {
  useMarkViewerReady();
  const me = useCurrentUser();
  const users = usePrayerStore((s) => s.users);
  const followRequests = usePrayerStore((s) => s.followRequests);
  const requests = useMemo(
    () => followRequests.filter((r) => me != null && r.toId === me?.id && !isHiddenUser(users.find((u) => u.id === r.fromId))),
    [followRequests, me?.id],
  );
  const approve = usePrayerStore((s) => s.approveFollowRequest);
  const decline = usePrayerStore((s) => s.declineFollowRequest);

  return (
    <>
      <PageHeader title="Follow requests" back="/notifications" />
      {requests.length === 0 ? (
        <p className="px-4 py-10 text-sm text-muted">No follow requests.</p>
      ) : (
        <ul>
          {requests.map((request) => {
            const actor = users.find((u) => u.id === request.fromId);
            if (!actor) return null;
            return (
              <li key={request.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
                <UserAvatar user={actor} size={40} />
                <div className="min-w-0 flex-1">
                  <Link to="/$handle" params={{ handle: actor.handle }} className="font-bold hover:underline">
                    {actor.name}
                  </Link>
                  <p className="text-sm text-muted">wants to follow you</p>
                </div>
                <button
                  type="button"
                  onClick={() => approve(actor.id)}
                  className="h-8 rounded-full bg-primary px-3 text-sm font-bold text-primary-fg"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => decline(actor.id)}
                  className="h-8 rounded-full border border-border px-3 text-sm font-semibold"
                >
                  Decline
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
