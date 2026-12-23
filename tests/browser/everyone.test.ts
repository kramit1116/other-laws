// Screen readers, keyboards, no network, large text, less motion.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PLACES } from '../../src/core/places.ts';
import { idle, openSite, solve, toss, visit, type Site, type Visit } from './helpers.ts';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let site: Site;
beforeAll(async () => { site = await openSite(); });
afterAll(() => site.close());

async function check(page: Visit, name: string) {
  await page.waitForTimeout(300);
  if (!(await page.evaluate('!!window.axe'))) await page.addScriptTag({ content: axe });
  const found = await page.evaluate(`axe.run(document, { resultTypes: ['violations'] }).then((r) =>
    r.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).slice(0, 2).join(', ')))`);
  expect(found, name).toEqual([]);
  const small = await page.evaluate(() => [...document.querySelectorAll('button,summary,select,input,label.tile')]
    .filter((el) => !el.matches('input[type=radio]'))
    .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height < 47.5)
    .map((el) => el.outerHTML.slice(0, 80)));
  expect(small, `${name}: targets under 48px`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name}: sideways scroll`).toBeLessThanOrEqual(0);
}

describe.each([['en', 1280, 800], ['hi', 390, 780]] as const)('screen reader checks, %s at %d', (lang, width, height) => {
  it('every screen', async () => {
    const page = await visit(site, { width, height, book: { lang } });
    await check(page, 'arrive');
    for (let n = 0; n < 3; n++) await toss(page, n);
    await page.check('#weight-light');
    await page.click('#prove');
    await idle(page);
    await check(page, 'parted');
    await page.check('#weight-heavy');
    await page.click('#prove');
    await idle(page);
    await check(page, 'solved');
    await page.click('#open-places');
    await check(page, 'places and notebook');
    await page.click('#place-clocktower');
    await toss(page, 0);
    await page.click('#thread');
    await check(page, 'thread');
    await page.click('#clock');
    await page.click('#hint');
    await check(page, 'slow clock and hint');
    expect(page.errors).toEqual([]);
  });
});

describe('by keyboard alone', () => {
  it('solves the first place and goes on', async () => {
    const page = await visit(site);
    const tabTo = async (id: string) => {
      for (let i = 0; i < 60; i++) {
        if (await page.evaluate((s) => document.activeElement?.id === s, id)) {
          const outline = await page.evaluate(() => {
            const el = document.activeElement!;
            return getComputedStyle(el.matches('input[type=radio]') ? el.parentElement! : el).outlineStyle;
          });
          expect(outline, `${id} shows focus`).toBe('solid');
          return;
        }
        await page.keyboard.press('Tab');
      }
      throw new Error(`cannot reach #${id}`);
    };
    const canvas = await page.evaluate(() => { document.querySelector('canvas')!.id = 'world'; return true; });
    expect(canvas).toBe(true);
    for (const keys of [[], ['ArrowUp', 'ArrowUp', 'ArrowRight'], ['ArrowDown', 'ArrowLeft', 'ArrowLeft']]) {
      await tabTo('world');
      for (const k of keys) await page.keyboard.press(k);
      await page.keyboard.press('Enter');
      await idle(page);
    }
    await tabTo('ball-2');
    await page.keyboard.press('ArrowRight'); // radios move with the arrows
    expect(await page.isChecked('#ball-4')).toBe(true);
    await page.keyboard.press('Tab');
    // In the sentence: reach the first tile, then arrow to the one wanted.
    await tabTo('weight-same');
    await page.keyboard.press('ArrowRight');
    expect(await page.isChecked('#weight-heavy')).toBe(true);
    await tabTo('prove');
    await page.keyboard.press('Enter');
    await idle(page);
    await tabTo('next');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'The courtyard' }).waitFor();
  });

  it('says where the button went, in words', async () => {
    const page = await visit(site);
    await toss(page, 0);
    expect(await page.locator('.note').innerText()).toMatch(/It reached [\d.]+ across, rose to [\d.]+, and took [\d.]+ seconds.*crowd most near/s);
  });
});

describe('large text', () => {
  it.each([[360, 740], [1280, 800]])('at 200%% on %d×%d nothing is cut off and the place can be solved', async (width, height) => {
    const page = await visit(site, { width, height, zoom: 2, book: { lang: 'hi' } });
    await solve(page, PLACES[0]!);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const go = (await page.locator('#go').boundingBox())!;
    expect(go.y + go.height).toBeLessThanOrEqual(height);
  });
});

describe('less motion, and no network', () => {
  it('keeps a solved place still when asked', async () => {
    const page = await visit(site);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await solve(page, PLACES[0]!);
    await page.waitForTimeout(500);
    const a = await page.locator('#view canvas').screenshot();
    await page.waitForTimeout(700);
    expect((await page.locator('#view canvas').screenshot()).equals(a)).toBe(true);
  });

  it('plays, and makes a blank page, with the network off', async () => {
    const page = await visit(site);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.context().setOffline(true);
    await page.reload();
    await idle(page);
    await solve(page, PLACES[0]!);
    await page.click('#open-places');
    await page.click('#blank-go');
    await page.getByRole('heading', { name: /Blank page/ }).waitFor();
    expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').length)).toBe(0);
    expect(page.errors).toEqual([]);
  });
});
