import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePrayerStore } from "@/lib/store";
import { canBoostPrayer, viewerSeesBoost } from "@/lib/social";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

const RAYS = 14;

function BoostRays() {
  return (
    <svg viewBox="-50 -50 100 100" className="size-full overflow-visible" aria-hidden>
      {Array.from({ length: RAYS }, (_, i) => {
        const accent = i % 2 === 1;
        return (
          <line
            key={i}
            x1="0"
            y1="-14"
            x2="0"
            y2={accent ? "-42" : "-48"}
            stroke={accent ? "#D9A92A" : "#F6CC46"}
            strokeWidth={accent ? 2.4 : 3.4}
            strokeLinecap="round"
            transform={`rotate(${(360 / RAYS) * i})`}
          />
        );
      })}
    </svg>
  );
}

function interiorRay(i: number) {
  const count = 20;
  const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
  const tip = 46;
  const base = 26;
  const spread = 0.1;
  const point = (radius: number, turn: number) =>
    `${(50 + Math.cos(turn) * radius).toFixed(2)},${(50 + Math.sin(turn) * radius).toFixed(2)}`;
  return `${point(tip, angle)} ${point(base, angle - spread)} ${point(base, angle + spread)}`;
}

function BoostedDove({ className = "size-7" }: { className?: string }) {
  return (
    <span
      data-boost-icon
      className={cn(
        "relative box-border inline-flex shrink-0 overflow-hidden rounded-full border border-[#D9A92A] bg-[#F6CC46]",
        className,
      )}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        {Array.from({ length: 20 }, (_, i) => (
          <polygon key={i} points={interiorRay(i)} fill="#FBE7A1" fillOpacity="0.85" />
        ))}
      </svg>
      <img
        src="/boost-dove-cutout.png"
        alt=""
        draggable={false}
        className="relative z-[1] size-full object-contain"
      />
    </span>
  );
}

function BoostDove({ boosted }: { boosted: boolean }) {
  if (boosted) return <BoostedDove />;
  return (
    <img
      data-boost-icon
      src="/boost-dove-idle-plain.jpg"
      alt=""
      width={28}
      height={28}
      draggable={false}
      className="size-7 rounded-full object-cover"
    />
  );
}

export function BoostButton({ prayerId, asPublic = false }: { prayerId: string; asPublic?: boolean }) {
  const prayer = usePrayerStore((s) => s.prayers.find((p) => p.id === prayerId));
  const me = usePrayerStore((s) => s.currentUserId);
  const joined = usePrayerStore((s) => s.joinedCommunities);
  const boosts = usePrayerStore((s) => s.boosts);
  const toggleBoost = usePrayerStore((s) => s.toggleBoost);
  const [pop, setPop] = useState(0);
  const [tick, setTick] = useState(0);
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([]);
  const canBoost = canBoostPrayer(prayer);
  const boosted = Boolean(prayer && boosts?.some((b) => b.prayerId === prayerId && b.userId === me));
  const showCount = prayer ? viewerSeesBoost(prayer, me, joined, asPublic) : false;
  const count = showCount && prayer ? (prayer.boostCount ?? 0) : 0;
  const prevCount = useRef(count);
  useEffect(() => {
    if (count > prevCount.current) setTick((n) => n + 1);
    prevCount.current = count;
  }, [count]);
  if (!canBoost || !prayer) return null;
  return (
    <button
      type="button"
      aria-pressed={boosted}
      aria-label={boosted ? "Undo boost" : "Boost"}
      title={boosted ? "Undo boost" : "Boost"}
      onClick={(e) => {
        e.stopPropagation();
        const turningOn = !boosted;
        toggleBoost(prayerId);
        if (!turningOn) return;
        setPop((n) => n + 1);
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const icon = e.currentTarget.querySelector("[data-boost-icon]");
        const rect = (icon ?? e.currentTarget).getBoundingClientRect();
        const burst = { id: Date.now(), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        setSparks((prev) => [...prev, burst]);
        window.setTimeout(() => {
          setSparks((prev) => prev.filter((item) => item.id !== burst.id));
        }, 700);
      }}
      className="flex h-10 shrink-0 items-center rounded-full text-muted md:h-9"
    >
      <span className="flex size-7 shrink-0 items-center justify-center md:size-9">
        <span
          key={pop}
          className={cn(
            "flex size-7 origin-center scale-[1.2] items-center justify-center",
            pop > 0 && "boost-icon-pop",
          )}
        >
          <BoostDove boosted={boosted} />
        </span>
      </span>
      {count > 0 ? (
        <span
          key={tick}
          className={cn(
            "action-count pr-0.5 text-left text-[13px] tabular-nums leading-none",
            tick > 0 && "boost-count-tick",
          )}
          style={{ "--glyph": "1.75rem" } as React.CSSProperties}
        >
          {formatCount(count)}
        </span>
      ) : null}
      {sparks.length > 0 && typeof document !== "undefined"
        ? createPortal(
            <span className="pray-burst-host" aria-hidden>
              {sparks.map((spark) => (
                <span
                  key={spark.id}
                  className="boost-ray-burst"
                  style={{ left: spark.x, top: spark.y }}
                >
                  <BoostRays />
                </span>
              ))}
            </span>,
            document.body,
          )
        : null}
    </button>
  );
}

export function BoostMenuMark({ on }: { on: boolean }) {
  if (on) return <BoostedDove className="size-5" />;
  return (
    <img
      src="/boost-dove-idle-plain.jpg"
      alt=""
      width={20}
      height={20}
      draggable={false}
      className="size-5 shrink-0 rounded-full object-cover"
    />
  );
}
