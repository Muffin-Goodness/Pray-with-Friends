import { cn } from "@/lib/utils";

/** Pen on a notepad — compose / ask-for-prayer mark for the gold FAB. */
export function ComposeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect
        x="3.4"
        y="2.8"
        width="13.2"
        height="17.4"
        rx="1.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M6.4 7.4h7.2M6.4 11h7.2M6.4 14.6h4.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M14.2 16.2 20.4 9.2c.5-.5 1.3-.5 1.8 0l.3.3c.5.5.5 1.3 0 1.8l-6.2 7-2.6.6z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M13.7 16.8 15.9 14.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
