import { describe, expect, it } from 'vitest';
import { fresh, load, save, type Store } from '../../src/core/book.ts';
import { HOME } from '../../src/core/laws.ts';

const memory = (first: string | null = null): Store => {
  let v = first;
  return { getItem: () => v, setItem: (_, x) => void (v = x), removeItem: () => void (v = null) };
};

describe('the notebook kept', () => {
  it('survives a round trip', () => {
    const s = memory();
    const book = { ...fresh(), lang: 'hi' as const, pages: { terraces: { law: { ...HOME, weight: 'heavy' as const }, title: 'first' } } };
    save(s, book);
    expect(load(s)).toEqual(book);
  });
  it.each(['{', '1', 'null', '{"pages":{"x":{"law":{"weight":"odd"}}}}'])('shrugs off %s', (raw) => expect(load(memory(raw))).toEqual(fresh()));
});
