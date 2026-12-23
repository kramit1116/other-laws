import { describe, expect, it } from 'vitest';
import proofs from '../../src/core/proofs.json' with { type: 'json' };
import { allLaws, HOME, SLOT_NAMES } from '../../src/core/laws.ts';
import { PLACES } from '../../src/core/places.ts';
import { CLOSE, framed, leastThrown, pickProofs, PROBES } from '../../src/core/proof.ts';
import { fit, see } from '../../src/core/fit.ts';
import { begin, complete, fill, prove, ready, throwButton } from '../../src/core/session.ts';
import { fly, gap, type Weight } from '../../src/core/sim.ts';

const shotsOf = (id: string) => (proofs as unknown as Record<string, Record<Weight, (typeof PROBES)[number]>>)[id]!;

describe('the twelve places', () => {
  it('are twelve, and only the last is home', () => {
    expect(PLACES).toHaveLength(12);
    expect(PLACES.filter((p) => SLOT_NAMES.every((s) => p.law[s] === HOME[s])).map((p) => p.id)).toEqual(['rooftop']);
  });

  it.each(PLACES)('$id: what is written is at home, and what differs is open', (p) => {
    for (const s of SLOT_NAMES) if (!p.open.includes(s)) expect(p.law[s]).toBe(HOME[s]);
  });

  it.each(PLACES)('$id: the kept proofs are the ones the code would pick', (p) => {
    const fresh = pickProofs(p.law, p.g, p.k)!;
    for (const m of [1, 2, 4] as const) expect(shotsOf(p.id)[m]).toEqual(fresh[m].shot);
  });

  it.each(PLACES)('$id: four throws and a ruler find the law, and no other passes the proof', (p) => {
    const seen = see(p.law, p.g, p.k, PROBES);
    const shot = shotsOf(p.id)[leastThrown(PROBES)];
    const real = fly(p.law, p.g, p.k, shot);
    expect(framed(real)).toBe(true);
    const ranked = allLaws().map((law) => ({ law, ...fit(law, seen) })).sort((a, b) => a.error - b.error);
    expect(ranked[0]!.law).toEqual(p.law);
    expect(ranked[1]!.error).toBeGreaterThan(2 * ranked[0]!.error);
    for (const r of ranked) {
      const off = gap(fly(r.law, r.g, r.k, shot), real);
      if (r === ranked[0]) expect(off).toBeLessThan(CLOSE);
      else expect(off).toBeGreaterThan(CLOSE);
    }
  });
});

describe('a visit', () => {
  const place = PLACES[0]!;
  const thrown = () => PROBES.slice(0, 3).reduce((s, shot) => throwButton(s, shot).session, begin(place));

  it('will not draw a future before three throws and a whole sentence', () => {
    expect(ready(thrown())).toBe(false);
    expect(complete(fill(begin(place), 'weight', 'heavy'))).toBe(true);
    expect(ready(fill(thrown(), 'weight', 'heavy'))).toBe(true);
  });
  it('says right only for the true law', () => {
    expect(prove(fill(thrown(), 'weight', 'heavy'), shotsOf(place.id)).verdict).toBe('right');
    const wrong = prove(fill(thrown(), 'weight', 'light'), shotsOf(place.id));
    expect([wrong.verdict, wrong.slot]).toEqual(['wrong', 'weight']);
    expect(wrong.widest).toBeGreaterThan(0);
  });
});
