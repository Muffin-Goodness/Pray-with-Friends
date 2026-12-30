import { Link } from "@tanstack/react-router";

export function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <p className="text-lg font-semibold text-fg">This page doesn’t exist</p>
      <p className="max-w-sm text-sm leading-relaxed text-muted">
        This corner of Pray with Friends is empty. Search for a prayer, or go home and lift one of your own.
      </p>
      <Link
        to="/"
        className="mt-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover"
      >
        Home
      </Link>
    </div>
  );
}

/** Blank stand-in until the viewer is known. No group name, prayer, or person. */
export function PrivateHold() {
  return <div className="min-h-[50vh]" aria-busy="true" />;
}
