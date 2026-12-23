// The future and the world each hum the height of their ball. Close together they beat slowly; exactly together they are one note.
export const pitch = (y) => 147 * 2 ** (Math.max(-1, Math.min(16, y)) / 8);
export function hum(ctx, path, dt, { level = 0.12, speed = 1 } = {}) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.02;
  const curve = Float32Array.from({ length: 400 }, (_, i) => pitch(path[Math.min(path.length - 1, Math.round((i / 399) * (path.length - 1)))][1]));
  const secs = Math.max(0.05, ((path.length - 1) * dt) / speed);
  o.type = 'triangle'; o.frequency.setValueCurveAtTime(curve, t, secs);
  o2.frequency.setValueCurveAtTime(curve.map((f) => f * 2), t, secs);
  const soft = ctx.createGain(); soft.gain.value = 0.25; o2.connect(soft).connect(g); o.connect(g).connect(ctx.destination);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.06); g.gain.setValueAtTime(level, t + secs); g.gain.linearRampToValueAtTime(0, t + secs + 0.25);
  for (const x of [o, o2]) { x.start(t); x.stop(t + secs + 0.3); }
  return () => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05); };
}
export function pluck(ctx, f, at = 0, level = 0.16, long = 1.4) {
  const t = ctx.currentTime + at;
  for (const [r, a] of [[1, 1], [2, 0.35], [3, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long / r); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long); }
}
