import { cn } from "@/lib/utils";

export const APP_NAME = "Pray with Friends";
export const APP_MOTTO = "One prayer can change everything.";
export const APP_TAGLINE = "Read prayers from the Body. Lift your own when you’re ready.";

export function UpperRoomCross({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 32"
      aria-hidden="true"
      className={cn("shrink-0 text-accent", className)}
      fill="none"
    >
      <path
        d="M12 2.5v27M4.5 11.5h15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrandLockup({
  variant = "full",
  tone = "onNavy",
  className,
}: {
  variant?: "mark" | "compact" | "full";
  tone?: "onNavy" | "onLight";
  className?: string;
}) {
  if (variant === "mark") {
    return <UpperRoomCross className={cn("h-8 w-6", className)} />;
  }

  if (variant === "compact") {
    return (
      <span className={cn("inline-flex max-w-full items-center gap-1.5", className)}>
        <UpperRoomCross className="h-6 w-[1.15rem] shrink-0" />
        <span
          className={cn(
            "app-title font-serif font-semibold tracking-tight",
            tone === "onNavy" ? "text-cream" : "text-fg",
          )}
        >
          Pray with Friends
        </span>
      </span>
    );
  }

  return (
    <span className={cn("flex min-w-0 items-start gap-2", className)}>
      <UpperRoomCross className={variant === "full" ? "mt-1 h-8 w-6" : "mt-0.5 h-7 w-5"} />
      <span className="min-w-0">
        <span
          className={cn(
            "block font-serif font-semibold leading-none tracking-tight",
            tone === "onNavy" ? "text-cream" : "text-fg",
            variant === "full" ? "truncate text-[1.45rem] leading-[1.05]" : "app-title truncate leading-none",
          )}
        >
          Pray with Friends
        </span>
        {variant === "full" ? (
          <span
            className={cn(
              "mt-1.5 block max-w-[11.5rem] text-[9px] font-semibold uppercase leading-snug tracking-[0.14em]",
              tone === "onNavy" ? "text-cream" : "text-primary",
            )}
          >
            One prayer can change everything
          </span>
        ) : null}
      </span>
    </span>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 22 22"
      aria-label="Verified"
      className={cn("size-[18px] shrink-0 text-accent", className)}
    >
      <path
        fill="currentColor"
        d="M11 0l2.04 1.18 2.27-.5.95 2.14 2.14.95-.5 2.27L20 11l-1.18 2.04.5 2.27-2.14.95-.95 2.14-2.27-.5L11 20l-2.04-1.18-2.27.5-.95-2.14-2.14-.95.5-2.27L0 11l1.18-2.04-.5-2.27 2.14-.95.95-2.14 2.27.5L11 0z"
      />
      <path
        d="M6.4 11.2l2.9 2.9 6.3-6.4"
        fill="none"
        stroke="var(--color-surface)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
