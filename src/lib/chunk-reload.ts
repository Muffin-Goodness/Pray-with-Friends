const RELOAD_KEY = "prayerx-chunk-reload";

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === "string"
        ? error
        : "";
  return /importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module|dynamically imported module|chunkloaderror|loading chunk|loading css chunk/i.test(
    message,
  );
}

/** Reload once per session after a stale chunk. Returns true if a reload was started. */
export function reloadOnceForChunkError(error: unknown): boolean {
  if (typeof window === "undefined" || !isChunkLoadError(error)) return false;
  try {
    if (sessionStorage.getItem(RELOAD_KEY) === "1") return false;
    sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function clearChunkReloadGuard() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    /* ignore */
  }
}

export function installChunkReloadGuard() {
  if (typeof window === "undefined") return;
  const onError = (event: ErrorEvent) => {
    if (reloadOnceForChunkError(event.error) || reloadOnceForChunkError(event.message)) {
      event.preventDefault();
    }
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    if (reloadOnceForChunkError(event.reason)) event.preventDefault();
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
}
