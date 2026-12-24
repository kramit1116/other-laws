// The changes the review asked for so that noticing is easier and the ending is one.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PLACES } from '../../src/core/places.ts';
import { idle, openSite, toss, visit, type Site, type Visit } from './helpers.ts';

let site: Site;
beforeAll(async () => { site = await openSite(); });
afterAll(() => site.close());

const three = async (page: Visit) => { for (let n = 0; n < 3; n++) await toss(page, n); };
const open = async (page: Visit, id: string) => { await page.click('#open-places'); await page.click(`#place-${id}`); await idle(page); };

describe('noticing and comparing', () => {
  it('makes the same throw again with another button, in one tap', async () => {
    const page = await visit(site);
    await toss(page, 0);
    expect(await page.locator('#twin').innerText()).toBe('Same throw, heavy button');
    await page.click('#twin');
    await idle(page);
    expect(await page.locator('#ball-4').isChecked()).toBe(true);
    expect(await page.locator('#twin').innerText()).toBe('Same throw, middle button');
    expect(page.errors).toEqual([]);
  });

  it('lays a law that missed over their own trails, and takes it off again', async () => {
    const page = await visit(site);
    await three(page);
    await page.check('#weight-light');
    await page.click('#prove');
    await idle(page);
    await page.click('#lay');
    expect(await page.locator('#lay').getAttribute('aria-pressed')).toBe('true');
    await page.click('#lay');
    expect(await page.locator('#lay').getAttribute('aria-pressed')).toBe('false');
    expect(page.errors).toEqual([]);
  });

  it('lets a tap finish a flight', async () => {
    const page = await visit(site, { query: 'speed=1' });
    await page.locator('#view canvas').focus();
    await page.keyboard.press('Enter');
    const t0 = Date.now();
    await page.locator('#view canvas').click({ position: { x: 60, y: 60 } });
    await idle(page);
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(await page.locator('.note').innerText()).toContain('It reached');
  });

  it('shows a newcomer the pull after a quiet while', async () => {
    const page = await visit(site);
    await page.locator('#view canvas[data-ghost]').waitFor();
    expect(page.errors).toEqual([]);
  });
});

describe('the notebook page', () => {
  it('folds an answered gap to one line once they move on, where there are many', async () => {
    const page = await visit(site);
    await open(page, 'greenhouse');
    await page.check('#weight-same');
    await page.check('#place-thin');
    expect(await page.locator('#weight-same').count()).toBe(0);
    expect(await page.locator('#gap-weight').innerText()).toContain('every button alike');
    await page.click('#gap-weight');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('weight-same');
  });

  it('is one column on a tablet held upright', async () => {
    const page = await visit(site, { width: 820, height: 1180 });
    expect(await page.locator('main.stack').count()).toBe(1);
    expect((await page.locator('#view canvas').boundingBox())!.height).toBeGreaterThan(400);
  });
});

describe('the last page', () => {
  it('lights the city before the words, and a tap may end the wait', async () => {
    const pages = Object.fromEntries(PLACES.filter((p) => p.id !== 'rooftop').map((p) => [p.id, { law: p.law, title: '' }]));
    const page = await visit(site, { book: { pages }, query: 'speed=4' });
    await open(page, 'rooftop');
    await three(page);
    for (const [slot, tile] of [['weight', 'same'], ['place', 'even'], ['motion', 'keeps'], ['time', 'always']]) await page.check(`#${slot}-${tile}`);
    await page.click('#prove');
    await page.locator('.note b', { hasText: 'law of nature' }).waitFor();
    expect(await page.locator('.note.ending').count()).toBe(0);
    await page.waitForTimeout(700);
    await page.locator('#view canvas').click({ position: { x: 60, y: 60 } });
    await page.locator('.note.ending').waitFor({ timeout: 3000 });
    expect(page.errors).toEqual([]);
  });
});
