import { EVENING_NUDGE_BODY } from "./dove";

type HapticKind = "pray" | "celebration" | "heavy";

type CapacitorPlugins = {
  Haptics?: {
    notification: (opts: { type: string }) => Promise<void>;
    impact: (opts: { style: string }) => Promise<void>;
  };
  LocalNotifications?: {
    requestPermissions: () => Promise<{ display?: string }>;
    cancel: (opts: { notifications: { id: number }[] }) => Promise<void>;
    schedule: (opts: {
      notifications: {
        id: number;
        title: string;
        body: string;
        schedule:
          | { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle: boolean }
          | { at: Date; repeats: boolean; every: "day"; allowWhileIdle: boolean };
        smallIcon: string;
        iconColor: string;
        largeIcon?: string;
        extra?: { open?: string };
      }[];
    }) => Promise<void>;
    addListener?: (
      event: string,
      cb: (payload: { notification?: { id?: number; extra?: { open?: string } } }) => void,
    ) => unknown;
  };
  PushNotifications?: {
    checkPermissions: () => Promise<{ receive?: string }>;
    requestPermissions: () => Promise<{ receive?: string }>;
    addListener: (event: string, cb: (payload: { value?: string; notification?: { data?: { url?: string } } }) => void) => unknown;
    register: () => Promise<void>;
  };
  App?: {
    addListener: (event: string, cb: (payload: { canGoBack?: boolean }) => void) => unknown;
    exitApp: () => void;
  };
  StatusBar?: {
    setBackgroundColor: (opts: { color: string }) => Promise<void>;
    setStyle: (opts: { style: string }) => Promise<void>;
  };
};

const DAILY_REMINDER_ID = 1001;
const EVENING_NUDGE_ID = 1002;

function ignorePlugin(result: unknown) {
  try {
    Promise.resolve(result).catch(() => {});
  } catch {
    /* native bridge returned a listener handle, not a Promise */
  }
}

function plugins(): CapacitorPlugins | undefined {
  return (window as Window & { Capacitor?: { getPlatform?: () => string; Plugins?: CapacitorPlugins } }).Capacitor
    ?.Plugins;
}

function capacitorPlatform() {
  return (
    (window as Window & { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.() || "unknown"
  );
}

/** No-op in a regular browser. Medium tap, or a success pulse for a ribbon unlock. */
export async function triggerPrayerHaptic(kind: HapticKind = "pray") {
  const haptics = window.Capacitor?.Plugins?.Haptics ?? plugins()?.Haptics;
  if (!haptics) return;
  try {
    if (kind === "celebration") {
      await haptics.notification({ type: "SUCCESS" });
      setTimeout(() => {
        try {
          ignorePlugin(haptics.impact({ style: "LIGHT" }));
        } catch {
          /* unsupported device */
        }
      }, 180);
    } else if (kind === "heavy") {
      await haptics.impact({ style: "HEAVY" });
    } else {
      await haptics.impact({ style: "MEDIUM" });
    }
  } catch {
    /* unsupported device */
  }
}

export async function scheduleDailyPrayerReminder(hour = 20, minute = 0) {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications ?? plugins()?.LocalNotifications;
  if (!localNotifs) return;
  try {
    const perm = await localNotifs.requestPermissions();
    if (perm.display !== "granted") return;
    await localNotifs.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
    await localNotifs.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: "Keep your Pray with Friends streak alive",
          body: "Take a moment today to lift up a brother or sister in prayer.",
          schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
          smallIcon: "ic_launcher",
          iconColor: "#4FA3D9",
        },
      ],
    });
  } catch {
    /* ignore */
  }
}

function nextEveningAt(hour: number, minute: number, skipToday: boolean) {
  const at = new Date();
  at.setHours(hour, minute, 0, 0);
  if (skipToday || at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
  return at;
}

/** Daily local notification. Skips the rest of today after the user has prayed. */
export async function scheduleEveningDoveNudge(hour = 20, minute = 0, skipToday = false) {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications ?? plugins()?.LocalNotifications;
  if (!localNotifs) return;
  try {
    const perm = await localNotifs.requestPermissions();
    if (perm.display !== "granted") return;
    await localNotifs.cancel({ notifications: [{ id: EVENING_NUDGE_ID }] });
    await localNotifs.schedule({
      notifications: [
        {
          id: EVENING_NUDGE_ID,
          title: "Pray with Friends",
          body: EVENING_NUDGE_BODY,
          schedule: {
            at: nextEveningAt(hour, minute, skipToday),
            repeats: true,
            every: "day",
            allowWhileIdle: true,
          },
          smallIcon: "ic_launcher",
          largeIcon: "dove_mascot",
          iconColor: "#4FA3D9",
          extra: { open: "prayer-room" },
        },
      ],
    });
  } catch {
    /* ignore */
  }
}

export async function cancelEveningDoveNudge() {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications ?? plugins()?.LocalNotifications;
  if (!localNotifs) return;
  try {
    await localNotifs.cancel({ notifications: [{ id: EVENING_NUDGE_ID }] });
  } catch {
    /* ignore */
  }
}

export function listenForEveningNudgeOpen(open: () => void) {
  const plugin = window.Capacitor?.Plugins?.LocalNotifications ?? plugins()?.LocalNotifications;
  if (!plugin?.addListener) return;
  try {
    const result = plugin.addListener("localNotificationActionPerformed", (event) => {
      const n = event?.notification;
      if (n?.id === DAILY_REMINDER_ID || n?.id === EVENING_NUDGE_ID || n?.extra?.open === "prayer-room") {
        open();
      }
    });
    Promise.resolve(result).catch(() => {});
  } catch {
    /* addListener returns a handle on the native bridge, not a Promise */
  }
}

export async function cancelDailyPrayerReminder() {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications ?? plugins()?.LocalNotifications;
  if (!localNotifs) return;
  try {
    await localNotifs.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
  } catch {
    /* ignore */
  }
}

export async function initPrayerPushNotifications(
  saveDeviceTokenToBackend?: (token: string, platform: string) => void,
) {
  const push = window.Capacitor?.Plugins?.PushNotifications ?? plugins()?.PushNotifications;
  if (!push) return;
  try {
    let perm = await push.checkPermissions();
    if (perm.receive === "prompt") perm = await push.requestPermissions();
    if (perm.receive !== "granted") return;
    await push.addListener("registration", (token) => {
      if (token.value && typeof saveDeviceTokenToBackend === "function") {
        saveDeviceTokenToBackend(token.value, capacitorPlatform());
      }
    });
    await push.addListener("pushNotificationActionPerformed", (action) => {
      const url = action?.notification?.data?.url;
      if (url) window.location.assign(url);
    });
    await push.register();
  } catch {
    /* ignore */
  }
}

export function initNativeShellBehavior() {
  try {
    const cap = (window as Window & { Capacitor?: { Plugins?: CapacitorPlugins } }).Capacitor;
    if (!cap) return;
    try {
      ignorePlugin(
        cap.Plugins?.App?.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack || window.history.length > 1) window.history.back();
          else cap.Plugins?.App?.exitApp();
        }),
      );
    } catch {
      /* ignore */
    }
    try {
      ignorePlugin(cap.Plugins?.StatusBar?.setBackgroundColor({ color: "#4FA3D9" }));
    } catch {
      /* ignore */
    }
    try {
      ignorePlugin(cap.Plugins?.StatusBar?.setStyle({ style: "LIGHT" }));
    } catch {
      /* ignore */
    }
  } catch {
    /* a native plugin must not take down the app */
  }
}

export function registerOfflineWorker() {
  if (!("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
}

declare global {
  interface Window {
    Capacitor?: {
      getPlatform?: () => string;
      Plugins?: CapacitorPlugins;
    };
  }
}
