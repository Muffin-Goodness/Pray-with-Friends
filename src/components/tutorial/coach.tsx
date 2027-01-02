import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { markTutorialDone, setTutorialOpenFlag, tutorialDone } from "@/lib/tutorial";
import { usePrayerStore } from "@/lib/store";
import { DoveMark } from "@/components/dove/dove-mark";

type RouteTo = "/" | "/daily" | "/communities";

type Step = {
  body: string;
  /** Page this step should show behind the coach mark. */
  route?: RouteTo;
  selector?: string;
  selectors?: string[];
  /** Open the compose sheet behind this step. Closed again when the step changes. */
  compose?: boolean;
  /** Non-functional sample of the after-prayer toast. */
  sample?: "daily-offer";
  end?: boolean;
};

const STEPS: Step[] = [
  {
    body: "Welcome to Pray with Friends, a place to pray with your family, friends, groups and church.",
  },
  {
    route: "/",
    selector: '[data-tutorial="pray-cluster"]:has([data-tutorial="you-count"])',
    body: "Tap to pray for someone. It tells them they're not alone, and adds to how many times you've prayed for them. On the Daily list, double-tap a prayer to pray. This shows how many times you've prayed for this request.",
  },
  {
    route: "/",
    selectors: ['[data-tutorial="first-prayer"] [data-tutorial="actions"]', '[data-tutorial="pray-offer"]'],
    sample: "daily-offer",
    body: "After you pray, you'll be asked if you want to add it to your daily prayers. You can also use the ⋯ menu on any prayer.",
  },
  {
    route: "/daily",
    selector: 'a[aria-label="Daily"], a[aria-label^="Daily,"]',
    body: "Your Daily list is where you go each day to pray through the prayers you've saved.",
  },
  {
    route: "/",
    selector: '[data-tutorial="first-prayer"] button[aria-label="Boost"], [data-tutorial="first-prayer"] button[aria-label="Undo boost"]',
    body: "Boost a prayer to share it on your profile. Your friends and followers will see the prayer, plus a note that you boosted it, so more people can pray.",
  },
  {
    route: "/",
    selector: '[data-tutorial="first-prayer"] button[aria-label="Comments"]',
    body: "Leave an encouraging comment.",
  },
  {
    selector: 'button[aria-label*="prayer streak"]',
    body: "Gold with a check mark means you've prayed.",
  },
  {
    route: "/",
    selector: '[data-tutorial="write"]',
    body: "Tap here to write a prayer request.",
  },
  {
    route: "/",
    compose: true,
    selectors: ['[data-tutorial="compose-tools"]'],
    body: "Choose a group, mark it Urgent for 24 hours, or add Public (first name only).",
  },
  {
    route: "/communities",
    selector: '[data-tutorial="groups"]',
    body: "You can post and pray with your Family, Friends and Church groups. Find them here.",
  },
  {
    route: "/",
    end: true,
    body: "You're all set. Let's pray together.",
  },
];

function findTarget(selector: string) {
  const nodes = document.querySelectorAll<HTMLElement>(selector);
  let fallback: HTMLElement | null = null;
  for (const el of nodes) {
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (!fallback) fallback = el;
    const view = window.visualViewport;
    const viewH = view?.height ?? window.innerHeight;
    const viewW = view?.width ?? window.innerWidth;
    const visibleTop = Math.max(box.top, 72);
    const visibleBottom = Math.min(box.bottom, viewH);
    const visible = visibleBottom - visibleTop;
    const onScreen =
      box.right > 0 && box.left < viewW && visible >= 20 && visible >= Math.min(box.height, 28) * 0.7;
    if (onScreen) return el;
  }
  return fallback;
}

function stepSelectors(step: Step) {
  if (step.selectors?.length) return step.selectors;
  if (step.selector) return [step.selector];
  return [];
}

type Box = { top: number; left: number; width: number; height: number; bottom: number; right: number };
type Frame = { top: number; left: number; width: number; height: number };
type CardPos = { top: number; left: number; width: number };

const MARGIN = 12;

function visibleFrame(): Frame {
  const view = window.visualViewport;
  return {
    top: view?.offsetTop ?? 0,
    left: view?.offsetLeft ?? 0,
    width: view?.width ?? window.innerWidth,
    height: view?.height ?? window.innerHeight,
  };
}

function toBox(el: HTMLElement, vh: number): Box {
  const box = el.getBoundingClientRect();
  const top = Math.max(0, box.top);
  let height = Math.min(vh, box.bottom) - top;
  const cap = Math.max(88, vh * 0.46);
  if (box.height > cap) height = Math.min(height, cap);
  height = Math.max(24, height);
  return {
    top,
    left: box.left,
    width: box.width,
    height,
    bottom: top + height,
    right: box.left + box.width,
  };
}

function placeCard(rects: Box[], cardW: number, cardH: number, vw: number, vh: number): CardPos {
  const width = Math.min(cardW, Math.max(160, vw - MARGIN * 2));
  const centered = (): CardPos => ({
    top: cardH + MARGIN * 2 >= vh ? MARGIN : Math.max(MARGIN, (vh - cardH) / 2),
    left: Math.max(MARGIN, (vw - width) / 2),
    width,
  });
  if (rects.length === 0) return centered();

  const gap = 12;
  const sorted = [...rects].sort((a, b) => a.top - b.top);
  const overlaps = (top: number) => rects.some((r) => top < r.bottom + 4 && top + cardH > r.top - 4);
  const candidates: { top: number; room: number }[] = [];
  const first = sorted?.[0];
  const aboveTop = first.top - gap - cardH;
  if (aboveTop >= MARGIN) candidates.push({ top: aboveTop, room: first.top - MARGIN });
  const last = sorted[sorted.length - 1]!;
  const belowTop = last.bottom + gap;
  if (belowTop + cardH <= vh - MARGIN) candidates.push({ top: belowTop, room: vh - MARGIN - last.bottom });
  for (let i = 0; i < sorted.length - 1; i++) {
    const top = sorted[i]!.bottom + gap;
    const room = sorted[i + 1]!.top - gap - top;
    if (room >= cardH && top >= MARGIN && top + cardH <= vh - MARGIN) candidates.push({ top, room });
  }
  const fit = candidates.filter((c) => !overlaps(c.top));
  if (!fit.length) return centered();
  fit.sort((a, b) => b.room - a.room);
  const top = fit?.[0]?.top ?? 0;
  let left = first.left + first.width / 2 - width / 2;
  left = Math.min(Math.max(left, MARGIN), vw - width - MARGIN);
  if (top < MARGIN || top + cardH > vh - MARGIN) return centered();
  return { top, left, width };
}

function sameHoles(a: Box[], b: Box[]) {
  if (a.length !== b.length) return false;
  return a.every((box, i) => {
    const other = b[i]!;
    return (
      Math.abs(box.top - other.top) < 0.5 &&
      Math.abs(box.left - other.left) < 0.5 &&
      Math.abs(box.width - other.width) < 0.5 &&
      Math.abs(box.height - other.height) < 0.5
    );
  });
}

function samePos(a: CardPos, b: CardPos) {
  return Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5;
}

function sameFrame(a: Frame, b: Frame) {
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function isFixedTarget(el: HTMLElement) {
  return (
    getComputedStyle(el).position === "fixed" ||
    Boolean(el.closest(".mobile-bottom-nav, .mobile-fab-row, header, [aria-label='Compose prayer']"))
  );
}

export function TutorialHost() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [holes, setHoles] = useState<Box[]>([]);
  const [frame, setFrame] = useState<Frame>({ top: 0, left: 0, width: 390, height: 700 });
  const [pos, setPos] = useState<CardPos>({ top: 72, left: 16, width: 320 });
  const cardRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement[]>([]);
  const originRef = useRef<string | null>(null);
  const pathRef = useRef("/");
  const navigate = useNavigate();
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  pathRef.current = path;
  const current = STEPS[step]!;
  const selectors = stepSelectors(current);

  const finish = useCallback(() => {
    markTutorialDone();
    usePrayerStore.getState().closeCompose();
    const back = originRef.current;
    originRef.current = null;
    setOpen(false);
    setHoles([]);
    targetRef.current = [];
    const here = window.location.pathname;
    if (here.startsWith("/communities")) {
      router.history.push("/");
      return;
    }
    if (back && back !== here) router.history.push(back);
  }, [router]);

  useEffect(() => {
    setTutorialOpenFlag(open);
    return () => setTutorialOpenFlag(false);
  }, [open]);

  useEffect(() => {
    if (!tutorialDone()) {
      originRef.current = pathRef.current;
      setOpen(true);
    }
    const onReplay = () => {
      originRef.current = pathRef.current;
      setStep(0);
      setOpen(true);
    };
    window.addEventListener("prayerx-tutorial-replay", onReplay);
    return () => window.removeEventListener("prayerx-tutorial-replay", onReplay);
  }, []);

  useEffect(() => {
    if (!open) return;
    const store = usePrayerStore.getState();
    if (store.prayerRoomOpen) store.closePrayerRoom();
    let focusTimer = 0;
    if (current.compose) {
      if (!store.composeOpen) store.openCompose();
      const focus = () =>
        document.querySelector<HTMLTextAreaElement>('[aria-label="Compose prayer"] textarea')?.focus();
      focus();
      focusTimer = window.setTimeout(() => {
        focus();
        window.dispatchEvent(new Event("resize"));
      }, 140);
    } else if (store.composeOpen) {
      store.closeCompose();
    }
    if (current.route && path !== current.route) void navigate({ to: current.route });
    return () => window.clearTimeout(focusTimer);
  }, [open, step, current.compose, current.route, path, navigate]);

  useEffect(() => {
    if (!open) return;
    if (current.route && path !== current.route) return;
    let cancelled = false;
    let timer = 0;
    let tries = 0;
    let raf = 0;
    let scrolled = false;
    targetRef.current = [];
    setHoles([]);

    const measure = () => {
      if (cancelled) return;
      const nextFrame = visibleFrame();
      setFrame((prev) => (sameFrame(prev, nextFrame) ? prev : nextFrame));
      const found = selectors
        .map((sel) => findTarget(sel))
        .filter((el): el is HTMLElement => Boolean(el))
        .filter((el, index, all) => all.indexOf(el) === index);
      if (!scrolled && found.length) {
        scrolled = true;
        for (const el of found) {
          if (isFixedTarget(el) || el.closest('[data-tutorial="pray-offer"]')) continue;
          const box = el.getBoundingClientRect();
          if (box.top < 72 || box.bottom > nextFrame.height - 8) {
            el.scrollIntoView({ block: "center", inline: "nearest" });
          }
        }
      }
      targetRef.current = found;
      const nextHoles = found.map((el) => toBox(el, nextFrame.height));
      setHoles((prev) => (sameHoles(prev, nextHoles) ? prev : nextHoles));
      const card = cardRef.current;
      const cardW = Math.min(340, nextFrame.width - MARGIN * 2);
      const cardH = card?.offsetHeight ?? 180;
      const nextPos = placeCard(nextHoles, cardW, cardH, nextFrame.width, nextFrame.height);
      setPos((prev) => (samePos(prev, nextPos) ? prev : nextPos));
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };

    const look = () => {
      if (cancelled) return;
      if (selectors.length === 0) {
        schedule();
        return;
      }
      const ready = selectors.every((sel) => findTarget(sel));
      if (!ready && tries < 20) {
        tries += 1;
        timer = window.setTimeout(look, 100);
        return;
      }
      schedule();
    };

    const onViewport = () => {
      scrolled = false;
      schedule();
    };

    const observer = new ResizeObserver(schedule);
    if (cardRef.current) observer.observe(cardRef.current);
    look();

    const view = window.visualViewport;
    window.addEventListener("resize", onViewport);
    window.addEventListener("orientationchange", onViewport);
    window.addEventListener("scroll", schedule, true);
    view?.addEventListener("resize", onViewport);
    view?.addEventListener("scroll", schedule);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", onViewport);
      window.removeEventListener("orientationchange", onViewport);
      window.removeEventListener("scroll", schedule, true);
      view?.removeEventListener("resize", onViewport);
      view?.removeEventListener("scroll", schedule);
    };
  }, [open, step, path, current.route, current.selector, current.sample]);

  if (!open) return null;

  const pad = 6;
  const total = STEPS.length;

  return (
    <div
      className="fixed z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label="Pray with Friends tutorial"
      style={{ top: frame.top, left: frame.left, width: frame.width, height: frame.height }}
    >
      {holes.length ? (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <mask id="prayerx-tutorial-mask">
              <rect width="100%" height="100%" fill="white" />
              {holes.map((hole, index) => (
                <rect
                  key={index}
                  x={Math.max(4, hole.left - pad)}
                  y={Math.max(4, hole.top - pad)}
                  width={hole.width + pad * 2}
                  height={hole.height + pad * 2}
                  rx="16"
                  fill="black"
                />
              ))}
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="rgba(28, 25, 21, 0.58)" mask="url(#prayerx-tutorial-mask)" />
        </svg>
      ) : (
        <div className="absolute inset-0 bg-[rgba(28,25,21,0.58)]" />
      )}
      <div className="absolute inset-0" />
      {current.sample === "daily-offer" ? (
        <div
          data-tutorial="pray-offer"
          className="pointer-events-none absolute left-1/2 z-[3] w-[min(356px,calc(100%-24px))] -translate-x-1/2 rounded-2xl border border-[#F6CC46] bg-[#FAFAF8] px-3.5 py-3 text-[#1C1915] shadow-[0_8px_24px_rgba(28,25,21,0.12)] max-md:bottom-[calc(var(--mobile-nav-height)+12px)] md:bottom-4"
        >
          <div className="flex w-full flex-col gap-1.5 font-sans">
            <p className="text-sm font-semibold">Prayed • 3rd time for this prayer</p>
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-sm">Add this to your daily prayers?</p>
              <span className="shrink-0 rounded-full bg-[#F6CC46] px-3 py-1 text-sm font-bold text-[#3a2a08]">Add</span>
            </div>
          </div>
        </div>
      ) : null}
      <div
        ref={cardRef}
        className="absolute z-[2] overflow-y-auto rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4 text-[#1C1915] shadow-[0_12px_40px_rgba(28,25,21,0.18)]"
        style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: Math.max(120, frame.height - MARGIN * 2) }}
      >
        <div className="flex items-start gap-3">
          <DoveMark mood={step === 0 ? "friendly" : "caring"} size={56} />
          <p className="min-w-0 text-[15px] leading-snug">{current.body}</p>
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden>
          {STEPS.map((item, index) => (
            <span
              key={item.body}
              className={index === step ? "size-1.5 rounded-full bg-[#F6CC46] ring-1 ring-[#D9A92A]" : "size-1.5 rounded-full bg-[#E7E2D8]"}
            />
          ))}
        </div>
        <p className="mt-1.5 text-center text-xs font-semibold text-[#6b6256]">
          {step + 1} of {total}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={finish} className="text-sm font-semibold text-[#6b6256] underline-offset-2 hover:underline">
            Skip
          </button>
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((n) => Math.max(0, n - 1))}
                className="h-9 rounded-full border border-[#D9A92A] bg-white px-3 text-sm font-bold text-[#3a2a08]"
              >
                Back
              </button>
            ) : null}
            {current.end ? (
              <button
                type="button"
                onClick={finish}
                className="h-9 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]"
              >
                Start praying
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep((n) => Math.min(total - 1, n + 1))}
                className="h-9 rounded-full border border-[#D9A92A] bg-[#F6CC46] px-4 text-sm font-bold text-[#3a2a08]"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
      {holes.map((hole, index) => (
        <div
          key={index}
          aria-hidden
          className="pointer-events-none absolute z-[4] rounded-2xl ring-2 ring-[#F6CC46]"
          style={{
            top: Math.max(4, hole.top - pad),
            left: Math.max(4, hole.left - pad),
            width: hole.width + pad * 2,
            height: hole.height + pad * 2,
          }}
        />
      ))}
    </div>
  );
}
