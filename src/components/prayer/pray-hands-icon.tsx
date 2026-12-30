import { cn } from "@/lib/utils";

/** Flat geometric folded hands — angular palms + cuffs, same silhouette when active. */
const PALM_L = "M12 3.2 6.6 11.2 8.2 17 12 14.6Z";
const PALM_R = "M12 3.2 17.4 11.2 15.8 17 12 14.6Z";
const CUFF_L = "M7.5 16.1 5.2 21.3H11.3L11.6 16.7Z";
const CUFF_R = "M16.5 16.1 18.8 21.3H12.7L12.4 16.7Z";

export function PrayHandsIcon({
  className,
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      overflow="visible"
      className={cn("shrink-0", className)}
    >
      <g
        fill={filled ? "currentColor" : "#ffffff"}
        stroke={filled ? "#D9A92A" : "currentColor"}
        strokeWidth={1.8}
        strokeLinejoin="miter"
        strokeLinecap="square"
        strokeMiterlimit={2.2}
      >
        <path d={PALM_L} />
        <path d={PALM_R} />
        <path d={CUFF_L} />
        <path d={CUFF_R} />
      </g>
    </svg>
  );
}
