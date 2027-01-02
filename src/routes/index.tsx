import { createFileRoute } from "@tanstack/react-router";
import { PenLine } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand";
import { HeaderAvatar, NotificationBell, PageHeader } from "@/components/layout/page-header";
import { PlayfulDove } from "@/components/dove/playful-dove";
import { PrayerCard } from "@/components/prayer/prayer-card";
import { isHiddenId } from "@/lib/hidden";
import { inMyPeople, rankFeed } from "@/lib/my-people";
import { firstName } from "@/lib/privacy";
import { prayerGroupIds } from "@/lib/social";
import { takePublicHome, useCurrentUser, usePrayerStore, markScopeWhenReady } from "@/lib/store";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import type { Prayer } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({ component: HomePage });

function seededShuffle(ids: string[], seed: number) {
  const next = [...ids];
  let state = Math.abs(seed % 2147483647) || 1;
  for (let i = next.length - 1; i > 0; i--) {
    state = (state * 16807) % 2147483647;
    const j = state % (i + 1);
    const swap = next[i];
    next[i] = next[j]!;
    next[j] = swap!;
  }
  return next;
}

function HomePage() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const me = useCurrentUser();
  const prayers = usePrayerStore((s) => s.prayers);
  const communities = usePrayerStore((s) => s.communities);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const follows = usePrayerStore((s) => s.follows);
  const boosts = usePrayerStore((s) => s.boosts);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const muted = usePrayerStore((s) => s.mutedUrgentIds);
  const openCompose = usePrayerStore((s) => s.openCompose);
  const [groupId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [orders, setOrders] = useState<Record<string, string[]>>({});
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [caughtUp, setCaughtUp] = useState(false);
  const seenRef = useRef(new Set<string>());
  const sinceRef = useRef(Date.now());
  const pulling = useRef(false);
  const startY = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => markScopeWhenReady("home"), []);

  useEffect(() => {
    const onHome = () => {
      takePublicHome();
    };
    window.addEventListener("prayerx-public-home", onHome);
    return () => window.removeEventListener("prayerx-public-home", onHome);
  }, []);

  const followingIds = useMemo(() => {
    return new Set(follows.filter((f) => me != null && f.followerId === me?.id).map((f) => f.followeeId));
  }, [follows, me?.id]);

  const tabKey = groupId ?? "home";
  const groupName = groupId ? communities.find((c) => c.id === groupId)?.name : null;

  const base = useMemo(() => {
    const top = prayers.filter(
      (p) => !p.replyToId && !p.liftOfId && !reported.includes(p.id) && !isHiddenId(p.authorId),
    );
    const visible = top.filter((p) => {
      if (!viewerCanSeePrayer(p, me?.id ?? "",  joined)) return false;
      if (!viewerReady) return true;
      if (groupId) return prayerGroupIds(p).includes(groupId);
      return inMyPeople(p, me?.id ?? "",  joined, followingIds, boosts ?? []);
    });
    return rankFeed(visible, muted ?? [], now);
  }, [prayers, groupId, followingIds, me?.id, reported, joined, memberships, boosts, muted, now, viewerReady]);

  const feed = useMemo(() => {
    const order = orders[tabKey];
    if (!order?.length) return base;
    const byId = new Map(base.map((p) => [p.id, p]));
    const ranked = order.map((id) => byId.get(id)).filter((p): p is Prayer => Boolean(p));
    const rest = base.filter((p) => !order.includes(p.id));
    return [...ranked, ...rest];
  }, [base, orders, tabKey]);

  function refreshFeed() {
    setOrders((prev) => ({
      ...prev,
      [tabKey]: seededShuffle(
        base.map((p) => p.id),
        Date.now(),
      ),
    }));
    seenRef.current = new Set();
    sinceRef.current = Date.now();
    setCaughtUp(false);
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 700);
  }

  return (
    <>
      <PageHeader title={groupName ?? "My People"} hideTitleOnMobile leading={<HeaderAvatar />}>
        <div className="flex h-14 items-center gap-2 px-4 md:hidden">
          <HeaderAvatar />
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <BrandLockup variant="compact" tone="onLight" className="max-w-full shrink-0" />
          </div>
          <NotificationBell />
        </div>
      </PageHeader>
      <div
        onTouchStart={(event) => {
          if (window.scrollY > 0) return;
          pulling.current = true;
          startY.current = event.touches[0]?.clientY ?? 0;
        }}
        onTouchMove={(event) => {
          if (!pulling.current) return;
          const y = event.touches[0]?.clientY ?? 0;
          setPull(Math.max(0, Math.min(88, y - startY.current)));
        }}
        onTouchEnd={() => {
          if (pull > 56) refreshFeed();
          pulling.current = false;
          setPull(0);
        }}
      >
        <PlayfulDove variant="stage" name={firstName(me?.name)} />
        <HomeComposeCard name={firstName(me?.name)} onWrite={() => openCompose()} />
        {pull > 8 || refreshing ? (
          <div className="flex justify-center py-2" aria-hidden>
            <img
              src="/dove-3d-restyle-proposed.png"
              alt=""
              className={cn("dove-refresh", refreshing ? "dove-refresh-flutter" : undefined)}
              style={{ opacity: refreshing ? 1 : Math.min(1, pull / 56) }}
            />
          </div>
        ) : null}
        {caughtUp ? <p className="px-4 py-2 text-center text-sm text-muted">You’re all caught up</p> : null}
        {feed.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-muted">No prayers in this feed yet.</p>
        ) : (
          feed.map((prayer, index) => (
            <PrayerCard key={prayer.id} prayer={prayer} tutorialFirst={index === 0} />
          ))
        )}
      </div>
    </>
  );
}

function HomeComposeCard({ name, onWrite }: { name: string; onWrite: () => void }) {
  return (
    <button
      type="button"
      onClick={onWrite}
      className="mx-4 mt-3 mb-2 block w-[calc(100%-2rem)] rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4 text-left shadow-[0_8px_24px_rgba(28,25,21,0.06)]"
      data-tutorial="write"
    >
      <p className="text-[20px] font-bold leading-tight text-[#1A1A1A]">What’s on your heart, {name}?</p>
      <p className="mt-1 text-sm text-[#3A3A3A]">Share a prayer with your church, family, or groups.</p>
      <span className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#D9A92A] bg-[#F6CC46] text-sm font-bold text-[#1A1A1A]">
        <PenLine className="size-4" strokeWidth={2.2} />
        Write a prayer request
      </span>
    </button>
  );
}
