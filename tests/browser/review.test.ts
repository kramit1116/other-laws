// One test for each thing the first review found.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PLACES } from '../../src/core/places.ts';
import { idle, openSite, solve, toss, visit, type Site, type Visit } from './helpers.ts';

let site: Site;
beforeAll(async () => { site = await openSite(); });
afterAll(() => site.close());

const go = async (page: Visit, id: string) => {
  await page.click('#open-places');
  await page.click(`#place-${id}`);
  await idle(page);
};
const rooftop = PLACES[PLACES.length - 1]!;

/** Fully on the screen, without the player having to look for it. */
const inView = (page: Visit, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1;
  });

async function wrong(page: Visit, slot: string, tile: string) {
  for (let n = 0; n < 3; n++) await toss(page, n);
  const place = PLACES.find((p) => p.id === slot)!;
  for (const s of place.open) await page.check(`#${s}-${s === tile.split('-')[0] ? tile.split('-')[1] : place.law[s]}`);
  await page.click('#prove');
  await idle(page);
}

describe('leaving in the middle of a proof', () => {
  it('breaks nothing, and the old proof does not follow', async () => {
    const page = await visit(site, { query: 'speed=8' });
    // Stretch the pause between the drawn future and the real one, to leave inside it.
    await page.evaluate(() => {
      const real = window.setTimeout.bind(window);
      window.setTimeout = ((fn: () => void, ms?: number) => {
        if (ms === 900 / 8) { document.body.dataset.pause = '1'; return real(fn, 2500); }
        return real(fn, ms);
      }) as typeof window.setTimeout;
    });
    for (let n = 0; n < 3; n++) await toss(page, n);
    await page.check('#weight-heavy');
    await page.click('#prove');
    await page.waitForFunction(() => document.body.dataset.pause);
    await go(page, 'courtyard');
    await page.waitForTimeout(3000);
    expect(await page.locator('.note').innerText()).toContain('Pull the button back');
    expect(page.errors).toEqual([]);
  });
});

describe('the ending', () => {
  it.each([[1440, 900, 1], [1280, 800, 1], [390, 780, 1], [360, 640, 2]])('is on the screen at %d×%d, text ×%d', async (width, height, zoom) => {
    const page = await visit(site, { width, height, zoom, query: 'speed=12' });
    await go(page, 'rooftop');
    await solve(page, rooftop);
    await page.waitForTimeout(300);
    expect(await page.locator('.note.ending b').innerText()).toContain('This one is yours');
    expect(await inView(page, '.note.ending b')).toBe(true);
  });
});

describe('the keyboard', () => {
  it('stays where it was through a throw, and moves on to Next when solved', async () => {
    const page = await visit(site);
    const focused = () => page.evaluate(() => document.activeElement?.id);
    for (let n = 0; n < 3; n++) {
      await page.focus('#go');
      await page.keyboard.press('Enter');
      expect(await focused()).toBe('go');
      await idle(page);
      expect(await focused()).toBe('go');
    }
    await page.check('#weight-heavy');
    await page.focus('#prove');
    await page.keyboard.press('Enter');
    for (let tries = 0; tries < 4; tries++) {
      await idle(page);
      if (await page.locator('#next').count()) break;
      await toss(page, 3 + tries);
      await page.focus('#prove');
      await page.keyboard.press('Enter');
    }
    expect(await focused()).toBe('next');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'The courtyard' }).waitFor();
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('CANVAS');
  });
});

describe('where the pull changes from side to side', () => {
  it('asks about left and right, never high and low', async () => {
    const page = await visit(site);
    await go(page, 'pines');
    await wrong(page, 'pines', 'place-even');
    expect(await page.locator('.note').innerText()).toContain('on the right as on the left');
    await page.click('#hint');
    await page.click('#hint');
    expect(await page.locator('.hint [role=status]').innerText()).toContain('right');
  });

  it('gives the thread as early as the pencil speaks of it', async () => {
    const page = await visit(site);
    await go(page, 'chimneys');
    await toss(page, 0);
    expect(await page.locator('#thread').count()).toBe(1);
  });
});

describe('large text on a small phone', () => {
  it('cuts nothing of the answer, and keeps the numbers', async () => {
    const page = await visit(site, { width: 360, height: 640, zoom: 2, book: { lang: 'hi' } });
    await wrong(page, 'terraces', 'weight-light');
    const note = page.locator('.note');
    expect(await note.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.locator('.note .more').isVisible()).toBe(true);
  });
});

describe('the picture on a small phone', () => {
  /** How much of the drawing is on the screen, 0 to 1. */
  const share = (page: Visit) => page.locator('#view canvas').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
  });
  const down = async (page: Visit) => {
    await page.evaluate(() => scrollTo(0, 300));
    await page.waitForTimeout(200);
  };

  it.each(['en', 'hi'] as const)('stays after a throw and a wrong proof, scrolled down or not, %s', async (lang) => {
    const page = await visit(site, { width: 360, height: 640, book: { lang } });
    await go(page, 'pines');
    await down(page);
    await toss(page, 0);
    await down(page);
    expect(await share(page)).toBeGreaterThan(0.9);
    await wrong(page, 'pines', 'place-even');
    expect(await share(page)).toBeGreaterThan(0.9);
    await down(page);
    expect(await share(page)).toBeGreaterThan(0.9);
  });

  it.each(['en', 'hi'] as const)('stays with the ending, %s', async (lang) => {
    const page = await visit(site, { width: 360, height: 640, book: { lang }, query: 'speed=12' });
    await go(page, 'rooftop');
    await solve(page, rooftop);
    await page.waitForTimeout(300);
    expect(await share(page)).toBeGreaterThan(0.9);
    // And not a word of the ending is under the buttons.
    expect(await page.locator('.note').evaluate((el) => el.getBoundingClientRect().bottom <= document.querySelector('#controls')!.getBoundingClientRect().top + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await down(page);
    expect(await share(page)).toBeGreaterThan(0.9);
  });
});

describe('an unfinished blank page', () => {
  it('is still offered after a look at another place, and a reload stays where they were', async () => {
    const page = await visit(site);
    await page.click('#open-places');
    await page.fill('#word', 'neem-12');
    await page.click('#blank-go');
    await page.getByRole('heading', { name: 'Blank page: neem-12' }).waitFor();
    await toss(page, 0);
    await go(page, 'terraces');
    await page.click('#open-places');
    expect(await page.inputValue('#word')).toBe('neem-12');
    await page.reload();
    await idle(page);
    await page.waitForTimeout(1500);
    expect(await page.getByRole('heading', { name: 'Blank page: neem-12' }).count()).toBe(0);
  });
});

describe('out of sight', () => {
  it('stops the sound, and starts it again on the way back', async () => {
    const init = `const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor() { super(); window.heard = this; } };
      let gone = false;
      Object.defineProperty(document, 'hidden', { get: () => gone });
      window.hide = (v) => { gone = v; document.dispatchEvent(new Event('visibilitychange')); };`;
    const page = await visit(site, { book: { quiet: false }, init });
    await toss(page, 0);
    const state = () => page.evaluate('window.heard.state');
    await page.evaluate('window.hide(true)');
    await expect.poll(state).toBe('suspended');
    await page.evaluate('window.hide(false)');
    await expect.poll(state).toBe('running');
  });
});

describe('a phone held sideways', () => {
  it.each(['en', 'hi'] as const)('keeps both buttons on the screen, %s', async (lang) => {
    const page = await visit(site, { width: 740, height: 360, book: { lang } });
    expect(await inView(page, '#go')).toBe(true);
    expect(await inView(page, '#prove')).toBe(true);
  });
});

describe('blank pages', () => {
  it('says what a word needs, remembers an unfinished page, and opens a solved one', async () => {
    const page = await visit(site);
    await page.click('#open-places');
    await page.fill('#word', '!!!');
    await page.click('#blank-go');
    expect(await page.locator('.blank [role=status]').innerText()).toContain('letters or numbers');
    await page.fill('#word', 'neem-12');
    await page.click('#blank-go');
    const heading = page.getByRole('heading', { name: 'Blank page: neem-12' });
    await heading.waitFor();
    await page.reload();
    await heading.waitFor();
    await idle(page);
    const { make } = await import('../../src/core/generator.ts');
    const b = make('neem-12');
    await solve(page, { id: 'x', law: b.law, g: b.g, k: b.k, open: b.open });
    await go(page, 'terraces');
    await page.click('#open-places');
    await page.click('[id="open-word:neem-12"], [id="open-neem-12"]');
    await heading.waitFor();
  });
});

describe('small things', () => {
  it('says so when the drawn line leaves the page, and follows a change of language', async () => {
    const page = await visit(site);
    await wrong(page, 'terraces', 'weight-light');
    const english = await page.locator('.note').innerText();
    expect(english).toContain('runs off the page');
    await page.click('#lang');
    expect(await page.locator('.note').innerText()).toContain('पन्ने से बाहर');
  });

  it('writes the notebook as sentences', async () => {
    const page = await visit(site, { book: { pages: { chimneys: { law: PLACES[2]!.law, title: '' } } } });
    await page.click('#open-places');
    expect(await page.locator('.book article p').first().innerText()).toContain('every button alike, and its pull is weaker higher up.');
  });
});

describe('the Windows window', () => {
  it('is told that the game has drawn', async () => {
    const page = await visit(site, { init: 'window.ipc = { postMessage: (m) => { window.told = m; } };' });
    expect(await page.evaluate('window.told')).toBe('drawn');
  });
});
