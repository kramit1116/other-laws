// The notebook kept on the device: the places solved, the player's titles, and the settings.
import type { Lang } from '../strings.ts';
import { allLaws, lawName, type Law } from './laws.ts';

export interface Page { law: Law; title: string }
export interface Book {
  lang: Lang | null;
  quiet: boolean;
  /** The blank page last opened and not yet solved, so that it is not lost. */
  word?: string;
  /** They were looking at another place when they left, so that one is not opened over it. */
  away?: boolean;
  /** Solved places, by id (or seed, for a blank page). */
  pages: Record<string, Page>;
}
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'other-laws';
export const fresh = (): Book => ({ lang: null, quiet: false, pages: {} });

export function load(store: Store | undefined): Book {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<Book> | null;
    if (!raw || typeof raw !== 'object') return fresh();
    const known = new Set(allLaws().map(lawName));
    const pages: Record<string, Page> = {};
    for (const [id, p] of Object.entries(raw.pages ?? {})) {
      if (p && typeof p === 'object' && p.law && known.has(lawName(p.law))) pages[id] = { law: p.law, title: String(p.title ?? '').slice(0, 60) };
    }
    return { lang: raw.lang === 'hi' || raw.lang === 'en' ? raw.lang : null, quiet: raw.quiet === true, ...(typeof raw.word === 'string' && raw.word ? { word: raw.word.slice(0, 24) } : {}), ...(raw.away === true ? { away: true } : {}), pages };
  } catch {
    return fresh();
  }
}

/** A full or locked storage must never stop the game. */
export function save(store: Store | undefined, book: Book): void {
  try {
    store?.setItem(KEY, JSON.stringify(book));
  } catch {
    /* play on without remembering */
  }
}
