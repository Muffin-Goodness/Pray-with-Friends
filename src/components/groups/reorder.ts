import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { moveIndex } from "@/lib/group-order";

/** Press-and-hold on touch, immediate drag with a mouse. */
export function useReorderDrag(
  group: string,
  axis: "x" | "y",
  ids: string[],
  setIds: (next: string[]) => void,
) {
  const idsRef = useRef(ids);
  idsRef.current = ids;

  function bind(index: number) {
    return {
      onPointerDown(e: ReactPointerEvent<HTMLElement>) {
        if (e.button !== 0) return;
        e.stopPropagation();
        const pointerId = e.pointerId;
        const handle = e.currentTarget;
        handle.setPointerCapture(pointerId);
        const touch = e.pointerType === "touch";
        const origin = axis === "x" ? e.clientX : e.clientY;
        let from = index;
        let armed = !touch;
        let ended = false;
        const arm = window.setTimeout(() => {
          armed = true;
        }, touch ? 200 : 0);

        function point(ev: PointerEvent) {
          return axis === "x" ? ev.clientX : ev.clientY;
        }

        function cleanup() {
          if (ended) return;
          ended = true;
          window.clearTimeout(arm);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
        }

        function onMove(ev: PointerEvent) {
          if (ev.pointerId !== pointerId) return;
          if (!armed) {
            if (Math.abs(point(ev) - origin) > 12) cleanup();
            return;
          }
          ev.preventDefault();
          const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-reorder-group="${group}"]`));
          let closest = from;
          let best = Infinity;
          for (const node of nodes) {
            const i = Number(node.dataset.reorderIndex);
            if (!Number.isFinite(i)) continue;
            const rect = node.getBoundingClientRect();
            const mid = axis === "x" ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
            const dist = Math.abs(point(ev) - mid);
            if (dist < best) {
              best = dist;
              closest = i;
            }
          }
          if (closest === from) return;
          const next = moveIndex(idsRef.current, from, closest);
          idsRef.current = next;
          from = closest;
          setIds(next);
        }

        function onUp(ev: PointerEvent) {
          if (ev.pointerId !== pointerId) return;
          cleanup();
        }

        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      },
    };
  }

  return bind;
}
