// The player chooses the form of a law; the notebook works out how strong, from the trails they took.
// Every law, right or wrong, is given its best chance.
import { WEAKEST, type Law } from './laws.ts';
import { fly, photo, type Point, type Shot } from './sim.ts';

export interface Seen { shot: Shot; dots: Point[] }
export interface Fit { error: number; g: number; k: number }

export const see = (law: Law, g: number, k: number, shots: Shot[]): Seen[] =>
  shots.map((shot) => ({ shot, dots: photo(fly(law, g, k, shot)) }));

/** Mean square distance between a law's future and the photographs. */
function misfit(law: Law, g: number, k: number, seen: Seen[], enough: number): number {
  let sum = 0;
  let n = 0;
  for (const { dots } of seen) n += dots.length - 1;
  for (const { shot, dots } of seen) {
    const path = fly(law, g, k, shot, { seconds: (dots.length - 1) / 4, dt: 1 / 32, nth: 8, stop: false });
    for (let i = 1; i < dots.length; i++) {
      const p = path[i]!, d = dots[i]!;
      sum += (p[0] - d[0]) * (p[0] - d[0]) + (p[1] - d[1]) * (p[1] - d[1]);
    }
    if (sum / n > enough) return Infinity; // already worse than the best so far
  }
  return sum / Math.max(1, n);
}

export function fit(law: Law, seen: Seen[]): Fit {
  const two = law.motion !== 'keeps';
  let error = Infinity, g = 4, k = 0;
  const attempt = (tg: number, tk: number) => {
    if (two && (tk < WEAKEST || tk > 4)) return false;
    if (tg < 0.05 || tg > 60) return false;
    const e = misfit(law, tg, tk, seen, error);
    if (!(e < error)) return false;
    [error, g, k] = [e, tg, tk];
    return true;
  };
  for (let tg = 0.5; tg < 26; tg *= 1.6) for (const tk of two ? [WEAKEST, 0.6, 1, 1.5] : [0]) attempt(tg, tk);
  // A law that cannot fit may wander for ever along a valley; a hundred steps is plenty for one that can.
  for (let s = 0.2, rounds = 0; s > 0.001 && rounds < 100; rounds++) {
    const a = attempt(g * (1 + s), k), b = attempt(g / (1 + s), k);
    const c = two && attempt(g, k * (1 + s)), d = two && attempt(g, k / (1 + s));
    if (!a && !b && !c && !d) s /= 2;
  }
  return { error: Math.sqrt(error), g, k };
}
