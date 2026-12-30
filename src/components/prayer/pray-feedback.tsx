import { useEffect, useState } from "react";
import { UpperRoomCross } from "@/components/brand";
import { PrayingHands } from "@/components/prayer/praying-hands";
import { playPrayChime } from "@/lib/pray-chime";

type Burst = { id: number; x: number; y: number };

type BurstFn = (burst: Burst) => void;

const listeners = new Set<BurstFn>();
let nextId = 1;

function spawnAt(x: number, y: number) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const burst: Burst = { id: nextId++, x, y };
  listeners.forEach((fn) => fn(burst));
}

function spawn(anchor: EventTarget | null) {
  if (typeof window === "undefined") return;
  const el = anchor instanceof HTMLElement ? anchor : null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  spawnAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
}

export function firePrayFeedback(anchor: EventTarget | null, point?: { x: number; y: number }) {
  playPrayChime();
  if (point) spawnAt(point.x, point.y);
  else spawn(anchor);
}

export function PrayBurstHost() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [live, setLive] = useState("");

  useEffect(() => {
    const onBurst: BurstFn = (burst) => {
      setBursts((prev) => [...prev, burst]);
      setLive("Prayed");
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== burst.id));
      }, 800);
      window.setTimeout(() => setLive(""), 1200);
    };
    listeners.add(onBurst);
    return () => {
      listeners.delete(onBurst);
    };
  }, []);

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
      <div className="pray-burst-host" aria-hidden>
        {bursts.map((burst) => (
          <PrayBurst key={burst.id} x={burst.x} y={burst.y} />
        ))}
      </div>
    </>
  );
}

function PrayBurst({ x, y }: { x: number; y: number }) {
  return (
    <span>
      <span className="pray-burst-sign" data-k="hands" style={{ left: x, top: y }}>
        <PrayingHands className="size-7" />
      </span>
      <span className="pray-burst-sign" data-k="cross" style={{ left: x, top: y }}>
        <UpperRoomCross className="h-7 w-5 text-accent" />
      </span>
      <span className="pray-burst-sign" data-k="spark" style={{ left: x, top: y }}>
        <Spark />
      </span>
    </span>
  );
}

function Spark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 text-accent" aria-hidden>
      <path
        fill="currentColor"
        d="M12 1.5l1.6 7.2L21 12l-7.4 3.3L12 22.5l-1.6-7.2L3 12l7.4-3.3z"
      />
    </svg>
  );
}
