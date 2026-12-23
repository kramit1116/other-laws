// Blank pages: a word makes a place. It is shown only if the solver agrees that its law can be found.
import { HOME, SLOT_NAMES, SLOTS, type Law, type Slot } from './laws.ts';
import { pickProofs } from './proof.ts';
import type { Shot, Weight } from './sim.ts';

export interface Blank {
  word: string;
  law: Law;
  g: number;
  k: number;
  open: Slot[];
  proofs: Record<Weight, Shot>;
  /** For the picture. */
  seed: number;
}

export function hash(word: string): number {
  let n = 2166136261;
  for (const ch of word) n = Math.imul(n ^ ch.codePointAt(0)!, 16777619);
  return (n >>> 0) % 2147483646 + 1;
}

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const STRENGTHS: [number, number][] = [[4.5, 0.7], [7, 0.9], [8.5, 1.1], [3, 0.6], [10, 1.3]];

export const tidy = (word: string) => word.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}-]/gu, '').slice(0, 24);

export function make(word: string): Blank {
  const seed = hash(word);
  const r = random(seed);
  for (let i = 0; i < 16; i++) r(); // neighbouring seeds start out alike
  for (;;) {
    const changes = r() < 0.4 ? 1 : 2;
    const slots = [...SLOT_NAMES];
    // Fisher-Yates, so that every gap is as likely as any other.
    for (let n = slots.length - 1; n > 0; n--) {
      const m = Math.floor(r() * (n + 1));
      [slots[n], slots[m]] = [slots[m]!, slots[n]!];
    }
    const law: Law = { ...HOME };
    for (const slot of slots.slice(0, changes)) {
      const tiles = SLOTS[slot].slice(1);
      (law as Record<Slot, string>)[slot] = tiles[Math.floor(r() * tiles.length)]!;
    }
    const first = Math.floor(r() * STRENGTHS.length);
    for (let j = 0; j < STRENGTHS.length; j++) {
      const [g, tk] = STRENGTHS[(first + j) % STRENGTHS.length]!;
      const k = law.motion === 'keeps' ? 0 : tk;
      const proofs = pickProofs(law, g, k);
      if (!proofs) continue;
      return { word, law, g, k, seed, open: [...SLOT_NAMES], proofs: { 1: proofs[1].shot, 2: proofs[2].shot, 4: proofs[4].shot } };
    }
  }
}
