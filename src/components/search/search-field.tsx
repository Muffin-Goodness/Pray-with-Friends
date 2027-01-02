import { Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { WhoCard } from "@/components/prayer/prayer-card";
import { matchPeople, matchPrayers, searchQuery } from "@/lib/search";
import { usePrayerStore } from "@/lib/store";
import { useViewerReady } from "@/lib/viewer-ready";
import { cn } from "@/lib/utils";

export function SearchField({
  placeholder = "Search",
  className,
  fieldClassName,
  initialQuery = "",
  suggestions = true,
}: {
  placeholder?: string;
  className?: string;
  fieldClassName?: string;
  initialQuery?: string;
  suggestions?: boolean;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const users = usePrayerStore((s) => s.users);
  const prayers = usePrayerStore((s) => s.prayers);
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const memberships = usePrayerStore((s) => s.memberships);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const viewerReady = useViewerReady();

  const query = searchQuery(q);
  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);
  const results = useMemo(() => {
    return {
      users: matchPeople(users, query).slice(0, 4),
      prayers: matchPrayers(prayers, users, query, me, joined, reported).slice(0, 3),
    };
  }, [users, prayers, query, me, joined, memberships, reported, viewerReady]);

  const open = suggestions && focused && query.length > 0;

  function go(next = q) {
    const value = next?.trim();
    if (!value) return;
    setFocused(false);
    void navigate({ to: "/explore", search: { q: value } });
  }

  return (
    <div className={cn("relative", className)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className={cn(
          "flex h-11 items-center gap-2 rounded-full bg-surface px-3 ring-1 ring-transparent",
          focused && "ring-accent",
          fieldClassName,
        )}
      >
        <button type="submit" aria-label="Search" className="flex size-8 items-center justify-center rounded-full text-muted hover:text-fg">
          <Search className={cn("size-4.5", focused && "text-accent")} />
        </button>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 180)}
          placeholder={placeholder}
          suppressHydrationWarning
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-fg placeholder:text-muted focus:outline-none"
        />
      </form>
      {open ? (
        <div className="absolute inset-x-0 top-12 z-20 max-h-96 overflow-y-auto rounded-xl bg-surface py-2 text-fg shadow-[0_0_0_1px_var(--color-border)] shadow-float">
          {results.users.length === 0 && results.prayers.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">No results for “{q?.trim()}”</p>
          ) : (
            <>
              {results.users.length > 0 ? (
                <p className="px-4 pt-1 pb-1 text-xs font-bold uppercase tracking-wide text-muted">People</p>
              ) : null}
              {results.users.map((u) => (
                <div key={u.id} onMouseDown={(e) => e.preventDefault()}>
                  <WhoCard user={u} />
                </div>
              ))}
              {results.prayers.length > 0 ? (
                <p className="px-4 pt-2 pb-1 text-xs font-bold uppercase tracking-wide text-muted">Prayers</p>
              ) : null}
              {results.prayers.map((p) => {
                const author = users.find((u) => u.id === p.authorId);
                return (
                  <div key={p.id} className="px-4 py-3 hover:bg-hover" onMouseDown={(e) => e.preventDefault()}>
                    {author ? (
                      <Link
                        to="/$handle"
                        params={{ handle: author?.handle }}
                        className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold"
                        onMouseDown={(e) => e.preventDefault()}
                      >
                        {author?.name}
                      </Link>
                    ) : null}
                    <Link
                      to="/prayer/$id"
                      params={{ id: p.id }}
                      search={p.visibility === "public" || p.alsoPublic ? { v: "public" } : {}}
                      onMouseDown={(e) => e.preventDefault()}
                      className="block cursor-pointer truncate text-sm text-muted"
                    >
                      {p.text}
                    </Link>
                  </div>
                );
              })}
            </>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => go()}
            className="w-full px-4 py-3 text-left text-sm text-primary hover:bg-hover"
          >
            Search for “{q?.trim()}”
          </button>
        </div>
      ) : null}
    </div>
  );
}
