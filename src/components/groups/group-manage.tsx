import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ArrowLeft, Check, ImagePlus, Pencil, Search, Users } from "lucide-react";
import { PhotoCropper } from "@/components/user/edit-profile";
import { UserAvatar } from "@/components/user/avatar";
import { canStoreValue } from "@/lib/group-access";
import { memberCountLabel } from "@/lib/social";
import { isHiddenId } from "@/lib/hidden";
import { isSealedGroup } from "@/lib/prayer-warriors";
import { usePrayerStore } from "@/lib/store";
import type { Community, User } from "@/lib/types";
import { firstName } from "@/lib/privacy";

const DEFAULT_LETTERS: Record<string, string> = {
  c_mens: "M",
  c_life: "L",
  c_family: "F",
  c_night: "N",
  c_healing: "H",
  c_campus: "C",
  c_household: "O",
  church: "✝",
};

export function EditGroupButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]"
    >
      <Pencil className="size-4" aria-hidden />
      Edit group
    </button>
  );
}

export function EditGroupScreen({
  community,
  title,
  image,
  memberCount,
  savedName,
  onCancel,
  onMembers,
  onSaved,
}: {
  community: Community;
  title: string;
  image?: string;
  memberCount: number;
  savedName?: string;
  onCancel: () => void;
  onMembers: () => void;
  onSaved: () => void;
}) {
  const saveGroup = usePrayerStore((s) => s.saveGroupProfile);
  const [name, setName] = useState(title);
  const [draftImage, setDraftImage] = useState<string | undefined>(image);
  const [file, setFile] = useState<File | null>(null);
  const unchanged = name?.trim() === title?.trim();
  const previewName = unchanged ? cardLabel(community.id, community.name, savedName) : name?.trim() || title;
  const previewLetter = unchanged
    ? savedName?.trim()
      ? savedName?.trim().slice(0, 1).toUpperCase()
      : (DEFAULT_LETTERS[community.id] ?? previewName.slice(0, 1).toUpperCase())
    : name?.trim().slice(0, 1).toUpperCase() || "G";

  function save() {
    const next = name?.trim();
    if (!next) {
      toast("Add a group name");
      return;
    }
    if (draftImage && draftImage !== image && draftImage.startsWith("data:") && !canStoreValue(draftImage)) {
      toast("Couldn't save that image. Storage is full, so the previous image stays.");
      return;
    }
    const ok = saveGroup(community.id, {
      ...(next !== title ? { name: next } : {}),
      ...(draftImage && draftImage !== image ? { image: draftImage } : {}),
    });
    if (!ok) {
      toast("Only the group leader can save this");
      return;
    }
    onSaved();
  }

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-cream/95 px-2 py-2">
        <button type="button" aria-label="Back" onClick={onCancel} className="flex size-11 items-center justify-center rounded-full">
          <ArrowLeft className="size-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">Edit group</h1>
        <button
          type="button"
          onClick={save}
          className="h-9 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
        >
          Save
        </button>
      </header>
      <div className="px-4 py-4">
        <p className="text-xs font-bold tracking-wide text-muted">GROUP IMAGE</p>
        <div className="mt-2 flex items-center gap-3">
          <GroupPreview name={previewName} image={draftImage} count={memberCount} letter={previewLetter} />
          <div className="min-w-0">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]">
              <ImagePlus className="size-4" aria-hidden />
              Change image
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const next = e.target.files?.[0];
                  e.target.value = "";
                  if (next) setFile(next);
                }}
              />
            </label>
            <p className="mt-2 text-sm text-muted">This is the picture on the group’s card on the Communities page.</p>
          </div>
        </div>
        <label className="mt-6 block">
          <span className="text-xs font-bold tracking-wide text-muted">GROUP NAME</span>
          <input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value.slice(0, 40))}
            className="mt-2 w-full rounded-xl border border-[#D9A92A] bg-white px-3 py-2 text-base text-[#1C1915]"
          />
          <span className="mt-1 block text-right text-xs text-muted">{name.length}/40</span>
        </label>
        <button type="button" onClick={onMembers} className="mt-2 flex w-full items-center gap-3 border-y border-border py-3 text-left">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#F6CC46] text-[#3a2a08]">
            <Users className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Members</span>
            <span className="block text-sm text-muted">{memberCountLabel(memberCount)} · Add or remove people</span>
          </span>
          <span aria-hidden className="text-muted">›</span>
        </button>
        <button type="button" onClick={onCancel} className="mt-4 text-sm font-semibold text-fg">
          Cancel
        </button>
      </div>
      {file ? (
        <PhotoCropper
          file={file}
          title="Crop group image"
          shape="card"
          onCancel={() => setFile(null)}
          onSave={(url) => {
            setDraftImage(url);
            setFile(null);
          }}
        />
      ) : null}
    </>
  );
}

export function MembersScreenFor({
  groupId,
  title,
  members,
  leaderId,
  onBack,
  onAdd,
}: {
  groupId: string;
  title: string;
  members: User[];
  leaderId: string;
  onBack: () => void;
  onAdd: () => void;
}) {
  const meId = usePrayerStore((s) => s.currentUserId);
  const isLeader = usePrayerStore((s) => s.leaders?.[groupId] === s.currentUserId);
  const remove = usePrayerStore((s) => s.removeGroupMember);
  const [pending, setPending] = useState<User | null>(null);
  return (
    <>
      <ScreenHead title={title} onBack={onBack} />
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm text-muted">{memberCountLabel(members.length)}</p>
        {isLeader && !isSealedGroup(groupId) ? (
          <button
            type="button"
            onClick={onAdd}
            className="h-9 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 text-sm font-bold text-[#3a2a08]"
          >
            + Add people
          </button>
        ) : null}
      </div>
      <ul>
        {members.map((user) => {
          const leader = user?.id === leaderId;
          return (
            <li key={user?.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
              <UserAvatar user={user} size={40} link={false} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{user?.name}</span>
                {user?.id === meId ? <span className="text-sm text-muted">You</span> : null}
              </span>
              {leader ? (
                <span className="rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 py-1 text-xs font-bold text-[#3a2a08]">
                  Leader
                </span>
              ) : isLeader ? (
                <button
                  type="button"
                  onClick={() => setPending(user)}
                  className="h-8 rounded-full border border-[#E5484D] px-3 text-sm font-bold text-[#E5484D]"
                >
                  Remove
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {pending
        ? createPortal(
            <RemoveDialog
              user={pending}
              groupName={title.replace(/ members$/, "")}
              onCancel={() => setPending(null)}
              onRemove={() => {
                remove(groupId, pending.id);
                setPending(null);
              }}
            />,
            document.body,
          )
        : null}
    </>
  );
}

export function AddPeopleScreen({
  groupId,
  groupName,
  memberIds,
  onDone,
}: {
  groupId: string;
  groupName: string;
  memberIds: readonly string[];
  onDone: () => void;
}) {
  const users = usePrayerStore((s) => s.users);
  const add = usePrayerStore((s) => s.addGroupMember);
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const people = useMemo(() => {
    const q = query?.trim().toLowerCase();
    return users
      .filter((u) => !isHiddenId(u.id) && !memberIds.includes(u.id) && !added.includes(u.id))
      .filter((u) => !q || u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [added, memberIds, query, users]);
  const justAdded = users.filter((u) => added.includes(u.id));

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-cream/95 px-2 py-2">
        <button type="button" aria-label="Back" onClick={onDone} className="flex size-11 items-center justify-center rounded-full">
          <ArrowLeft className="size-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">Add people</h1>
        <button type="button" onClick={onDone} className="h-9 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg">
          Done
        </button>
      </header>
      <div className="px-4 py-3">
        <label className="flex h-11 items-center gap-2 rounded-full border border-border px-3">
          <Search className="size-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <p className="mt-3 text-sm text-muted">
          People you add join {groupName} right away and can see and post its prayers.
        </p>
      </div>
      <p className="px-4 pb-1 text-xs font-bold tracking-wide text-muted">SUGGESTED</p>
      <ul>
        {justAdded.map((user) => (
          <li key={user?.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
            <UserAvatar user={user} size={40} link={false} />
            <span className="min-w-0 flex-1 truncate font-bold">{user?.name}</span>
            <span className="inline-flex h-8 items-center gap-1 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 text-sm font-bold text-[#3a2a08]">
              <Check className="size-3.5" /> Added
            </span>
          </li>
        ))}
        {people.map((user) => (
          <li key={user?.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
            <UserAvatar user={user} size={40} link={false} />
            <span className="min-w-0 flex-1 truncate font-bold">{user?.name}</span>
            <button
              type="button"
              onClick={() => {
                add(groupId, user?.id);
                setAdded((ids) => (ids.includes(user?.id) ? ids : [...ids, user?.id]));
              }}
              className="h-8 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
            >
              Add
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function ScreenHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-cream/95 px-2 py-2">
      <button type="button" aria-label="Back" onClick={onBack} className="flex size-11 items-center justify-center rounded-full">
        <ArrowLeft className="size-5" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
    </header>
  );
}

function RemoveDialog({
  user,
  groupName,
  onCancel,
  onRemove,
}: {
  user: User;
  groupName: string;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const given = firstName(user?.name);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-surface p-4 text-fg shadow-xl">
        <div className="flex items-center gap-3">
          <UserAvatar user={user} size={48} link={false} />
          <h2 className="text-lg font-bold">Remove {user?.name}?</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {given} will no longer be in {groupName} and won’t see its prayers. Prayers {given} already posted stay in the group.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="h-10 rounded-full border border-border px-4 text-sm font-bold">
            Cancel
          </button>
          <button type="button" onClick={onRemove} className="h-10 rounded-full bg-[#E5484D] px-4 text-sm font-bold text-white">
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

function GroupPreview({
  name,
  image,
  count,
  letter,
}: {
  name: string;
  image?: string;
  count: number;
  letter: string;
}) {
  return (
    <span className="w-28 shrink-0 overflow-hidden rounded-2xl border border-[#D9A92A] bg-white">
      <span className="relative block aspect-[5/4] bg-[#E7E2D8]">
        {image ? <img src={image} alt="" className="size-full object-cover" /> : null}
        <span className="absolute bottom-2 left-2 flex size-8 items-center justify-center rounded-lg bg-[#4FA3D9] text-sm font-extrabold text-white">
          {letter}
        </span>
      </span>
      <span className="block px-1.5 py-2 text-center">
        <span className="block truncate text-sm font-extrabold text-[#1C2430]">{name}</span>
        <span className="block text-xs text-muted">{memberCountLabel(count)}</span>
      </span>
    </span>
  );
}

export function cardLabel(id: string, fallback: string, edited?: string) {
  if (edited?.trim()) return edited?.trim();
  if (id === "c_mens") return "Men’s";
  if (id === "c_life") return "Life";
  if (id === "c_family") return "Family";
  if (id === "church") return "Outpost";
  return fallback;
}
