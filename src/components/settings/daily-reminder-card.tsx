import { useEffect, useState } from "react";
import {
  loadDailyReminder,
  notificationsGranted,
  onDailyReminderReady,
  reminderClock,
  requestReminderPermission,
  saveDailyReminder,
  type DailyReminderSettings,
  type ReminderPreset,
} from "@/lib/daily-reminder";

const CHOICES: { id: ReminderPreset; label: string; detail: string }[] = [
  { id: "morning", label: "Morning", detail: "7:00 AM" },
  { id: "evening", label: "Evening", detail: "7:00 PM" },
  { id: "custom", label: "Custom time", detail: "Pick any time of day" },
];

export function DailyReminderCard() {
  const [settings, setSettings] = useState<DailyReminderSettings>({
    enabled: false,
    preset: "evening",
    hour: 19,
    minute: 0,
  });
  const [blocked, setBlocked] = useState(false);

  useEffect(
    () =>
      onDailyReminderReady(() => {
        setSettings(loadDailyReminder());
      }),
    [],
  );

  useEffect(() => {
    setBlocked(settings.enabled && !notificationsGranted());
  }, [settings.enabled]);

  function commit(next: DailyReminderSettings) {
    setSettings(next);
    saveDailyReminder(next);
  }

  async function toggle() {
    if (settings.enabled) {
      commit({ ...settings, enabled: false });
      setBlocked(false);
      return;
    }
    const permission = await requestReminderPermission();
    commit({ ...settings, enabled: true });
    setBlocked(permission !== "granted");
  }

  const clock = to12(settings.preset === "custom" ? settings.hour : reminderClock(settings).hour);
  const minute = settings.preset === "custom" ? settings.minute : reminderClock(settings).minute;
  const custom = settings.preset === "custom";

  return (
    <section className="border-b border-border px-4 py-5">
      <h2 className="text-sm font-bold text-muted">Notifications</h2>
      <div className="mt-3 rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#1C1915]">Daily prayer reminder</h3>
            <p className="mt-1 text-sm text-[#3A2A05]">A gentle nudge to pray through your daily list.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Daily prayer reminder"
            onClick={() => void toggle()}
            className={
              settings.enabled
                ? "relative mt-1 h-6 w-11 shrink-0 rounded-full bg-[#F6CC46]"
                : "relative mt-1 h-6 w-11 shrink-0 rounded-full bg-[#E5E5E5]"
            }
          >
            <span
              className={
                settings.enabled
                  ? "absolute top-0.5 left-0.5 size-5 translate-x-5 rounded-full border border-[#D9A92A] bg-white"
                  : "absolute top-0.5 left-0.5 size-5 rounded-full bg-white"
              }
            />
          </button>
        </div>

        <p className="mt-4 text-sm font-semibold text-[#1C1915]">When to remind you</p>
        <div className="mt-2 flex flex-col gap-2">
          {CHOICES.map((choice) => {
            const on = settings.preset === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                aria-pressed={on}
                onClick={() => commit({ ...settings, preset: choice.id })}
                className={
                  on
                    ? "flex items-center justify-between rounded-xl border border-[#D9A92A] bg-[#F6CC46] px-3 py-2 text-left"
                    : "flex items-center justify-between rounded-xl border border-[#D9A92A] bg-white px-3 py-2 text-left"
                }
              >
                <span className="text-sm font-bold text-[#1C1915]">{choice.label}</span>
                <span className="text-sm text-[#3A2A05]">{choice.detail}</span>
              </button>
            );
          })}
        </div>

        <div className={custom ? "mt-3 flex gap-2" : "mt-3 flex gap-2 opacity-50"}>
          <TimeSelect
            label="Hour"
            value={String(clock.hour)}
            disabled={!custom}
            options={Array.from({ length: 12 }, (_, i) => String(i + 1))}
            onChange={(value) => commit({ ...settings, hour: to24(Number(value), clock.ap), minute: settings.minute })}
          />
          <TimeSelect
            label="Minute"
            value={String(minute).padStart(2, "0")}
            disabled={!custom}
            options={Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))}
            onChange={(value) => commit({ ...settings, minute: Number(value) })}
          />
          <TimeSelect
            label="AM/PM"
            value={clock.ap}
            disabled={!custom}
            options={["AM", "PM"]}
            onChange={(value) =>
              commit({ ...settings, hour: to24(clock.hour, value === "PM" ? "PM" : "AM"), minute: settings.minute })
            }
          />
        </div>

        <p className="mt-3 text-sm text-[#3A2A05]">
          One reminder a day at the chosen time, skipped if you’ve already prayed today.
        </p>
        {blocked ? (
          <p className="mt-2 text-sm font-semibold text-[#E5484D]">
            Notifications are blocked in this browser. We’ll remind you in the app instead.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function TimeSelect({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 flex-1 text-xs font-semibold text-[#3A2A05]">
      {label}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-10 w-full rounded-lg border border-[#D9A92A] bg-white px-2 text-sm text-[#1C1915] disabled:cursor-not-allowed"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function to12(hour24: number) {
  const ap: "AM" | "PM" = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour, ap };
}

function to24(hour12: number, ap: "AM" | "PM") {
  if (ap === "AM") return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}
