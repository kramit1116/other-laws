// One visit to one place: what has been thrown, what the player thinks, and what the world answers.
import { fit, type Seen } from './fit.ts';
import { HOME, SLOT_NAMES, same, type Law, type Slot } from './laws.ts';
import type { Place } from './places.ts';
import { leastThrown, oneLine } from './proof.ts';
import { distance, DT, fly, photo, type Point, type Shot, type Weight } from './sim.ts';

export const NEEDED = 3; // throws before the notebook will draw a future

export interface Session {
  place: Place;
  /** The player's choices for the open gaps. */
  filled: Partial<Law>;
  /** Every throw seen in this place, oldest first. */
  seen: Seen[];
}

export type Verdict =
  | 'right'
  /** The right shape, but too few trails to know how strong. */
  | 'almost'
  /** A wrong law that happened to agree this once. */
  | 'agrees'
  | 'wrong';

export interface Proving {
  shot: Shot;
  /** What the player's law says, and what the world does. */
  guess: Point[];
  real: Point[];
  verdict: Verdict;
  /** For a wrong law: the first gap that is filled wrongly. */
  slot: Slot | null;
  /** Where the two futures are easiest to tell apart. */
  widest: number;
}

export const begin = (place: Place): Session => ({ place, filled: {}, seen: [] });

export function throwButton(s: Session, shot: Shot): { session: Session; path: Point[] } {
  const path = fly(s.place.law, s.place.g, s.place.k, shot);
  // The notebook keeps the last twelve trails, which is plenty to work out any strength.
  return { session: { ...s, seen: [...s.seen, { shot, dots: photo(path) }].slice(-12) }, path };
}

export const fill = <K extends Slot>(s: Session, slot: K, tile: Law[K]): Session => ({ ...s, filled: { ...s.filled, [slot]: tile } });

/** The whole sentence: the written gaps as they are at home, the open ones as the player chose. */
export const sentence = (s: Session): Law => ({ ...HOME, ...s.filled });
export const complete = (s: Session) => s.place.open.every((slot) => s.filled[slot] !== undefined);
export const ready = (s: Session) => s.seen.length >= NEEDED && complete(s);

export function prove(s: Session, proofs: Record<Weight, Shot>): Proving {
  const mine = sentence(s);
  const truth = s.place.law;
  const shot = proofs[leastThrown(s.seen.map((x) => x.shot))];
  const f = fit(mine, s.seen);
  const guess = fly(mine, f.g, f.k, shot);
  const real = fly(truth, s.place.g, s.place.k, shot);
  const together = oneLine(guess, real, DT);
  const verdict: Verdict = same(mine, truth) ? (together ? 'right' : 'almost') : together ? 'agrees' : 'wrong';
  const n = Math.min(guess.length, real.length);
  let off = 0;
  for (let i = 0; i < n; i++) off = Math.max(off, distance(guess[i]!, real[i]!));
  // Point at the first moment the difference is plain to see, not the last.
  let widest = n - 1;
  for (let i = 0; i < n; i++) if (distance(guess[i]!, real[i]!) >= Math.min(off, 2)) { widest = i; break; }
  return { shot, guess, real, verdict, slot: SLOT_NAMES.find((k) => mine[k] !== truth[k]) ?? null, widest };
}

/** The player's law, given its best strength, drawn over the last `n` throws they have seen. */
export function lay(s: Session, n: number): Point[][] {
  const mine = sentence(s);
  const f = fit(mine, s.seen);
  return s.seen.slice(-n).map((x) => fly(mine, f.g, f.k, x.shot));
}

/** A throw in numbers, for those who cannot see it, and for the comparison in words. */
export function describe(path: Point[]) {
  const end = path[path.length - 1]!;
  let high = path[0]!;
  let slow = 0;
  let least = Infinity;
  for (let i = 1; i < path.length; i++) {
    if (path[i]![1] > high[1]) high = path[i]!;
    const step = distance(path[i]!, path[i - 1]!);
    if (step < least) { least = step; slow = i; }
  }
  const round = (x: number) => Math.round(x * 10) / 10;
  return { across: round(end[0]), up: round(high[1]), seconds: round((path.length - 1) * DT), crowdX: round(path[slow]![0]), crowdY: round(path[slow]![1]) };
}
