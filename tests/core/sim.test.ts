import { describe, expect, it } from 'vitest';
import { allLaws, HOME, type Law } from '../../src/core/laws.ts';
import { DELAY, DT, fly, PERIOD, START, wave, type Point, type Shot } from '../../src/core/sim.ts';

const shot: Shot = { dx: 60, dy: 90, m: 2 };
const [x0, y0] = START;
const after = (law: Partial<Law>, g: number, k: number, t: number): Point => fly({ ...HOME, ...law }, g, k, shot, { seconds: t, stop: false }).at(-1)!;
const near = (got: Point, want: Point, digits = 6) => {
  expect(got[0]).toBeCloseTo(want[0], digits);
  expect(got[1]).toBeCloseTo(want[1], digits);
};

describe('against exact solutions', () => {
  it('at home: a parabola', () => near(after({}, 9.8, 0, 1.5), [x0 + 6 * 1.5, y0 + 9 * 1.5 - 4.9 * 2.25]));

  it('slowing: the solution with drag in proportion to speed', () => {
    const g = 5, k = 0.8, t = 2, d = (1 - Math.exp(-k * t)) / k;
    near(after({ motion: 'tires' }, g, k, t), [x0 + 6 * d, y0 + (9 + g / k) * d - (g / k) * t]);
  });

  it('turning: a circle carried sideways', () => {
    const g = 3, k = 0.9, t = 2.5, U = 6 - g / k, V = 9;
    near(after({ motion: 'curls' }, g, k, t), [
      x0 + (g / k) * t + (U * Math.sin(k * t) + V * (Math.cos(k * t) - 1)) / k,
      y0 + (V * Math.sin(k * t) - U * (Math.cos(k * t) - 1)) / k,
    ]);
  });

  it('a late pull: straight, then a parabola', () => {
    const t = 2, s = t - DELAY;
    near(after({ time: 'late' }, 5, 0, t), [x0 + 6 * t, y0 + 9 * t - 2.5 * s * s]);
  });

  it('a pull in waves gives back over a whole wave what it takes', () => {
    near(after({ time: 'waves' }, 5, 0, 2 * PERIOD), after({}, 5, 0, 2 * PERIOD).map((v, i) => (i ? v + wobble(2 * PERIOD) : v)) as Point, 3);
    expect(wave(0.375)).toBeCloseTo(1, 12);
  });

  it('heavy, light and sideways buttons', () => {
    near(after({ weight: 'heavy' }, 5, 0, 1), after({}, 5, 0, 1));
    const one: Shot = { ...shot, m: 4 };
    const end = fly({ ...HOME, weight: 'sideways' }, 5, 0, one, { seconds: 1, stop: false }).at(-1)!;
    near(end, [x0 + 6 / 4, y0 + 9 - 2.5]);
  });
});

/** The height a waving pull adds on top of a steady one, by summing the wave twice. */
function wobble(t: number) {
  let v = 0, y = 0;
  const h = 1e-5;
  for (let i = 0; i < Math.round(t / h); i++) {
    v += wave((i + 0.5) * h) * h * -5;
    y += v * h;
  }
  return y;
}

describe('the same everywhere', () => {
  it('gives the same bits twice, for every law', () => {
    for (const law of allLaws()) {
      const k = law.motion === 'keeps' ? 0 : 0.7;
      expect(fly(law, 4.5, k, shot)).toEqual(fly(law, 4.5, k, shot));
    }
  });
  it('has 144 laws', () => expect(allLaws()).toHaveLength(144));
  it('keeps one time step', () => expect(DT).toBe(1 / 120));
});
