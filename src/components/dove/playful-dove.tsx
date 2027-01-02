import { useEffect, useRef, useState } from "react";
import type { OpenDoveMood } from "@/components/dove/dove-mark";
import { usePrayerStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const OPEN: Record<OpenDoveMood, string> = {
  friendly: "/doves/dove-friendly.png",
  curious: "/doves/dove-curious.png",
  excited: "/doves/dove-excited.png",
  surprised: "/doves/dove-surprised.png",
  caring: "/doves/dove-caring.png",
};

type Pose = "breathe" | "hop" | "flap";

function greetings(name: string) {
  const who = name?.trim() || "friend";
  return [`Hello, ${who}!`, "Peace be with you"];
}

function useMotionPaused(node: React.RefObject<HTMLElement | null>) {
  const composeOpen = usePrayerStore((s) => s.composeOpen);
  const accoladesOpen = usePrayerStore((s) => s.accoladesOpen);
  const prayerRoomOpen = usePrayerStore((s) => s.prayerRoomOpen);
  const [scrolling, setScrolling] = useState(false);
  const [typing, setTyping] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setScrolling(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setScrolling(false), 180);
    };
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const typingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
    const onFocus = (event: FocusEvent) => {
      if (typingTarget(event.target)) setTyping(true);
    };
    const onBlur = () => setTyping(false);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
    };
  }, []);

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const el = node.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry?.isIntersecting), { threshold: 0.15 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [node]);

  useEffect(() => {
    const sync = () => setDialog(Boolean(document.querySelector("[role='dialog'], [aria-modal='true']")));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role", "aria-modal"] });
    return () => observer.disconnect();
  }, []);

  const paused = reduced || scrolling || typing || hidden || offscreen || dialog || composeOpen || accoladesOpen || prayerRoomOpen;
  return { paused, reduced };
}

export function PlayfulDove({
  variant,
  name = "",
  pulse = 0,
}: {
  variant: "stage" | "fab";
  name?: string;
  /** Increments when the floating button is tapped. */
  pulse?: number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { paused, reduced } = useMotionPaused(rootRef);
  const [mood, setMood] = useState<OpenDoveMood>("friendly");
  const [pose, setPose] = useState<Pose>("breathe");
  const [bubble, setBubble] = useState<string | null>(null);
  const lock = useRef(false);
  const greetIndex = useRef(0);
  const holdTimer = useRef(0);
  const pending = usePrayerStore((s) => s.habit?.pending);

  function hold(next: OpenDoveMood, nextPose: Pose, ms: number, note?: string | null) {
    window.clearTimeout(holdTimer.current);
    lock.current = true;
    setMood(next);
    setPose(reduced ? "breathe" : nextPose);
    if (note !== undefined) setBubble(note);
    holdTimer.current = window.setTimeout(() => {
      setMood("friendly");
      setPose("breathe");
      setBubble(null);
      lock.current = false;
    }, ms);
  }

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  useEffect(() => {
    if (pulse <= 0) return;
    const lines = greetings(name);
    const line = lines[greetIndex.current % lines.length] ?? "Peace be with you";
    greetIndex.current += 1;
    if (reduced) {
      if (variant === "stage") setBubble(line);
      const id = window.setTimeout(() => setBubble(null), 1600);
      return () => window.clearTimeout(id);
    }
    hold("surprised", "breathe", 1500, variant === "stage" ? line : null);
    return undefined;
    // pulse is the tap signal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse]);

  useEffect(() => {
    const celebrate = () => {
      if (reduced) return;
      hold("excited", "flap", 2200, variant === "stage" ? "Thank you for praying!" : null);
    };
    const care = () => {
      if (lock.current || reduced) return;
      hold("caring", "breathe", 2400);
    };
    window.addEventListener("prayerx-dove-celebrate", celebrate);
    window.addEventListener("prayerx-prayed", celebrate);
    window.addEventListener("prayerx-dove-caring", care);
    return () => {
      window.removeEventListener("prayerx-dove-celebrate", celebrate);
      window.removeEventListener("prayerx-prayed", celebrate);
      window.removeEventListener("prayerx-dove-caring", care);
    };
  }, [reduced, variant]);

  const seenPending = useRef(pending);
  useEffect(() => {
    if (seenPending.current === pending) return;
    seenPending.current = pending;
    if (pending === "celebrate" || pending === "milestone") {
      window.dispatchEvent(new Event("prayerx-dove-celebrate"));
    } else if (pending === "reminder" || pending === "nudge" || pending === "grace" || pending === "late") {
      window.dispatchEvent(new Event("prayerx-dove-caring"));
    }
  }, [pending]);

  useEffect(() => {
    if (paused || reduced) return;
    let timer = 0;
    let inner = 0;
    const step = () => {
      if (lock.current) {
        timer = window.setTimeout(step, 900);
        return;
      }
      const roll = Math.random();
      if (roll < 0.42) {
        setMood("friendly");
        setPose("breathe");
      } else if (roll < 0.68) {
        setMood("curious");
        setPose("breathe");
      } else if (roll < 0.86) {
        setMood("friendly");
        setPose("hop");
      } else {
        setMood("friendly");
        setPose("flap");
      }
      inner = window.setTimeout(() => {
        if (!lock.current) {
          setMood("friendly");
          setPose("breathe");
        }
        timer = window.setTimeout(step, 1700);
      }, 2400);
    };
    timer = window.setTimeout(step, 2200);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(inner);
    };
  }, [paused, reduced]);

  const live = !paused && !reduced;
  const actor = (
    <span className={cn("playful-actor", live && `is-${pose}`, (paused || reduced) && "is-still")}>
      <img src={OPEN[reduced ? "friendly" : mood]} alt="" draggable={false} />
    </span>
  );

  if (variant === "fab") {
    return (
      <span ref={rootRef} className="playful-fab" aria-hidden>
        {actor}
      </span>
    );
  }

  return (
    <div ref={rootRef} className="home-dove-panel">
      {bubble ? <span className="home-dove-bubble">{bubble}</span> : null}
      <button type="button" className="home-dove-hit" onClick={() => holdTap()} aria-label={bubble ?? "Dove"}>
        {actor}
      </button>
    </div>
  );

  function holdTap() {
    const lines = greetings(name);
    const line = lines[greetIndex.current % lines.length] ?? "Peace be with you";
    greetIndex.current += 1;
    if (reduced) {
      setBubble(line);
      window.setTimeout(() => setBubble(null), 1800);
      return;
    }
    hold("surprised", "breathe", 1600, line);
  }
}
