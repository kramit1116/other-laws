import { describe, expect, it } from 'vitest';
import { instruments, PLACES } from '../../src/core/places.ts';
import { S, type Key } from '../../src/strings.ts';

describe('the pencil', () => {
  it.each(PLACES.map((p) => [p.id, p] as const))('never names an instrument %s does not have', (id, place) => {
    const has = instruments(id);
    for (const slot of place.open) {
      const side = slot === 'place' && place.law.place === 'far';
      for (const n of [1, 2, 3]) {
        const key = `hint${slot[0]!.toUpperCase()}${slot.slice(1)}${side && n > 1 ? 'Side' : ''}${n}` as Key;
        for (const words of [S[key].en, S[key].hi]) {
          if (/thread|धागे|धागा/.test(words)) expect(has.thread, key).toBe(true);
          if (/slow clock|धीमी घड़ी/.test(words)) expect(has.clock, key).toBe(true);
        }
      }
    }
  });
});
