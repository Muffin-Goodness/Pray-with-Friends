import { Link } from "@tanstack/react-router";
import { WhoCard } from "@/components/prayer/prayer-card";
import { TopPrayers } from "@/components/prayer/top-prayers";
import { SearchField } from "@/components/search/search-field";
import { isHiddenUser } from "@/lib/hidden";
import { useCurrentUser, usePrayerStore } from "@/lib/store";

export function RightRail() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-rail shrink-0 overflow-y-auto scrollbar-hide pl-7 pr-4 lg:block">
      <div className="sticky top-0 z-10 bg-bg py-1.5">
        <SearchField />
      </div>
      <TopPrayers limit={5} />
      <WhoToFollow />
      <footer className="flex flex-col gap-1 px-4 py-4 text-[13px] text-chrome-muted">
        <p className="font-serif text-sm text-cream">Pray with Friends</p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cream">
          One prayer can change everything
        </p>
        <p className="mt-2">© {new Date().getFullYear()} Pray with Friends</p>
      </footer>
    </aside>
  );
}

function WhoToFollow() {
  const me = useCurrentUser();
  const follows = usePrayerStore((s) => s.follows);
  const users = usePrayerStore((s) => s.users);
  const followingIds = new Set(follows.filter((f) => me != null && f.followerId === me?.id).map((f) => f.followeeId));
  const suggestions = users.filter((u) => me == null || (u.id !== me?.id && !followingIds.has(u.id) && !isHiddenUser(u))).slice(0, 3);
  if (suggestions.length === 0) return null;
  return (
    <section className="mt-4 overflow-hidden rounded-2xl bg-surface text-fg">
      <h2 className="px-4 py-3 text-xl font-extrabold tracking-tight">Who to follow</h2>
      {suggestions.map((u) => (
        <WhoCard key={u.id} user={u} />
      ))}
      <Link to="/explore" className="block px-4 py-3.5 text-[15px] text-primary hover:bg-hover">
        Show more
      </Link>
    </section>
  );
}
