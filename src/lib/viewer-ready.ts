import { useSyncExternalStore } from "react";

/**
 * The server and the first client paint do not know who is viewing.
 * Saved data may belong to someone else, so members-only content stays hidden
 * until the client has finished loading that viewer's saved identity.
 * This flag is never true during SSR, so the HTML and the hydration render match.
 */
let ready = false;
const listeners = new Set<() => void>();

export function isViewerReady() {
  return ready;
}

export function markViewerReady() {
  if (typeof window === "undefined" || ready) return;
  ready = true;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useViewerReady() {
  return useSyncExternalStore(subscribe, isViewerReady, () => false);
}
