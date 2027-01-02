import { toast } from "sonner";
import { dailyRoomQueue } from "./daily-list";
import { dateKey } from "./dove";
import { isHiddenId } from "./hidden";
import { usePrayerStore } from "./store";

const KEY = "prayerx-daily-reminder";
const FIRED_KEY = "prayerx-daily-reminder-fired";
const MIGRATED_KEY = "prayerx-daily-reminder-migrated";
const NOTE_ID = 1003;

export type ReminderPreset = "morning" | "evening" | "custom";

export type DailyReminderSettings = {
  enabled: boolean;
  preset: ReminderPreset;
  /** 0–23. Used when preset is custom. Morning is 7:00, evening is 19:00. */
  hour: number;
  minute: number;
};

const DEFAULTS: DailyReminderSettings = {
  enabled: false,
  preset: "evening",
  hour: 19,
  minute: 0,
};

let timer = 0;
let bannerListener: ((note: { title: string; body: string } | null) => void) | null = null;
const readyListeners = new Set<() => void>();

export function loadDailyReminder(): DailyReminderSettings {
  return readDailyReminder();
}

/** Copy the old Settings “Daily reminder” toggle into the new card, once. Call after hydration. */
export function migrateDailyReminderFromHabit() {
  try {
    if (localStorage.getItem(MIGRATED_KEY)) return;
    const habit = usePrayerStore.getState().habit;
    const enabled = Boolean(habit?.reminderEnabled);
    const time = habit?.reminderTime || "20:00";
    const [hh, mm] = time.split(":").map(Number);
    const hour = Number.isFinite(hh) ? Math.min(23, Math.max(0, hh)) : 20;
    const minute = Number.isFinite(mm) ? Math.min(59, Math.max(0, mm)) : 0;
    if (!localStorage.getItem(KEY) && (enabled || time !== "20:00")) {
      const preset: ReminderPreset =
        hour === 7 && minute === 0 ? "morning" : hour === 19 && minute === 0 ? "evening" : "custom";
      localStorage.setItem(KEY, JSON.stringify({ enabled, preset, hour, minute }));
    }
    localStorage.setItem(MIGRATED_KEY, "1");
    if (enabled) usePrayerStore.getState().setDoveReminder(false);
  } catch {
    /* private mode */
  }
  readyListeners.forEach((listener) => listener());
}

export function onDailyReminderReady(listener: () => void) {
  readyListeners.add(listener);
  if (localStorage.getItem(MIGRATED_KEY)) listener();
  return () => {
    readyListeners.delete(listener);
  };
}

function readDailyReminder(): DailyReminderSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<DailyReminderSettings>;
    const hour = clamp(parsed.hour, 0, 23, DEFAULTS.hour);
    const minute = clamp(parsed.minute, 0, 59, DEFAULTS.minute);
    const preset = parsed.preset === "morning" || parsed.preset === "custom" ? parsed.preset : "evening";
    return { enabled: Boolean(parsed.enabled), preset, hour, minute };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveDailyReminder(next: DailyReminderSettings) {
  const saved: DailyReminderSettings = {
    enabled: next.enabled,
    preset: next.preset,
    hour: clamp(next.hour, 0, 23, 19),
    minute: clamp(next.minute, 0, 59, 0),
  };
  localStorage.setItem(KEY, JSON.stringify(saved));
  if (!saved.enabled) {
    window.clearTimeout(timer);
    void cancelListNotification();
  }
  armDailyListReminder();
}

export function reminderClock(settings: DailyReminderSettings) {
  if (settings.preset === "morning") return { hour: 7, minute: 0 };
  if (settings.preset === "evening") return { hour: 19, minute: 0 };
  return { hour: settings.hour, minute: settings.minute };
}

export function notificationsAvailable() {
  return typeof Notification !== "undefined";
}

export function notificationsGranted() {
  return notificationsAvailable() && Notification.permission === "granted";
}

export function notificationsBlocked() {
  if (!notificationsAvailable()) return true;
  return Notification.permission === "denied";
}

/** Ask only when the user turns the reminder on. */
export async function requestReminderPermission() {
  if (!notificationsAvailable()) return "unsupported" as const;
  if (Notification.permission === "granted") return "granted" as const;
  if (Notification.permission === "denied") return "denied" as const;
  try {
    const result = await Notification.requestPermission();
    return result === "granted" ? ("granted" as const) : ("denied" as const);
  } catch {
    return "denied" as const;
  }
}

export function onDailyReminderBanner(listener: (note: { title: string; body: string } | null) => void) {
  bannerListener = listener;
  return () => {
    if (bannerListener === listener) bannerListener = null;
  };
}

export function dismissDailyReminderBanner() {
  bannerListener?.(null);
}

export function armDailyListReminder() {
  window.clearTimeout(timer);
  const settings = loadDailyReminder();
  if (!settings.enabled) return;
  if (alreadyPrayedToday() || firedToday()) return;
  const { hour, minute } = reminderClock(settings);
  const now = new Date();
  const due = new Date(now);
  due.setHours(hour, minute, 0, 0);
  if (now.getTime() >= due.getTime()) {
    void deliverDailyReminder();
    return;
  }
  timer = window.setTimeout(() => {
    void deliverDailyReminder();
  }, due.getTime() - now.getTime());
  void scheduleNative(hour, minute);
}

async function deliverDailyReminder() {
  const settings = loadDailyReminder();
  if (!settings.enabled || alreadyPrayedToday() || firedToday()) return;
  const { hour, minute } = reminderClock(settings);
  const due = new Date();
  due.setHours(hour, minute, 0, 0);
  if (Date.now() < due.getTime()) return;
  const copy = reminderCopy();
  markFired();
  if (notificationsGranted()) {
    try {
      new Notification(copy.title, { body: copy.body, icon: "/icons/icon-192.png" });
      return;
    } catch {
      /* fall through to the in-app banner */
    }
  }
  showInApp(copy);
}

function showInApp(copy: { title: string; body: string }) {
  if (bannerListener) {
    bannerListener(copy);
    return;
  }
  toast(copy.title, {
    description: copy.body,
    duration: 8000,
  });
}

function reminderCopy() {
  const state = usePrayerStore.getState();
  const queue = dailyRoomQueue(
    state.prayers,
    state.starredByMe,
    state.dailySaves,
    state.dailyHidden,
    state.reportedPrayerIds,
  ).filter((prayer) => !isHiddenId(prayer.authorId));
  const count = queue.length;
  const first = queue[0]?.text.replace(/\s+/g, " ")?.trim();
  const snippet = first ? (first.length > 80 ? `${first.slice(0, 77)}…` : first) : "";
  const body = snippet
    ? `You have ${count} daily prayers waiting, including ${snippet}.`
    : `You have ${count} daily prayers waiting.`;
  return { title: "Time to pray", body };
}

function alreadyPrayedToday() {
  return usePrayerStore.getState().habit?.lastPrayedDate === dateKey();
}

function firedToday() {
  try {
    return localStorage.getItem(FIRED_KEY) === dateKey();
  } catch {
    return false;
  }
}

function markFired() {
  try {
    localStorage.setItem(FIRED_KEY, dateKey());
  } catch {
    /* private mode */
  }
}

async function scheduleNative(hour: number, minute: number) {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications;
  if (!localNotifs) return;
  try {
    const copy = reminderCopy();
    await localNotifs.cancel({ notifications: [{ id: NOTE_ID }] });
    await localNotifs.schedule({
      notifications: [
        {
          id: NOTE_ID,
          title: copy.title,
          body: copy.body,
          schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
          smallIcon: "ic_launcher",
          iconColor: "#4FA3D9",
          extra: { open: "daily" },
        },
      ],
    });
  } catch {
    /* native notifications unavailable */
  }
}

async function cancelListNotification() {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications;
  if (!localNotifs) return;
  try {
    await localNotifs.cancel({ notifications: [{ id: NOTE_ID }] });
  } catch {
    /* ignore */
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
