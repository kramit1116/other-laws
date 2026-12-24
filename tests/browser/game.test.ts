import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { say, type Key } from '../../src/strings.ts';
import { PLACES } from '../../src/core/places.ts';
import { idle, openSite, solve, toss, visit, type Site } from './helpers.ts';

let site: Site;
beforeAll(async () => { site = await openSite(); });
afterAll(() => site.close());

describe('the whole game', () => {
  it('can be played from the first place to the ending', async () => {
    const page = await visit(site);
    for (const place of PLACES) {
      expect(await page.locator('h1').innerText()).not.toBe('');
      await solve(page, place);
      // The first says what they have done; each after it says something of its own; the last, the ending.
      const big = place.id === 'rooftop' ? 'This one is yours. You found it yourself.' : place.id === 'terraces' ? 'You worked out a law of nature.' : say(`law_${place.id}` as Key, 'en');
      await expect.poll(() => page.locator('.note b').innerText(), { timeout: 30000 }).toBe(big);
      if (place.id !== 'rooftop') { await page.click('#next'); await idle(page); }
    }
    expect(await page.locator('.note.ending').innerText()).toContain('Real air slows light things.');
    await page.click('#open-places');
    expect(await page.locator('.book article').count()).toBe(12);
    await page.fill('#title-reeds', 'the loop');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#copy')]);
    const text = readFileSync(await download.path(), 'utf8');
    expect(text).toContain('The reeds — the loop');
    expect(text).toContain('A thing left alone keeps turning.');
    await page.reload();
    await idle(page);
    await page.click('#open-places');
    expect(await page.inputValue('#title-reeds')).toBe('the loop');
    expect(page.errors).toEqual([]);
  }, 400000);
});

describe('a wrong idea', () => {
  it('shows both futures and asks a question, and never says wrong', async () => {
    const page = await visit(site);
    for (let n = 0; n < 3; n++) await toss(page, n);
    await page.check('#weight-light');
    await page.click('#prove');
    await idle(page);
    const note = await page.locator('.note').innerText();
    expect(note).toContain('Did every button make the same curve?');
    expect(note).toContain('parted after');
    expect(note.toLowerCase()).not.toContain('wrong');
    expect(await page.locator('#next').count()).toBe(0);
    // Change one tile and try again.
    await page.check('#weight-heavy');
    await page.click('#prove');
    await idle(page);
    expect(await page.locator('.note b').innerText()).toContain('law of nature');
  });

  it('will not draw before three throws, and says why', async () => {
    const page = await visit(site);
    await page.check('#weight-heavy');
    await page.click('#prove', { force: true });
    expect(await page.locator('.note').innerText()).toContain('three buttons');
  });
});

describe('pointer and instruments', () => {
  it('pulls from anywhere, and a tap throws nothing', async () => {
    const page = await visit(site, { width: 390, height: 780 });
    const box = (await page.locator('#view canvas').boundingBox())!;
    const x = box.x + 250, y = box.y + 100;
    await page.mouse.click(x, y);
    await idle(page);
    expect(await page.locator('.note').innerText()).toContain('Pull the button back');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y + 70, { steps: 4 });
    await page.mouse.up();
    await idle(page);
    expect(await page.locator('.note').innerText()).toContain('Let a few go');
  });

  it('measures with the thread and stops the slow clock', async () => {
    const page = await visit(site);
    await page.click('#open-places');
    await page.click('#place-stairwell');
    await toss(page, 0);
    await page.click('#thread');
    await page.selectOption('#thread-from', '0:0');
    await page.selectOption('#thread-to', '0:2');
    expect(await page.locator('.tools [role=status]').innerText()).toMatch(/Thread: \d+\.\d/);
    await page.click('#clock');
    await page.locator('#clock-slide').fill('60');
    expect(await page.locator('#clock-read').innerText()).toContain('0.50 seconds');
    await page.click('#hint');
    expect(await page.locator('.hint [role=status]').innerText()).toMatch(/\?$/);
    expect(page.errors).toEqual([]);
  });

  it('makes a blank page from a word, the same for everyone, and it can be solved', async () => {
    const page = await visit(site);
    await page.click('#open-places');
    await page.fill('#word', 'neem-12');
    await page.click('#blank-go');
    await page.getByRole('heading', { name: 'Blank page: neem-12' }).waitFor();
    await idle(page);
    const { make } = await import('../../src/core/generator.ts');
    const b = make('neem-12');
    await solve(page, { id: 'x', law: b.law, g: b.g, k: b.k, open: b.open });
    expect(page.errors).toEqual([]);
  });
});
