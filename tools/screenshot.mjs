// The README picture: the reeds solved, the loop in gold. Run after `npm run build`.
import { chromium } from 'playwright';
import { PLACES } from '../src/core/places.ts';
import { serve } from './serve.mjs';

const server = await serve();
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1200, height: 700 } });
await context.addInitScript(`localStorage.setItem('other-laws', JSON.stringify({ lang: 'en', quiet: true, away: true, pages: {} }))`);
const page = await context.newPage();
await page.goto(`${server.url}?speed=8`);
const idle = () => page.waitForFunction(() => document.querySelector('#go')?.getAttribute('aria-disabled') !== 'true', null, { timeout: 60000 });
await idle();
await page.click('#open-places');
await page.click('#place-reeds');
for (const [m, dx, dy] of [[1, 0, 0], [4, 8, -6], [2, -10, 8]]) {
  await idle();
  await page.check(`#ball-${m}`);
  const canvas = page.locator('#view canvas');
  await canvas.focus();
  for (let i = 0; i < Math.abs(dx); i++) await canvas.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  for (let i = 0; i < Math.abs(dy); i++) await canvas.press(dy > 0 ? 'ArrowUp' : 'ArrowDown');
  await page.click('#go');
}
await idle();
const place = PLACES.find((p) => p.id === 'reeds');
for (const slot of place.open) await page.check(`#${slot}-${place.law[slot]}`);
await page.click('#prove');
await page.locator('#next').waitFor({ timeout: 60000 });
await idle();
await page.waitForTimeout(1500);
await page.screenshot({ path: 'docs/screenshot.png' });
await browser.close();
await server.close();
