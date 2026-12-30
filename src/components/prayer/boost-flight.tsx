import { useEffect, useRef, useState } from "react";

type Flight = { id: number; x: number; y: number; reduced: boolean };

let push: ((flight: Flight) => void) | null = null;

export function launchBoostFlight(anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  push?.({
    id: Date.now(),
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    reduced,
  });
}

export function BoostFlightHost() {
  const [flight, setFlight] = useState<Flight | null>(null);
  useEffect(() => {
    push = setFlight;
    return () => {
      push = null;
    };
  }, []);
  if (!flight) return null;
  return <BoostFlight key={flight.id} flight={flight} onDone={() => setFlight(null)} />;
}

function BoostFlight({ flight, onDone }: { flight: Flight; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doveRef = useRef<HTMLImageElement>(null);
  const done = useRef(false);

  function finish() {
    if (done.current) return;
    done.current = true;
    onDone();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const dove = doveRef.current;
    if (!canvas || !dove) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const draw = ctx;
    const bird = dove;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const duration = flight.reduced ? 700 : 3600;
    const start = performance.now();
    const sparks = Array.from({ length: flight.reduced ? 18 : 70 }, (_, i) => ({
      hue: i % 5 === 0 ? 48 : i % 3 === 0 ? 42 : 36,
      ang: Math.random() * Math.PI * 2,
      speed: 40 + Math.random() * 220,
      size: 1.2 + Math.random() * 2.6,
      spin: Math.random() * 6,
      life: 0.45 + Math.random() * 0.55,
    }));
    let frame = 0;

    function pose(t: number) {
      const ox = flight.x;
      const oy = flight.y;
      const cx = w / 2;
      if (flight.reduced) {
        return { x: cx, y: h * 0.42, scale: 0.8 + Math.sin(t * Math.PI) * 0.35, rotY: 0, rotZ: 0, opacity: t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2 };
      }
      if (t < 0.14) {
        const u = t / 0.14;
        return { x: ox + (cx - ox) * u, y: oy - 40 * u, scale: 0.35 + u * 1.05, rotY: u * 180, rotZ: 0, opacity: 1 };
      }
      if (t < 0.34) {
        const u = (t - 0.14) / 0.2;
        return { x: cx, y: oy - 40 - 30 * u, scale: 1.4, rotY: 180 + u * 180, rotZ: 0, opacity: 1 };
      }
      if (t < 0.5) {
        const u = (t - 0.34) / 0.16;
        const bounce = Math.sin(u * Math.PI) * 18;
        return { x: cx, y: h * 0.22 + (1 - u) * (oy - h * 0.22) - bounce, scale: 1.35, rotY: 360, rotZ: 0, opacity: 1 };
      }
      if (t < 0.74) {
        const u = (t - 0.5) / 0.24;
        const loop = Math.sin(u * Math.PI * 2);
        return {
          x: cx + Math.cos(u * Math.PI * 2) * Math.min(120, w * 0.22),
          y: h * 0.28 + loop * 70,
          scale: 1.2,
          rotY: 360 + u * 360,
          rotZ: loop * 18,
          opacity: 1,
        };
      }
      const u = (t - 0.74) / 0.26;
      return { x: cx, y: h * 0.28 - u * h * 0.22, scale: 1.2 + u * 0.4, rotY: 720, rotZ: 0, opacity: 1 - u };
    }

    function tick(now: number) {
      if (done.current) return;
      const t = Math.min(1, (now - start) / duration);
      const p = pose(t);
      bird.style.left = `${p.x}px`;
      bird.style.top = `${p.y}px`;
      bird.style.opacity = String(p.opacity);
      bird.style.transform = `translate(-50%, -50%) perspective(800px) rotateY(${p.rotY}deg) rotateZ(${p.rotZ}deg) scale(${p.scale})`;

      draw.clearRect(0, 0, w, h);
      const burst = flight.reduced ? t > 0.15 : t > 0.7;
      if (burst) {
        const u = flight.reduced ? (t - 0.15) / 0.85 : (t - 0.7) / 0.3;
        for (const s of sparks) {
          const life = Math.max(0, 1 - u / s.life);
          if (life <= 0) continue;
          const dist = s.speed * u;
          const x = p.x + Math.cos(s.ang) * dist;
          const y = p.y + Math.sin(s.ang) * dist - u * 30;
          draw.save();
          draw.translate(x, y);
          draw.rotate(s.ang + u * s.spin);
          draw.globalAlpha = life;
          draw.fillStyle = `hsl(${s.hue} 90% ${62 + (s.hue % 7)}%)`;
          if (s.size > 2.4) {
            draw.beginPath();
            draw.moveTo(0, -s.size * 2);
            draw.lineTo(s.size * 0.7, 0);
            draw.lineTo(0, s.size * 2);
            draw.lineTo(-s.size * 0.7, 0);
            draw.fill();
          } else {
            draw.fillRect(-s.size, -s.size * 0.35, s.size * 2, s.size * 0.7);
          }
          draw.restore();
        }
      }

      if (t < 1) frame = requestAnimationFrame(tick);
      else finish();
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [flight]);

  return (
    <div className="fixed inset-0 z-[140]" role="presentation" onClick={finish}>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />
      <img
        ref={doveRef}
        src="/dove-mascot-clear.png"
        alt=""
        width={160}
        height={140}
        draggable={false}
        className="pointer-events-none absolute h-28 w-auto max-w-36 select-none"
        style={{ left: flight.x, top: flight.y, transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}
