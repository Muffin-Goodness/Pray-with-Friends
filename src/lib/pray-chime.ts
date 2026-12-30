/** User-gesture-safe chimes. Created/resumed only from a click, never on load. */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  const AC =
    typeof window !== "undefined"
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

function playNotes(notes: { freq: number; at: number; dur: number; gain: number }[]) {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume();
  const now = audio.currentTime;
  for (const note of notes) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.value = note.freq;
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    const t0 = now + note.at;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(note.gain, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + note.dur + 0.02);
  }
}

let soundOn = true;

export function setPraySound(on: boolean) {
  soundOn = on;
}

export function playPrayChime() {
  if (typeof window === "undefined" || !soundOn) return;
  playNotes([
    { freq: 523.25, at: 0, dur: 0.34, gain: 0.035 },
    { freq: 659.25, at: 0.12, dur: 0.42, gain: 0.03 },
    { freq: 783.99, at: 0.24, dur: 0.5, gain: 0.025 },
  ]);
}

/** Soft low lub-dub. Only the caller decides when the heart turns on. */
export function playHeartBeat() {
  if (typeof window === "undefined" || !soundOn) return;
  playNotes([
    { freq: 92, at: 0, dur: 0.13, gain: 0.04 },
    { freq: 64, at: 0.16, dur: 0.18, gain: 0.032 },
  ]);
}
