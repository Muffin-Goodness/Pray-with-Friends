import { useEffect } from "react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { clearChunkReloadGuard, reloadOnceForChunkError } from "@/lib/chunk-reload";

const FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  useEffect(() => {
    reloadOnceForChunkError(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg px-6 text-center text-cream">
      <span className="text-accent" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm break-words text-chrome-muted">{errorMessage(error)}</p>
      <button
        type="button"
        onClick={() => {
          clearChunkReloadGuard();
          window.location.reload();
        }}
        className="mt-2 h-11 rounded-full bg-accent px-5 text-sm font-bold text-accent-fg"
      >
        Reload
      </button>
    </main>
  );
}
