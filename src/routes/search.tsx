import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PrayerCard, WhoCard } from "@/components/prayer/prayer-card";
import { matchPeople, matchPrayers, answeredGroupPrayers, searchQuery } from "@/lib/search";
import { sharesPrayerGroup } from "@/lib/social";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { useMarkViewerReady } from "@/lib/reveal-viewer";

type Search = { q?: string; tab?: string; answered?: 1 };

function answeredFlag(value: unknown): 1 | undefined {
  return value === 1 || value === "1" || value === true || value === "true" ? 1 : undefined;
}

export const Route = createFileRoute("/search")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s.q === "string" ? s.q : "",
    tab: s.tab === "people" ? "people" : undefined,
    answered: answeredFlag(s.answered),
  }),
  component: SearchPage,
});

function SearchPage() {
  const viewerReady = useViewerReady();
  useMarkViewerReady();
  const { q, tab, answered } = Route.useSearch();
  const navigate = useNavigate();
  const users = usePrayerStore((s) => s.users);
  const prayers = usePrayerStore((s) => s.prayers);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const query = searchQuery(q ?? "");
  const label = q?.trim() || query;
  const answeredOn = answered === 1;

  const userHits = useMemo(() => {
    try {
      return matchPeople(users, query);
    } catch {
      return [];
    }
  }, [users, query]);
  const prayerHits = useMemo(() => {
    try {
      return answeredOn
        ? answeredGroupPrayers(prayers, query, me, joined, reported)
        : matchPrayers(prayers, users, query, me, joined, reported);
    } catch {
      return [];
    }
  }, [prayers, users, query, me, joined, memberships, reported, answeredOn, viewerReady]);

  const peopleTab = tab === "people" && !answeredOn;
  const shownPeople = peopleTab ? userHits : userHits.slice(0, 3);

  function toggleAnswered() {
    void navigate({
      to: "/search",
      search: {
        q: q || undefined,
        tab: answeredOn ? tab : undefined,
        answered: answeredOn ? undefined : 1,
      },
    });
  }

  return (
    <>
      <PageHeader title={label ? `Results for “${label}”` : "Search"} back="/explore" />
      <div className="px-4 pt-3">
        <button
          type="button"
          aria-pressed={answeredOn}
          onClick={toggleAnswered}
          className={
            answeredOn
              ? "h-8 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 text-sm font-bold text-[#3A2A05]"
              : "h-8 rounded-full border border-[#D9A92A] bg-[#FAFAF8] px-3 text-sm font-semibold text-[#1C1915]"
          }
        >
          Answered
        </button>
      </div>
      {answeredOn ? (
        <section>
          <h2 className="border-b border-border px-4 py-3 text-lg font-extrabold">Answered</h2>
          {prayerHits.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">No answered prayers in your groups yet.</p>
          ) : (
            prayerHits.map((p) => (
              <PrayerCard
                key={p.id}
                prayer={p}
                asPublic={!sharesPrayerGroup(me, p, joined) && (p.visibility === "public" || Boolean(p.alsoPublic))}
              />
            ))
          )}
        </section>
      ) : !query ? (
        <p className="px-6 py-12 text-center text-sm text-muted">Try a name or topic.</p>
      ) : userHits.length === 0 && prayerHits.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted">No results for “{label}”</p>
      ) : peopleTab ? (
        <section>
          <h2 className="border-b border-border px-4 py-3 text-lg font-extrabold">People</h2>
          {shownPeople.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">No results for “{label}”</p>
          ) : (
            shownPeople.map((u) => (
              <div key={u.id} className="border-b border-border">
                <WhoCard user={u} showHandle />
              </div>
            ))
          )}
        </section>
      ) : (
        <>
          {shownPeople.length > 0 ? (
            <section>
              <h2 className="border-b border-border px-4 py-3 text-lg font-extrabold">People</h2>
              {shownPeople.map((u) => (
                <div key={u.id} className="border-b border-border">
                  <WhoCard user={u} showHandle />
                </div>
              ))}
              <Link
                to="/explore"
                search={{ q: label, more: "people" }}
                className="block px-4 py-3.5 text-[15px] text-primary hover:bg-hover"
              >
                See all people results
              </Link>
            </section>
          ) : null}
          <section>
            <h2 className="border-b border-border px-4 py-3 text-lg font-extrabold">Prayers</h2>
            {prayerHits.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">No prayers match “{label}”.</p>
            ) : (
              prayerHits.map((p) => (
                <PrayerCard
                  key={p.id}
                  prayer={p}
                  asPublic={!sharesPrayerGroup(me, p, joined) && (p.visibility === "public" || Boolean(p.alsoPublic))}
                />
              ))
            )}
          </section>
        </>
      )}
    </>
  );
}