// All sound is made here. A flying button hums the height it is at; when the drawn future and the world agree,
// their two hums are one still note.
let ctx: AudioContext | undefined;
let out: GainNode | undefined;
let room: { stop: () => void } | undefined;
/** Everything that belongs to one throw or proof hangs here, so that leaving a place can cut it. */
let moment: GainNode | undefined;
let muted = false;

/** Browsers only allow sound after a tap, so this is first called from one. */
export function audio(): AudioContext | undefined {
  if (muted) return undefined;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  } catch {
    return undefined;
  }
  return ctx;
}

export function mute(quiet: boolean) {
  muted = quiet;
  if (out && ctx) out.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, 0.02);
  if (quiet) hush();
}

function scene(a: AudioContext): GainNode {
  if (!moment) {
    moment = a.createGain();
    moment.connect(out!);
  }
  return moment;
}

/** Cuts every hum and string still sounding or waiting to sound. */
export function silence() {
  moment?.disconnect();
  moment = undefined;
}

// Out of sight, everything stops where it is, and goes on from there.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else if (!muted) void ctx.resume();
});

export const pitch = (y: number) => 147 * 2 ** (Math.max(-1, Math.min(16, y)) / 8);

export function hum(heights: number[], seconds: number, level = 0.1) {
  const a = audio();
  if (!a || !out || heights.length < 2) return;
  const t = a.currentTime + 0.02;
  const curve = Float32Array.from({ length: 400 }, (_, i) => pitch(heights[Math.round((i / 399) * (heights.length - 1))]!));
  const secs = Math.max(0.05, seconds);
  const low = a.createOscillator(), high = a.createOscillator(), g = a.createGain(), soft = a.createGain();
  low.type = 'triangle';
  low.frequency.setValueCurveAtTime(curve, t, secs);
  high.frequency.setValueCurveAtTime(curve.map((f) => f * 2), t, secs);
  soft.gain.value = 0.25;
  high.connect(soft).connect(g);
  low.connect(g).connect(scene(a));
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.06);
  g.gain.setValueAtTime(level, t + secs);
  g.gain.linearRampToValueAtTime(0, t + secs + 0.25);
  for (const o of [low, high]) { o.start(t); o.stop(t + secs + 0.3); }
}

export function pluck(f: number, at = 0, level = 0.14, long = 1.4) {
  const a = audio();
  if (!a || !out) return;
  const t = a.currentTime + at;
  for (const [r, v] of [[1, 1], [2, 0.35], [3, 0.12]] as const) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * r;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level * v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long / r);
    o.connect(g).connect(scene(a));
    o.start(t);
    o.stop(t + long);
  }
}

/** Four strings, for a law found. */
export const found = () => [0, 7, 12, 16].forEach((s, i) => pluck(147 * 2 ** (s / 12), 0.35 + i * 0.16, 0.12, 3.4));

export type Air = 'crickets' | 'water' | 'wind' | 'still';

/** One quiet sound for each place, mostly silence. */
export function air(kind: Air) {
  hush();
  const a = audio();
  if (!a || !out || kind === 'still') return;
  const g = a.createGain();
  g.connect(out);
  if (kind === 'crickets') {
    g.gain.value = 0.012;
    const chirp = () => {
      if (a.state !== 'running') return;
      for (let i = 0; i < 4; i++) {
        const o = a.createOscillator(), e = a.createGain(), t = a.currentTime + i * 0.07;
        o.frequency.value = 4100;
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(1, t + 0.01);
        e.gain.linearRampToValueAtTime(0, t + 0.04);
        o.connect(e).connect(g);
        o.start(t);
        o.stop(t + 0.05);
      }
    };
    const id = setInterval(chirp, 2300);
    room = { stop: () => { clearInterval(id); g.disconnect(); } };
    return;
  }
  const noise = a.createBuffer(1, a.sampleRate * 4, a.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0, last = 0; i < data.length; i++) data[i] = last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), slow = a.createOscillator(), depth = a.createGain();
  src.buffer = noise;
  src.loop = true;
  f.type = 'lowpass';
  f.frequency.value = kind === 'water' ? 600 : 300;
  slow.frequency.value = kind === 'water' ? 0.23 : 0.09;
  depth.gain.value = kind === 'water' ? 250 : 120;
  slow.connect(depth).connect(f.frequency);
  g.gain.value = 0.18;
  src.connect(f).connect(g);
  src.start();
  slow.start();
  room = { stop: () => { src.stop(); slow.stop(); g.disconnect(); } };
}

export function hush() {
  room?.stop();
  room = undefined;
}
