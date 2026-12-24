// The twelve hand-made places. Each changes the law in one way; the last changes nothing, and is home.
import { HOME, SLOT_NAMES, type Law, type Slot } from './laws.ts';

export interface Place {
  id: string;
  law: Law;
  g: number;
  k: number;
  /** The gaps the player must fill. The rest of the sentence is already written. */
  open: Slot[];
}

const place = (id: string, change: Partial<Law>, g: number, k: number, open: number): Place => {
  const law = { ...HOME, ...change };
  // The open gaps are the changed ones first, then enough others to make the count.
  const changed = SLOT_NAMES.filter((s) => law[s] !== HOME[s]);
  const rest = SLOT_NAMES.filter((s) => !changed.includes(s));
  const chosen = [...changed, ...rest].slice(0, open);
  return { id, law, g, k, open: SLOT_NAMES.filter((s) => chosen.includes(s)) };
};

export const PLACES: Place[] = [
  place('terraces', { weight: 'heavy' }, 4.2, 0, 1),
  place('courtyard', { weight: 'light' }, 4, 0, 1),
  place('chimneys', { place: 'thin' }, 9, 0, 2),
  place('pond', { motion: 'tires' }, 4, 0.9, 2),
  place('reeds', { motion: 'curls' }, 3.2, 0.85, 3),
  place('pines', { place: 'far' }, 3.8, 0, 3),
  place('stairwell', { place: 'thick' }, 2.6, 0, 3),
  place('railway', { weight: 'sideways' }, 4.5, 0, 3),
  place('clocktower', { time: 'late' }, 5, 0, 4),
  place('harbour', { time: 'waves' }, 4, 0, 4),
  place('greenhouse', { motion: 'curls', place: 'thin' }, 3.4, 0.9, 4),
  place('rooftop', {}, 4.9, 0, 4),
];

/** The instruments a place offers. A blank page has both. */
export function instruments(id: string): { thread: boolean; clock: boolean } {
  const i = PLACES.findIndex((p) => p.id === id);
  return { thread: i < 0 || i >= 2, clock: i < 0 || i >= 6 };
}
