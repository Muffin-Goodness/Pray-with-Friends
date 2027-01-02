import { useState } from "react";
import { UserAvatar } from "@/components/user/avatar";
import { DisplayName } from "@/components/user/display-name";
import { RequestedDate } from "@/components/prayer/requested-date";
import { ConfirmDelete } from "@/components/prayer/confirm-delete";
import { usePrayerStore } from "@/lib/store";
import type { Prayer } from "@/lib/types";

export function PrayerUpdates({ prayer }: { prayer: Prayer }) {
  const me = usePrayerStore((s) => s.currentUserId);
  const users = usePrayerStore((s) => s.users);
  const openFor = usePrayerStore((s) => s.updateComposerFor);
  const addUpdate = usePrayerStore((s) => s.addPrayerUpdate);
  const setAnswered = usePrayerStore((s) => s.setUpdateAnswered);
  const deleteUpdate = usePrayerStore((s) => s.deletePrayerUpdate);
  const openComposer = usePrayerStore((s) => s.openUpdateComposer);
  const closeComposer = usePrayerStore((s) => s.closeUpdateComposer);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const author = users.find((user) => user?.id === prayer.authorId);
  const mine = prayer.authorId === me;
  const updates = prayer.updates ?? [];
  const composing = mine && openFor === prayer.id;
  if (!author || (updates.length === 0 && !mine)) return null;

  return (
    <div className="mt-3" data-prayer-updates onClick={(event) => event.stopPropagation()}>
      {updates.length > 0 ? (
        <div className="rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] px-3 py-2">
          <p className="text-xs font-bold tracking-wide text-[#4FA3D9]">Updates</p>
          <ul className="mt-1">
            {updates.map((update) => {
              const who = users.find((user) => user?.id === prayer.authorId) ?? author;
              return (
                <li key={update.id} className="border-t border-[#D9A92A]/40 py-2 first:border-t-0">
                  <div className="flex items-center gap-2">
                    <UserAvatar user={who} size={28} />
                    <div className="min-w-0">
                      <DisplayName user={who} />
                      <p className="text-xs text-muted">
                        Update · <RequestedDate iso={update.createdAt} className="text-xs" />
                      </p>
                    </div>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-snug text-[#1C1915]">{update.text}</p>
                  {mine ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#3A2A05]">
                        <input
                          type="checkbox"
                          checked={Boolean(update.marksAnswered)}
                          onChange={(event) => setAnswered(prayer.id, update.id, event.target.checked)}
                          className="size-4 accent-[#D9A92A]"
                        />
                        This prayer has been answered
                      </label>
                      {update.marksAnswered ? (
                        <button
                          type="button"
                          onClick={() => setAnswered(prayer.id, update.id, false)}
                          className="text-xs font-bold text-[#E5484D] hover:underline"
                        >
                          Undo answered
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setConfirmId(update.id)}
                        className="text-xs font-bold text-[#E5484D] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {mine && !composing ? (
        <button
          type="button"
          onClick={() => openComposer(prayer.id)}
          className="mt-2 text-sm font-bold text-[#4FA3D9] hover:underline"
        >
          Add update
        </button>
      ) : null}
      {composing ? (
        <UpdateComposer
          onPost={(text, marksAnswered) => {
            addUpdate(prayer.id, text, marksAnswered);
            closeComposer();
          }}
          onCancel={closeComposer}
        />
      ) : null}
      {confirmId ? (
        <ConfirmDelete
          title="Delete this update?"
          onClose={() => setConfirmId(null)}
          onConfirm={() => {
            deleteUpdate(prayer.id, confirmId);
            setConfirmId(null);
          }}
        />
      ) : null}
    </div>
  );
}

function UpdateComposer({
  onPost,
  onCancel,
}: {
  onPost: (text: string, marksAnswered: boolean) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const [answered, setAnswered] = useState(false);
  const disabled = text?.trim().length === 0;
  return (
    <form
      className="mt-2 rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled) return;
        onPost(text, answered);
      }}
    >
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Share how things are going…"
        rows={3}
        className="w-full resize-none bg-transparent text-sm leading-snug text-[#1C1915] placeholder:text-muted focus:outline-none"
      />
      <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#3A2A05]">
        <input
          type="checkbox"
          checked={answered}
          onChange={(event) => setAnswered(event.target.checked)}
          className="size-4 accent-[#D9A92A]"
        />
        This prayer has been answered
      </label>
      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={disabled}
          className="h-9 rounded-full bg-[#F6CC46] px-4 text-sm font-bold text-[#3A2A05] disabled:opacity-50"
        >
          Post update
        </button>
        <button type="button" onClick={onCancel} className="h-9 rounded-full border border-[#D9A92A] px-4 text-sm font-semibold">
          Cancel
        </button>
      </div>
    </form>
  );
}
