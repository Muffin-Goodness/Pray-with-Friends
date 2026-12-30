import { useEffect } from "react";
import { allowPersistWrites } from "./persist-gate";
import { usePrayerStore } from "./store";
import { markViewerReady } from "./viewer-ready";

let hydrateStarted = false;

/** Start loading the saved viewer once, after the page has hydrated. */
export function ensureViewerHydrated() {
  if (typeof window === "undefined" || hydrateStarted) return;
  hydrateStarted = true;
  void usePrayerStore.persist.rehydrate();
}

/**
 * Call from the page that is on screen. The effect runs only after that page's
 * first paint, and private content stays hidden until saved data has loaded.
 */
export function useMarkViewerReady() {
  useEffect(() => {
    let cancel = false;
    const reveal = () => {
      if (cancel) return;
      allowPersistWrites();
      markViewerReady();
    };
    const unsub = usePrayerStore.persist.onFinishHydration(reveal);
    ensureViewerHydrated();
    if (usePrayerStore.persist.hasHydrated()) reveal();
    return () => {
      cancel = true;
      unsub();
    };
  }, []);
}
