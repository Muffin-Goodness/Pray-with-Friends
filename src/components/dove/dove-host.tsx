import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { DoveIcon } from "@/components/dove/dove-icon";
import { DoveLive } from "@/components/dove/dove-live";
import { DoveMark, useIsDark, type OpenDoveMood } from "@/components/dove/dove-mark";
import {
  dateKey,
  doveCopy,
  doveFirstName,
  doveMood,
  goalNoteCopy,
  personalNoteCopy,
  type DovePrompt,
  type GoalNote,
  type PersonalNote,
  type HabitState,
} from "@/lib/dove";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function DoveHost() {
  const habit = usePrayerStore((s) => s.habit);
  const composeOpen = usePrayerStore((s) => s.composeOpen);
  const prayerRoomOpen = usePrayerStore((s) => s.prayerRoomOpen);
  const dismiss = usePrayerStore((s) => s.dismissDove);
  const dismissGoalNote = usePrayerStore((s) => s.dismissGoalNote);
  const dismissPersonalNote = usePrayerStore((s) => s.dismissPersonalNote);
  const myName = usePrayerStore((s) => s.users.find((u) => u.id === s.currentUserId)?.name);
  const openPrayerRoom = usePrayerStore((s) => s.openPrayerRoom);
  const syncDove = usePrayerStore((s) => s.syncDove);
  const fireReminder = usePrayerStore((s) => s.fireDoveReminder);
  const fireNudge = usePrayerStore((s) => s.fireEveningNudge);

  useEffect(() => {
    const run = () => usePrayerStore.getState().syncDove();
    const unsub = usePrayerStore.persist.onFinishHydration(run);
    if (usePrayerStore.persist.hasHydrated()) run();
    return unsub;
  }, [syncDove]);

  useEffect(() => {
    const id = window.setInterval(() => {
      fireReminder();
    }, 20_000);
    fireReminder();
    return () => window.clearInterval(id);
  }, [fireReminder]);

  useEffect(() => {
    const id = window.setInterval(() => {
      fireNudge();
    }, 20_000);
    fireNudge();
    return () => window.clearInterval(id);
  }, [fireNudge]);

  const pending = habit?.pending === "morning" || habit?.pending === "grace" ? null : (habit?.pending ?? null);
  const celebrating = pending === "celebrate" || pending === "milestone";
  const goalNote = habit?.goalNote && habit.goalNoteOn === dateKey() ? habit.goalNote : null;
  const personal =
    habit?.personalNote && habit.personalNoteOn === dateKey()
      ? habit.personalNote
      : pending === "welcome"
        ? "welcome"
        : null;
  if (celebrating && habit) {
    return <StreakToast streak={habit.streak} onDismiss={dismiss} />;
  }
  if (!habit || composeOpen || prayerRoomOpen) return null;
  if (goalNote) {
    return <GoalEncouragement note={goalNote} onDismiss={dismissGoalNote} />;
  }
  if (personal) {
    return (
      <PersonalEncouragement
        note={personal}
        name={doveFirstName(myName)}
        habit={habit}
        onDismiss={dismissPersonalNote}
      />
    );
  }
  if (pending === "welcome" || !pending) return null;

  const mood = doveMood(habit);
  const copy = doveCopy(habit);
  const goal = habit.dailyGoal;
  const progress = goal ? Math.min(1, habit.prayedToday / goal) : 0;

  function act(prompt: DovePrompt) {
    if (prompt === "morning" || prompt === "late" || prompt === "welcome" || prompt === "reminder" || prompt === "nudge") {
      dismiss();
      openPrayerRoom();
      return;
    }
    dismiss();
  }

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-3",
        prayerRoomOpen || composeOpen ? "top-16 md:top-6" : "bottom-36 md:bottom-6 md:justify-end md:px-6",
      )}
    >
      <aside
        key={`${pending}-${habit.streak}`}
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-auto relative w-full max-w-sm rounded-2xl border border-border bg-surface p-3 text-fg shadow-[0_8px_28px_rgb(22_48_68/0.16)]",
        )}
      >
        <button
          type="button"
          aria-label="Dismiss encouragement"
          onClick={() => dismiss()}
          className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full text-muted hover:bg-hover"
        >
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-3 pr-6">
          <div className="relative size-16 shrink-0">
            {goal ? <GoalRing progress={progress} /> : null}
            <div className="absolute inset-0 flex items-center justify-center">
              <PopupDove
                mood={mood === "celebrating" ? "excited" : mood === "encouraging" || mood === "missing" ? "caring" : "friendly"}
                className="size-12"
                light={<DoveIcon mood={mood} className="size-12" />}
              />
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold">{copy.title}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{copy.body}</p>
            {goal ? (
              <p className="mt-1 text-xs font-semibold text-primary">
                {Math.min(habit.prayedToday, goal)} of {goal} today
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => act(pending)}
            className="h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg hover:bg-primary-hover"
          >
            Pray
          </button>
        </div>
      </aside>
    </div>
  );
}

function GoalEncouragement({ note, onDismiss }: { note: GoalNote; onDismiss: () => void }) {
  const copy = goalNoteCopy(note);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-[70] flex justify-center px-3 md:bottom-6 md:justify-end md:px-6">
      <aside
        role="status"
        aria-live="polite"
        className="pointer-events-auto relative w-full max-w-sm rounded-2xl border border-[#D9A92A] bg-surface p-3 text-fg shadow-[0_8px_28px_rgb(22_48_68/0.16)]"
      >
        <button
          type="button"
          aria-label="Dismiss encouragement"
          onClick={onDismiss}
          className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full text-muted hover:bg-hover"
        >
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-3 pr-6">
          <PopupDove mood={note === "twice" ? "caring" : "excited"} className="size-16" light={<DoveLive celebrate={note !== "twice"} className="size-14 shrink-0" />} />
          <div className="min-w-0">
            <p className="text-sm font-bold">{copy.title}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{copy.body}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function PersonalEncouragement({
  note,
  name,
  habit,
  onDismiss,
}: {
  note: PersonalNote;
  name: string;
  habit: HabitState;
  onDismiss: () => void;
}) {
  const copy = personalNoteCopy(note, name, habit);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-[70] flex justify-center px-3 md:bottom-6 md:justify-end md:px-6">
      <aside
        role="status"
        aria-live="polite"
        className="pointer-events-auto relative w-full max-w-sm rounded-2xl border border-[#D9A92A] bg-surface p-3 text-fg shadow-[0_8px_28px_rgb(22_48_68/0.16)]"
      >
        <button
          type="button"
          aria-label="Dismiss encouragement"
          onClick={onDismiss}
          className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full text-muted hover:bg-hover"
        >
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-3 pr-6">
          <PopupDove mood={note === "didit" ? "excited" : "caring"} className="size-16" light={<DoveLive celebrate={note === "didit"} className="size-14 shrink-0" />} />
          <div className="min-w-0">
            <p className="text-sm font-bold">{copy.title}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{copy.body}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function StreakToast({ streak, onDismiss }: { streak: number; onDismiss: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDismiss, 2000);
    return () => window.clearTimeout(id);
  }, [onDismiss, streak]);
  const label = streak === 1 ? "1-day prayer streak!" : `${streak}-day prayer streak!`;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-3 md:bottom-6">
      <button
        type="button"
        onClick={onDismiss}
        className="streak-toast pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-3 py-1.5 text-sm font-bold text-[#3a2a08] shadow-float"
      >
        <DoveMark mood="excited" size={40} open />
        {label}
      </button>
    </div>
  );
}

function PopupDove({
  mood,
  className,
  light,
}: {
  mood: OpenDoveMood;
  className?: string;
  light?: ReactNode;
}) {
  const dark = useIsDark();
  if (!dark && light) return light;
  return <DoveMark mood={mood} size={64} open={!dark} className={className} />;
}

function GoalRing({ progress }: { progress: number }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="absolute inset-0 size-16" aria-hidden>
      <circle cx="32" cy="32" r={r} className="stroke-border" strokeWidth="3" fill="none" />
      <circle
        cx="32"
        cy="32"
        r={r}
        className="stroke-accent"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}

export function reminderDue(now: Date, time: string, firedOn: string | null, prayedToday: boolean): boolean {
  const today = dateKey(now);
  if (firedOn === today || prayedToday) return false;
  const [hh, mm] = time.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const due = new Date(now);
  due.setHours(hh, mm, 0, 0);
  return now.getTime() >= due.getTime();
}
