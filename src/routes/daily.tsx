import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, HeaderAvatar } from "@/components/layout/page-header";
import { PrayButton } from "@/components/prayer/pray-button";
import { PrayerCard } from "@/components/prayer/prayer-card";
import { dailyRoomQueue } from "@/lib/daily-list";
import { isHiddenId } from "@/lib/hidden";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";

export const Route = createFileRoute("/daily")({ component: DailyPage });

function DailyPage() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const starred = usePrayerStore((s) => s.starredByMe);
  const saves = usePrayerStore((s) => s.dailySaves);
  const hidden = usePrayerStore((s) => s.dailyHidden);
  const prayers = usePrayerStore((s) => s.prayers);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  void memberships;
  const openPrayerRoom = usePrayerStore((s) => s.openPrayerRoom);
  const items = dailyRoomQueue(prayers, starred, saves, hidden, reported).filter(
    (p) => viewerReady && viewerCanSeePrayer(p, me, joined) && !isHiddenId(p.authorId),
  );

  return (
    <>
      <PageHeader title="Daily" subtitle="Private · prayers to pray today" hideBell leading={<HeaderAvatar />} />
      <div className="border-b border-border px-4 py-4">
        <PrayButton onClick={openPrayerRoom} />
        <p className="mt-2 text-center text-sm text-muted">
          Enter the prayer room. Today’s list, one at a time.
        </p>
      </div>
      {items.length === 0 ? (
        <div className="px-8 py-16 text-center">
          <p className="text-lg font-bold">Nothing due today</p>
          <p className="mt-2 text-sm text-muted">
            Prayers you pray or write are saved here. Weekly and monthly ones return on their day.
          </p>
        </div>
      ) : (
        <>
          <p className="border-b border-border px-4 py-3 text-sm text-muted">
            {items.length} {items.length === 1 ? "prayer" : "prayers"} in today’s rotation
          </p>
          {items.map((p) => (
            <PrayerCard key={p.id} prayer={p} doubleTapPray />
          ))}
        </>
      )}
    </>
  );
}