import { useEffect, useRef, useState } from "react";
import { DoveLive } from "@/components/dove/dove-live";

/** 3D dove, gently breathing, sized to the frame it sits in. */
export function DoveTurn() {
  const ref = useRef<HTMLSpanElement>(null);
  const [maxH, setMaxH] = useState(160);
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const apply = () => {
      const rect = parent.getBoundingClientRect();
      const next = Math.max(88, Math.floor(Math.min(rect.width - 12, rect.height - 12, 220)));
      if (next > 0) setMaxH(next);
    };
    apply();
    const watcher = new ResizeObserver(apply);
    watcher.observe(parent);
    return () => watcher.disconnect();
  }, []);
  return (
    <span ref={ref} className="block" style={{ height: maxH, width: maxH }}>
      <DoveLive className="h-full w-full" />
    </span>
  );
}
