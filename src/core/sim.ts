// The physics. No drawing, no clock, and only + - * / (and exact rounding), so every machine gets the same bits.
import type { Law } from './laws.ts';

export const DT = 1 / 120;
export const EVERY = 30; // the trail camera flashes every 30 steps: a quarter of a second
export const START: Point = [2, 1];
export const DELAY = 0.75; // seconds before a late pull arrives
export const PERIOD = 1.5; // seconds from one wave of the pull to the next
const H = 5; // the height over which a pull changes noticeably

export type Point = [number, number];
/** One throw: launch velocity in tenths of a unit a second, and the weight of the button (1, 2 or 4). */
export interface Shot { dx: number; dy: number; m: Weight }
export type Weight = 1 | 2 | 4;
export const WEIGHTS: Weight[] = [1, 2, 4];

export interface Flying {
  seconds?: number;
  dt?: number;
  /** Keep every nth position. */
  nth?: number;
  /** End the flight when the button lands or leaves the page. */
  stop?: boolean;
}

/** A wave that goes from -1 to 1 and back once a period, made of two parabolas. */
export const wave = (t: number) => {
  const p = t / PERIOD - Math.floor(t / PERIOD);
  const x = 2 * p - 1;
  return -4 * x * (1 - Math.abs(x));
};

/** Flies one button. g is the strength of the pull, k of the slowing or turning. */
export function fly(law: Law, g: number, k: number, shot: Shot, { seconds = 7, dt = DT, nth = 1, stop = true }: Flying = {}): Point[] {
  const w = g * (law.weight === 'heavy' ? shot.m / 2 : law.weight === 'light' ? 2 / shot.m : 1);
  const tire = law.motion === 'tires' ? k : 0;
  const curl = law.motion === 'curls' ? k : 0;
  const { place, time } = law;
  const down = (x: number, y: number, t: number) => {
    const s = 1 + (y > 0 ? y : 0) / H;
    const here = w * (place === 'thin' ? 1 / (s * s) : place === 'thick' ? s : place === 'far' ? 0.4 + x / 10 : 1);
    return time === 'waves' ? here * (1 + wave(t)) : here;
  };
  let [x, y] = START;
  let u = shot.dx / 10 / (law.weight === 'sideways' ? shot.m : 1);
  let v = shot.dy / 10;
  const path: Point[] = [[x, y]];
  const h = dt / 2;
  const n = Math.round(seconds / dt);
  for (let i = 1; i <= n; i++) {
    const t = (i - 1) * dt;
    // A late pull switches on between two steps, never inside one.
    const on = time !== 'late' || t + h > DELAY ? 1 : 0;
    const a1 = -tire * u - curl * v, b1 = -on * down(x, y, t) - tire * v + curl * u;
    const u2 = u + a1 * h, v2 = v + b1 * h;
    const a2 = -tire * u2 - curl * v2, b2 = -on * down(x + u * h, y + v * h, t + h) - tire * v2 + curl * u2;
    const u3 = u + a2 * h, v3 = v + b2 * h;
    const a3 = -tire * u3 - curl * v3, b3 = -on * down(x + u2 * h, y + v2 * h, t + h) - tire * v3 + curl * u3;
    const u4 = u + a3 * dt, v4 = v + b3 * dt;
    const a4 = -tire * u4 - curl * v4, b4 = -on * down(x + u3 * dt, y + v3 * dt, t + dt) - tire * v4 + curl * u4;
    x += (dt / 6) * (u + 2 * u2 + 2 * u3 + u4);
    y += (dt / 6) * (v + 2 * v2 + 2 * v3 + v4);
    u += (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    v += (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    const out = stop && (y <= 0 || x < -2 || x > 30 || y > 24);
    if (i % nth === 0 || out) path.push([x, y]);
    if (out) break;
  }
  return path;
}

/** What the trail camera gives the player: flashes, read off a ruler marked at every tenth. */
export const photo = (path: Point[]): Point[] =>
  path.filter((_, i) => i % EVERY === 0).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);

export const distance = (a: Point, b: Point) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));

/** The widest distance between two futures while both are in the air. */
export function gap(a: Point[], b: Point[]): number {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) d = Math.max(d, distance(a[i]!, b[i]!));
  return d;
}
