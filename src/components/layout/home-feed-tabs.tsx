import { useState } from "react";
import { ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { toast } from "sonner";
import { usePrayerStore } from "@/lib/store";
import { unseenInScope } from "@/lib/my-people";
import { orderedJoined, moveIndex } from "@/lib/group-order";
import { viewerCanListGroup } from "@/lib/group-access";
import { useReorderDrag } from "@/components/groups/reorder";
import { cn } from "@/lib/utils";
import type { Community } from "@/lib/types";

const KINDS: { id: NonNullable<Community["kind"]>; label: string }[] = [
  { id: "church", label: "Church" },
  { id: "family", label: "Family" },
  { id: "mens", label: "Men’s" },
  { id: "womens", label: "Women’s" },
  { id: "life", label: "Life group" },
  { id: "household", label: "Family circle" },
  { id: "other", label: "Other" },
];

export function GroupChips({
  groupId,
  onGroup,
}: {
  groupId: string | null;
  onGroup: (id: string | null) => void;
}) {
  const communities = usePrayerStore((s) => s.communities);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const prayers = usePrayerStore((s) => s.prayers);
  const follows = usePrayerStore((s) => s.follows);
  const me = usePrayerStore((s) => s.currentUserId);
  const seenAt = usePrayerStore((s) => s.seenAt);
  const boosts = usePrayerStore((s) => s.boosts);
  const reported = usePrayerStore((s) => s.reportedPrayerIds);
  const markSeen = usePrayerStore((s) => s.markScopeSeen);
  const groupOrder = usePrayerStore((s) => s.groupOrder);
  const setGroupOrder = usePrayerStore((s) => s.setGroupOrder);
  const mine = orderedJoined(communities, joined, groupOrder).filter((c) => viewerCanListGroup(c.id, me));
  const following = new Set(follows.filter((f) => f.followerId === me).map((f) => f.followeeId));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const shown = editing
    ? draft.map((id) => communities.find((c) => c.id === id)).filter((c): c is Community => Boolean(c))
    : mine;
  const bind = useReorderDrag("chips", "x", shown.map((c) => c.id), (ids) => setDraft(ids));

  function pick(id: string | null) {
    onGroup(id);
    markSeen(id ?? "home");
  }

  return (
    <div className="min-w-0 max-w-full">
      <div className="flex gap-2 overflow-x-auto px-3 py-2 scrollbar-hide" role="listbox" aria-label="Groups">
        <Chip
          label="All"
          active={groupId === null}
          dot={unseenInScope(prayers, "home", me, joined, following, boosts ?? [], seenAt, reported)}
          onClick={() => pick(null)}
        />
        {shown.map((c, index) =>
          editing ? (
            <span
              key={c.id}
              data-reorder-group="chips"
              data-reorder-index={index}
              className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-border bg-surface-2 pr-1 pl-0.5 text-sm font-semibold"
            >
              <button type="button" aria-label={`Move ${c.name} earlier`} className="flex size-7 items-center justify-center" onClick={() => setDraft((ids) => moveIndex(ids, index, index - 1))}>
                <ChevronUp className="size-3.5" />
              </button>
              <button type="button" aria-label={`Reorder ${c.name}`} className="cursor-grab touch-none px-1" {...bind(index)}>
                {c.name}
              </button>
              <button type="button" aria-label={`Move ${c.name} later`} className="flex size-7 items-center justify-center" onClick={() => setDraft((ids) => moveIndex(ids, index, index + 1))}>
                <ChevronDown className="size-3.5" />
              </button>
            </span>
          ) : (
            <Chip
              key={c.id}
              label={c.name}
              active={groupId === c.id}
              dot={unseenInScope(prayers, c.id, me, joined, following, boosts ?? [], seenAt, reported)}
              onClick={() => pick(c.id)}
            />
          ),
        )}
        <Chip label="Create" active={false} onClick={() => setCreating(true)} />
        <button
          type="button"
          aria-label={editing ? "Done" : "Edit order"}
          onClick={() => {
            if (editing) {
              setGroupOrder(draft);
              setEditing(false);
            } else {
              setDraft(mine.map((c) => c.id));
              setEditing(true);
            }
          }}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-semibold text-muted hover:bg-hover hover:text-fg"
        >
          {editing ? "Done" : <Pencil className="size-4" />}
        </button>
      </div>
      {creating ? <CreateGroup onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

function Chip({
  label,
  active,
  dot,
  onClick,
}: {
  label: string;
  active: boolean;
  dot?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "relative h-8 max-w-[11rem] shrink-0 truncate rounded-full px-3 text-sm font-semibold",
        active ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:bg-hover hover:text-fg",
      )}
    >
      {label}
      {dot ? <span className="absolute top-1 right-1 size-2 rounded-full bg-[#D92D20]" aria-label="New prayers" /> : null}
    </button>
  );
}

export function CreateGroup({ onClose, onCreated }: { onClose?: () => void; onCreated?: (id: string) => void }) {
  const create = usePrayerStore((s) => s.createGroup);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<NonNullable<Community["kind"]>>("life");
  const [link, setLink] = useState<string | null>(null);

  function save() {
    const id = create(name, kind);
    const url = `${window.location.origin}/communities/${id}`;
    setLink(url);
    onCreated?.(id);
    toast("Group created");
  }

  return (
    <div className="min-w-0 max-w-full border-t border-border px-4 py-3">
      <p className="text-sm font-bold">Join or create a group</p>
      <label className="mt-2 block text-xs text-muted">
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 40))}
          className="mt-1 box-border w-full min-w-0 rounded-md border border-border bg-transparent px-3 py-2 text-sm"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setKind(item.id)}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-bold",
              kind === item.id ? "bg-primary text-primary-fg" : "border border-border text-muted",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={save} className="h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg">
          Create group
        </button>
        {onClose ? (
          <button type="button" onClick={onClose} className="h-9 rounded-full border border-border px-4 text-sm font-semibold">
            Cancel
          </button>
        ) : null}
      </div>
      {link ? (
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => toast("Link copied"));
          }}
          className="mt-2 max-w-full truncate text-left text-sm font-semibold text-primary"
        >
          Copy invite link
        </button>
      ) : null}
    </div>
  );
}

export function EmptyGroups() {
  return (
    <div className="px-4 py-8">
      <p className="text-lg font-bold">Join or create a group</p>
      <p className="mt-1 text-sm text-muted">Church, family, men’s, women’s, and life groups live here.</p>
      <CreateGroup />
    </div>
  );
}
