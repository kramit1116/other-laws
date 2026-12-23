// The proof throw: one nobody has made, which only the true law can pass, and worth watching.
import { fit, see, type Fit } from './fit.ts';
import { allLaws, same, type Law } from './laws.ts';
import { distance, fly, gap, WEIGHTS, type Point, type Shot, type Weight } from './sim.ts';

export const CLOSE = 0.3; // two lines count as one below this, about the width of a button
export const CLEAR = 3 * CLOSE; // how far every other law must miss a proof

export const PROBES: Shot[] = [{ dx: 50, dy: 50, m: 2 }, { dx: 70, dy: 25, m: 1 }, { dx: 30, dy: 70, m: 4 }, { dx: 60, dy: 60, m: 1 }];

export interface Proof { shot: Shot; apart: number; beauty: number; clear: boolean }
export type Proofs = Record<Weight, Proof>;

/** Stays on the page, and comes down on it. */
export const framed = (path: Point[]) => path.every(([x, y]) => x > 0 && x < 24.5 && y < 13) && path[path.length - 1]![1] <= 0;

const LOOK = { dt: 1 / 60 };

interface Rival { law: Law; fit: Fit }

export function proofFinder(law: Law, g: number, k: number) {
  const seen = see(law, g, k, PROBES);
  const rivals: Rival[] = allLaws().filter((l) => !same(l, law)).map((l) => ({ law: l, fit: fit(l, seen) }));
  // The closest fits are the likeliest to shadow the true law, so ask them first.
  rivals.sort((a, b) => a.fit.error - b.fit.error);
  const own = fit(law, seen);
  return (m: Weight): Proof | null => {
    const candidates: { shot: Shot; path: Point[]; beauty: number }[] = [];
    for (let dx = -40; dx <= 100; dx += 10) for (let dy = 20; dy <= 110; dy += 10) {
      const shot: Shot = { dx, dy, m };
      if (PROBES.some((p) => p.m === m && Math.abs(p.dx - dx) < 20 && Math.abs(p.dy - dy) < 20)) continue;
      const path = fly(law, g, k, shot, LOOK);
      if (!framed(path) || path.length < 60) continue;
      // A long line across the page, with a loop if this world has one.
      let long = 0;
      for (let i = 3; i < path.length; i += 3) long += distance(path[i]!, path[i - 3]!);
      const xs = path.map((p) => p[0]);
      candidates.push({ shot, path, beauty: Math.min(Math.max(...xs) - Math.min(...xs), 12) + long });
    }
    candidates.sort((a, b) => b.beauty - a.beauty);
    let best: Proof | null = null;
    for (const c of candidates) {
      // Too delicate: a ruler read to the nearest tenth would spoil it.
      if (gap(fly(law, own.g, own.k, c.shot, LOOK), c.path) > CLOSE / 2) continue;
      let apart = Infinity;
      for (const r of rivals) {
        apart = Math.min(apart, gap(fly(r.law, r.fit.g, r.fit.k, c.shot, LOOK), c.path));
        if (apart < (best ? Math.max(best.apart, CLOSE) : 0)) break;
      }
      if (apart >= CLEAR) return { shot: c.shot, apart, beauty: c.beauty, clear: true };
      if (!best || apart > best.apart) best = { shot: c.shot, apart, beauty: c.beauty, clear: false };
    }
    return best;
  };
}

/** One proof for each button. The game asks for the one thrown least, so a law about weight cannot pass unseen. */
export function pickProofs(law: Law, g: number, k: number): Proofs | null {
  const find = proofFinder(law, g, k);
  const out = {} as Proofs;
  let any: Proof | null = null;
  for (const m of WEIGHTS) {
    const p = find(m);
    if (p?.clear) out[m] = p;
    if (p && (!any || p.apart > any.apart)) any = p;
  }
  if (!any?.clear) return null;
  for (const m of WEIGHTS) out[m] ??= any; // a button with no clear proof borrows another's
  return out;
}

export const leastThrown = (shots: Shot[]): Weight =>
  [...([4, 1, 2] as Weight[])].sort((a, b) => shots.filter((s) => s.m === a).length - shots.filter((s) => s.m === b).length)[0]!;

/** Did the player's future and the world's come out the same? */
export const oneLine = (guess: Point[], real: Point[], dt: number) => gap(guess, real) < CLOSE && Math.abs(guess.length - real.length) * dt < 0.2;
