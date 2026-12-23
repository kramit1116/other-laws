import { chromium, type Browser, type Page } from 'playwright';
import { expect } from 'vitest';
import { fresh, type Book } from '../../src/core/book.ts';
import type { Place } from '../../src/core/places.ts';
// @ts-expect-error a plain script shared with the tools
import { serve } from '../../tools/serve.mjs';

export interface Site { url: string; browser: Browser; close: () => Promise<void> }
export type Visit = Page & { errors: string[] };

export async function openSite(): Promise<Site> {
  const server = await serve();
  const browser = await chromium.launch();
  return { url: server.url as string, browser, close: async () => { await browser.close(); await server.close(); } };
}

export async function visit(site: Site, o: { query?: string; width?: number; height?: number; zoom?: number; book?: Partial<Book>; init?: string } = {}): Promise<Visit> {
  const context = await site.browser.newContext({ viewport: { width: o.width ?? 1280, height: o.height ?? 800 } });
  const book = JSON.stringify({ ...fresh(), lang: 'en', quiet: true, ...o.book });
  await context.addInitScript(`if (!sessionStorage.seeded) { localStorage.setItem('other-laws', ${JSON.stringify(book)}); sessionStorage.seeded = 1; }`);
  if (o.init) await context.addInitScript(o.init);
  const page = (await context.newPage()) as Visit;
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.stack ?? e.message));
  page.setDefaultTimeout(30000);
  await page.goto(`${site.url}?${o.query ?? 'speed=12'}`);
  if (o.zoom) await page.addStyleTag({ content: `html{font-size:${16 * o.zoom}px}` });
  await idle(page);
  return page;
}

export const idle = (page: Page) => page.waitForFunction(() => document.querySelector('#go') && document.querySelector('#go')!.getAttribute('aria-disabled') !== 'true');

const AIMS: [1 | 2 | 4, number, number][] = [[1, 0, 0], [4, 8, -6], [2, -10, 8], [1, 6, 6], [4, -6, 10], [2, 12, 0]];

export async function toss(page: Page, n: number) {
  const [m, dx, dy] = AIMS[n % AIMS.length]!;
  await page.check(`#ball-${m}`);
  const canvas = page.locator('#view canvas');
  await canvas.focus();
  for (let i = 0; i < Math.abs(dx); i++) await canvas.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  for (let i = 0; i < Math.abs(dy); i++) await canvas.press(dy > 0 ? 'ArrowUp' : 'ArrowDown');
  await page.click('#go');
  await idle(page);
}

/** Plays a place as a careful person would: throw three, say what the law is, throw more if asked to. */
export async function solve(page: Page, place: Place) {
  for (let n = 0; n < 3; n++) await toss(page, n);
  for (const slot of place.open) await page.check(`#${slot}-${place.law[slot]}`);
  for (let tries = 0; tries < 4; tries++) {
    await page.click('#prove');
    await idle(page);
    if (await page.locator('#next').count()) return;
    await toss(page, 3 + tries);
  }
  expect(await page.locator('.note').innerText()).toBe('solved');
}
