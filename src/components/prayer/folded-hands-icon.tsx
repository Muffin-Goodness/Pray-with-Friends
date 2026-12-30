import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

const CUFF_RIGHT = "M30 22c-3 0-6.688 7.094-7 10-.421 3.915 2 4 2 4h11V26s-3.438-4-6-4z";
const PALM_RIGHT_A =
  "M20.086 0c1.181 0 2.138.957 2.138 2.138 0 .789.668 10.824.668 10.824L17.948 18V2.138C17.948.957 18.905 0 20.086 0z";
const PALM_RIGHT_B =
  "M18.875 4.323c0-1.099.852-1.989 1.903-1.989 1.051 0 1.903.891 1.903 1.989 0 0 .535 5.942 1.192 9.37.878 1.866 1.369 4.682 1.261 6.248.054.398 5.625 5.006 5.625 5.006-.281 1.813-2.259 6.155-4.759 8.159l-3.521-2.924c-2.885-.404-4.458-3.331-4.458-4.264 0-2.984.854-21.595.854-21.595z";
const CUFF_LEFT = "M6 22c3 0 6.688 7.094 7 10 .421 3.915-2 4-2 4H0V26s3.438-4 6-4z";
const PALM_LEFT_A =
  "M16.061.011c-1.266-.127-2.333.864-2.333 2.103 0 .78-.184 10.319-.184 10.319L17.895 18l.062-15.765c0-1.106-.795-2.114-1.896-2.224z";
const PALM_LEFT_B =
  "M17.125 4.323c0-1.099-.852-1.989-1.903-1.989-1.051 0-1.903.891-1.903 1.989 0 0-.535 5.942-1.192 9.37-.878 1.866-1.369 4.682-1.261 6.248-.054.398-5.625 5.006-5.625 5.006C5.522 26.76 7.5 31.102 10 33.106l3.521-2.924c2.885-.404 4.458-3.331 4.458-4.264 0-2.984-.854-21.595-.854-21.595z";
const SEAM =
  "M17.958 25.823c-.414 0-.75-.336-.75-.75V2.792c0-.414.336-.75.75-.75s.75.336.75.75v22.282c.001.413-.335.749-.75.749z";

function HandsShapes({
  cuff,
  cuffFold,
  palm,
  palmLite,
  seam,
  fillStyle,
  outline = false,
}: {
  cuff?: string;
  cuffFold?: string;
  palm?: string;
  palmLite?: string;
  seam?: string;
  fillStyle?: React.CSSProperties;
  outline?: boolean;
}) {
  const paint = (color?: string) => (outline ? "none" : color);
  return (
    <>
      <path fill={paint(cuff)} style={fillStyle} d={CUFF_RIGHT} />
      <ellipse
        transform="rotate(-60 27.574 28.49)"
        fill={paint(cuffFold)}
        style={fillStyle}
        cx="27.574"
        cy="28.489"
        rx="5.848"
        ry="1.638"
      />
      <path fill={paint(palm)} style={fillStyle} d={PALM_RIGHT_A} />
      <path fill={paint(palmLite)} style={fillStyle} d={PALM_RIGHT_B} />
      <path fill={paint(cuff)} style={fillStyle} d={CUFF_LEFT} />
      <ellipse
        transform="rotate(-30 8.424 28.489)"
        fill={paint(cuffFold)}
        style={fillStyle}
        cx="8.426"
        cy="28.489"
        rx="1.638"
        ry="5.848"
      />
      <path fill={paint(palm)} style={fillStyle} d={PALM_LEFT_A} />
      <path fill={paint(palmLite)} style={fillStyle} d={PALM_LEFT_B} />
      <path fill={paint(seam)} style={fillStyle} d={SEAM} />
    </>
  );
}

/**
 * Flat folded-hands mark (palms together, fingers up, sleeve cuffs).
 * Gray until prayed, then golden hands and blue cuffs.
 */
export function FoldedHandsIcon({
  prayed,
  glowTick = 0,
  className,
}: {
  prayed: boolean;
  glowTick?: number;
  className?: string;
}) {
  const [glow, setGlow] = useState(false);
  const prev = useRef(prayed);

  useEffect(() => {
    if (prayed && !prev.current) {
      prev.current = true;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setGlow(true);
      const id = window.setTimeout(() => setGlow(false), 1000);
      return () => window.clearTimeout(id);
    }
    prev.current = prayed;
  }, [prayed]);

  useEffect(() => {
    if (!glowTick) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setGlow(true);
    const id = window.setTimeout(() => setGlow(false), 1000);
    return () => window.clearTimeout(id);
  }, [glowTick]);

  const cuff = prayed ? "#5DADE2" : "#8A897F";
  const cuffFold = prayed ? "#3E94C8" : "#6E6D65";
  const palm = prayed ? "#F6CC46" : "#A9A79D";
  const palmLite = prayed ? "#F6CC46" : "#C4C2B8";
  const seam = prayed ? "#D9A92A" : "#8E8D84";
  const fill = { transition: "fill 280ms ease" } as const;

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {glow ? (
        <span className="pointer-events-none absolute inset-0" aria-hidden>
          <span className="pray-halo" />
          {RAYS.map((deg) => (
            <span key={deg} className="pray-ray" style={{ ["--ray" as string]: `${deg}deg` }} />
          ))}
        </span>
      ) : null}
      <svg viewBox="0 0 36 36" aria-hidden className="size-full overflow-visible">
        <HandsShapes
          cuff={cuff}
          cuffFold={cuffFold}
          palm={palm}
          palmLite={palmLite}
          seam={seam}
          fillStyle={fill}
        />
      </svg>
    </span>
  );
}

/** Card folded-hands paths, stroke only, so the bottom bar shows through. */
export function FoldedHandsOutline({
  className,
  strokeWidth = 2,
}: {
  className?: string;
  strokeWidth?: number;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      aria-hidden
      className={className}
      fill="none"
      stroke="#fff"
      strokeWidth={strokeWidth * (36 / 24)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <HandsShapes outline />
    </svg>
  );
}
