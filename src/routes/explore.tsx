import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PrayerCard, WhoCard } from "@/components/prayer/prayer-card";
import { TopPrayers } from "@/components/prayer/top-prayers";
import { SearchField } from "@/components/search/search-field";
import { prayerIncludesPublic, sharesPrayerGroup } from "@/lib/social";
import { isHiddenId } from "@/lib/hidden";
import { viewerCanSeePrayer } from "@/lib/top-prayers";
import { matchPeople, matchPrayers, answeredGroupPrayers, searchQuery } from "@/lib/search";
import { TRENDS } from "@/lib/seed";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import { cn } from "@/lib/utils";
import type { Prayer } from "@/lib/types";

type ExploreSearch = { q?: string; more?: string; feed?: string; tab?: string; answered?: 1 };

function answeredFlag(value: unknown): 1 | undefined {
  return value === 1 || value === "1" || value === true || value === "true" ? 1 : undefined;
}
type ExploreTab = "public" | "top" | "answered";

export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): ExploreSearch => ({
    q: typeof s.q === "string" ? s.q : undefined,
    more: typeof s.more === "string" ? s.more : undefined,
    feed: s.feed === "public" ? "public" : undefined,
    tab: s.tab === "public" || s.tab === "top" || s.tab === "answered" ? s.tab : undefined,
    answered: answeredFlag(s.answered),
  }),
  component: Explore,
});

const PREVIEW = 3;

function Explore() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const { q: qParam, more, feed, tab: tabParam, answered } = Route.useSearch();
  const navigate = useNavigate();
  const prayers = usePrayerStore((s) => s.prayers);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const users = usePrayerStore((s) => s.users);
  const me = useCurrentUser();
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const discoverPublic = usePrayerStore((s) => s.discoverPublic);
  const setDiscoverPublic = usePrayerStore((s) => s.setDiscoverPublic);
  const query = searchQuery(qParam ?? "");
  const label = qParam?.trim() || query;

  const results = useMemo(() => {
    try {
      const people = matchPeople(users, query);
      const prayerHits = matchPrayers(prayers, users, query, me?.id ?? "", joined, reported);
      const visible = prayers.filter(
        (p) => !p.replyToId && !p.liftOfId && !reported.includes(p.id) && !isHiddenId(p.authorId) && viewerCanSeePrayer(p, me?.id ?? "",  joined),
      );
      const topics = matchTopics(visible, query);
      const scripture = visible.filter((p) => scriptureMatches(p, query));
      return { people, prayerHits, topics, scripture };
    } catch {
      return { people: [], prayerHits: [] as Prayer[], topics: [] as TopicHit[], scripture: [] as Prayer[] };
    }
  }, [users, prayers, query, me?.id, joined, memberships, reported, viewerReady]);

  const answeredOn = answered === 1;
  const answeredPrayers = useMemo(
    () => (answeredOn ? answeredGroupPrayers(prayers, query, me?.id ?? "", joined, reported) : []),
    [answeredOn, prayers, query, me?.id, joined, memberships, reported, viewerReady],
  );
  const empty =
    !answeredOn &&
    query &&
    results.people.length === 0 &&
    results.prayerHits.length === 0 &&
    results.topics.length === 0 &&
    results.scripture.length === 0;

  const publicPrayers = useMemo(() => {
    return prayers
      .filter(
        (p) =>
          !p.replyToId &&
          !p.liftOfId &&
          !reported.includes(p.id) &&
          !isHiddenId(p.authorId) &&
          prayerIncludesPublic(p) &&
          viewerCanSeePrayer(p, me?.id ?? "",  joined),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [prayers, reported, me?.id, joined, memberships, viewerReady]);

  const tab: ExploreTab =
    feed === "public" || tabParam === "public" || !tabParam ? "public" : tabParam === "answered" ? "answered" : "top";

  function pickTab(next: ExploreTab) {
    void navigate({
      to: "/explore",
      search: next === "public" ? { feed: "public" } : { tab: next },
    });
  }

  return (
    <>
      <PageHeader title="Explore">
        <div className="px-4 pb-2">
          <SearchField
            placeholder="Search Pray with Friends"
            fieldClassName="bg-surface-2"
            initialQuery={qParam ?? ""}
            suggestions={false}
          />
        </div>
        <div className="px-4 pb-2">
          <button
            type="button"
            aria-pressed={answeredOn}
            onClick={() =>
              void navigate({
                to: "/explore",
                search: {
                  q: qParam,
                  more,
                  feed,
                  tab: tabParam,
                  answered: answeredOn ? undefined : 1,
                },
              })
            }
            className={
              answeredOn
                ? "h-8 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 text-sm font-bold text-[#3A2A05]"
                : "h-8 rounded-full border border-[#D9A92A] bg-[#FAFAF8] px-3 text-sm font-semibold text-[#1C1915]"
            }
          >
            Answered
          </button>
        </div>
        {!query && !answeredOn ? (
          <div
            className={cn(
              "flex max-w-full gap-1 overflow-x-auto px-3 pb-2 scrollbar-hide",
              !discoverPublic && "max-md:hidden",
            )}
            role="tablist"
            aria-label="Explore"
          >
            {(
              [
                ["public", "Public prayers"],
                ["top", "Top prayers"],
                ["answered", "Top answered"],
              ] as const
            ).map(([id, label]) => {
              const on = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pickTab(id)}
                  className={
                    on
                      ? "h-9 shrink-0 rounded-full bg-primary px-3 text-sm font-bold whitespace-nowrap text-primary-fg"
                      : "h-9 shrink-0 rounded-full bg-surface-2 px-3 text-sm font-semibold whitespace-nowrap text-muted"
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}
      </PageHeader>

      {!answeredOn && !query && !discoverPublic ? (
        <p className="px-4 py-8 text-center md:hidden">
          <button type="button" onClick={() => setDiscoverPublic(true)} className="text-sm font-semibold text-muted">
            Discover public prayers
          </button>
        </p>
      ) : null}
      {!answeredOn && !query && discoverPublic ? (
        <div className="px-4 pt-2 md:hidden">
          <button type="button" onClick={() => setDiscoverPublic(false)} className="text-xs font-semibold text-muted">
            Hide public prayers
          </button>
        </div>
      ) : null}

      <div className={cn(!discoverPublic && !answeredOn && "max-md:hidden")}>
      {answeredOn ? (
        answeredPrayers.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted">No answered prayers in your groups yet.</p>
        ) : (
          answeredPrayers.map((p) => (
            <PrayerCard
              key={p.id}
              prayer={p}
              asPublic={!sharesPrayerGroup(me?.id ?? "",  p, joined) && (p.visibility === "public" || Boolean(p.alsoPublic))}
            />
          ))
        )
      ) : null}
      {!answeredOn && !query && tab === "public" ? (
        publicPrayers.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted">No public prayers yet.</p>
        ) : (
          publicPrayers.map((p) => <PrayerCard key={p.id} prayer={p} asPublic />)
        )
      ) : null}

      {!answeredOn && !query && tab === "top" ? <TopPrayers framed={false} limit={5} expandTo={15} kind="top" /> : null}
      {!answeredOn && !query && tab === "answered" ? (
        <TopPrayers framed={false} limit={5} expandTo={15} kind="answered" />
      ) : null}
      </div>

      {empty ? <p className="px-6 py-12 text-center text-sm text-muted">No results for “{label}”</p> : null}

      {!answeredOn && query && results.people.length > 0 ? (
        <ResultSection
          title="People"
          moreLabel="See all people"
          expanded={more === "people"}
          count={results.people.length}
          q={label}
          section="people"
        >
          {(more === "people" ? results.people : results.people.slice(0, PREVIEW)).map((u) => (
            <div key={u.id} className="border-b border-border">
              <WhoCard user={u} showHandle />
            </div>
          ))}
        </ResultSection>
      ) : null}

      {!answeredOn && query && results.prayerHits.length > 0 ? (
        <ResultSection
          title="Prayers"
          moreLabel="See all prayers"
          expanded={more === "prayers"}
          count={results.prayerHits.length}
          q={label}
          section="prayers"
        >
          {(more === "prayers" ? results.prayerHits : results.prayerHits.slice(0, PREVIEW)).map((p) => (
            <PrayerCard
              key={p.id}
              prayer={p}
              asPublic={!sharesPrayerGroup(me?.id ?? "",  p, joined) && prayerIncludesPublic(p)}
            />
          ))}
        </ResultSection>
      ) : null}

      {!answeredOn && query && results.topics.length > 0 ? (
        <ResultSection
          title="Topics"
          moreLabel="See all"
          expanded={more === "topics"}
          count={results.topics.length}
          q={label}
          section="topics"
        >
          {(more === "topics" ? results.topics : results.topics.slice(0, PREVIEW)).map((t) => (
            <Link
              key={t.tag}
              to="/explore"
              search={{ q: t.tag }}
              className="block border-b border-border px-4 py-4 hover:bg-hover"
            >
              <p className="text-xs text-muted">{t.context}</p>
              <p className="text-lg font-bold">#{t.label}</p>
              {t.countLabel ? <p className="text-sm text-muted">{t.countLabel}</p> : null}
            </Link>
          ))}
        </ResultSection>
      ) : null}

      {!answeredOn && query && results.scripture.length > 0 ? (
        <ResultSection
          title="Scripture"
          moreLabel="See all"
          expanded={more === "scripture"}
          count={results.scripture.length}
          q={label}
          section="scripture"
        >
          {(more === "scripture" ? results.scripture : results.scripture.slice(0, PREVIEW)).map((p) => (
            <Link
              key={p.id}
              to="/prayer/$id"
              params={{ id: p.id }}
              className="block border-b border-border px-4 py-4 hover:bg-hover"
            >
              <p className="text-sm font-bold text-primary">{p.scripture?.ref}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted">{p.scripture?.text}</p>
            </Link>
          ))}
        </ResultSection>
      ) : null}
    </>
  );
}

function ResultSection({
  title,
  moreLabel,
  expanded,
  count,
  q,
  section,
  children,
}: {
  title: string;
  moreLabel: string;
  expanded: boolean;
  count: number;
  q: string;
  section: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="border-b border-border px-4 py-3 text-lg font-extrabold">{title}</h2>
      {children}
      {!expanded && count > PREVIEW ? (
        <Link
          to="/explore"
          search={{ q, more: section }}
          className="block px-4 py-3.5 text-[15px] text-primary hover:bg-hover"
        >
          {moreLabel}
        </Link>
      ) : null}
    </section>
  );
}

type TopicHit = { label: string; tag: string; context: string; countLabel: string };

function matchTopics(prayers: Prayer[], query: string): TopicHit[] {
  if (!query) return [];
  const seen = new Set<string>();
  const hits: TopicHit[] = [];
  for (const trend of TRENDS) {
    const blob = `${trend.label} ${trend.tag} ${trend.context}`.toLowerCase();
    if (!blob.includes(query)) continue;
    seen.add(trend.tag.toLowerCase());
    hits.push(trend);
  }
  for (const prayer of prayers) {
    for (const tag of prayer.tags ?? []) {
      const key = String(tag).toLowerCase();
      if (!key.includes(query) || seen.has(key)) continue;
      seen.add(key);
      hits.push({ label: tag, tag, context: "Topic", countLabel: "" });
    }
  }
  return hits;
}

function scriptureMatches(prayer: Prayer, query: string) {
  if (!query || !prayer.scripture) return false;
  return (
    prayer.scripture.ref.toLowerCase().includes(query) ||
    prayer.scripture.text.toLowerCase().includes(query)
  );
}
