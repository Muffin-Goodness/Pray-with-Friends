import { useState } from "react";
import { chainOnDate, hourLabel, localDateKey } from "@/lib/group-week";
import { usePrayerStore } from "@/lib/store";

export function PrayerChainPanel({ prayerId, allowCreate = false }: { prayerId: string; allowCreate?: boolean }) {
  const chain = usePrayerStore((s) => s.prayerChains?.find((item) => item.prayerId === prayerId));
  const users = usePrayerStore((s) => s.users);
  const me = usePrayerStore((s) => s.currentUserId);
  const claim = usePrayerStore((s) => s.claimChainSlot);
  const leave = usePrayerStore((s) => s.leaveChainSlot);
  const create = usePrayerStore((s) => s.createPrayerChain);
  const prayer = usePrayerStore((s) => s.prayers.find((p) => p.id === prayerId));
  const [date, setDate] = useState(localDateKey());
  const [start, setStart] = useState(8);
  const [end, setEnd] = useState(17);
  const today = localDateKey();

  if (!prayer || prayer.replyToId) return null;
  const active = chain && chainOnDate(chain, today) ? chain : null;

  if (!active && !allowCreate) return null;

  if (!active) {
    const groupId = prayer.communityId;
    if (!groupId || prayer.visibility === "public" || prayer.visibility === "private") return null;
    return (
      <form
        className="mt-3 rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-3"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const from = Math.min(start, end);
          const to = Math.max(start, end);
          const slots = [];
          for (let hour = from; hour <= to; hour++) slots.push({ hour, userId: null });
          create({ prayerId, groupId, date, slots });
        }}
      >
        <p className="text-sm font-extrabold text-[#3a2a08]">Prayer chain</p>
        <p className="mt-1 text-sm text-[#3A3A3A]">Sign the group up hour by hour so someone is always covering this.</p>
        <label className="mt-2 block text-xs font-semibold text-[#3A3A3A]">
          Day
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 box-border w-full rounded-xl border border-[#D9A92A] bg-white px-3 py-2 text-sm"
          />
        </label>
        <div className="mt-2 flex gap-2">
          <HourSelect label="From" value={start} onChange={setStart} />
          <HourSelect label="To" value={end} onChange={setEnd} />
        </div>
        <button
          type="submit"
          className="mt-3 h-9 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]"
        >
          Start this chain
        </button>
      </form>
    );
  }

  const covered = active.slots.filter((slot) => slot.userId).length;
  return (
    <section
      className="mt-3 rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-3"
      onClick={(e) => e.stopPropagation()}
    >
      <p className="text-sm font-extrabold text-[#3a2a08]">Prayer chain</p>
      <p className="mt-0.5 text-xs text-[#3A3A3A]">
        {active.date === "today" ? "Today" : active.date} · {covered} covered, {active.slots.length - covered} open
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {active.slots.map((slot) => {
          const person = slot.userId ? users.find((u) => u.id === slot.userId) : undefined;
          const mine = slot.userId === me;
          return (
            <li key={slot.hour} className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5">
              <span className="text-sm font-semibold text-[#1C1915]">{hourLabel(slot.hour)}</span>
              {person ? (
                <span className="min-w-0 truncate text-sm text-[#3A3A3A]">{mine ? "You" : person.name}</span>
              ) : (
                <span className="text-sm font-semibold text-[#4FA3D9]">Open</span>
              )}
              {mine ? (
                <button
                  type="button"
                  onClick={() => leave(active.id, slot.hour)}
                  className="h-8 shrink-0 rounded-full border border-[#D9A92A] px-3 text-xs font-bold text-[#3a2a08]"
                >
                  Leave
                </button>
              ) : slot.userId ? null : (
                <button
                  type="button"
                  onClick={() => claim(active.id, slot.hour)}
                  className="h-8 shrink-0 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 text-xs font-bold text-[#3a2a08]"
                >
                  I'll cover it
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HourSelect({ label, value, onChange }: { label: string; value: number; onChange: (hour: number) => void }) {
  return (
    <label className="block flex-1 text-xs font-semibold text-[#3A3A3A]">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 box-border w-full rounded-xl border border-[#D9A92A] bg-white px-2 py-2 text-sm"
      >
        {Array.from({ length: 24 }, (_, hour) => (
          <option key={hour} value={hour}>
            {hourLabel(hour)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PrayerChainTeaser({ prayerId }: { prayerId: string }) {
  const chain = usePrayerStore((s) => s.prayerChains?.find((item) => item.prayerId === prayerId));
  const today = localDateKey();
  if (!chain || !chainOnDate(chain, today)) return null;
  const covered = chain.slots.filter((slot) => slot.userId).length;
  const open = chain.slots.length - covered;
  return (
    <p className="mt-2 text-sm font-semibold text-[#3a2a08]">
      Prayer chain · {covered} covered, {open} open
    </p>
  );
}
