// The edge of the page is one of the player's instruments: its marks must stand where the world's numbers are.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openSite, visit, type Site } from './helpers.ts';

let site: Site;
beforeAll(async () => { site = await openSite(); });
afterAll(() => site.close());

describe('the ruler', () => {
  // The second window is much taller than the page, so the extra height becomes sky.
  it.each([[1440, 900], [390, 780]])('stands at 0 and 20 along the ground and 10 up the side, at %sx%s', async (width, height) => {
    const page = await visit(site, { width, height });
    const marks = await page.locator('#view canvas').evaluate((el) => {
      const canvas = el as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
      const { width: w, height: h } = canvas;
      const s = Math.min(w / 1920, h / 1080), ox = (w - 1920 * s) / 2, oy = h - 1080 * s;
      // The brightest pixel within a few of a point given in the page's own units.
      const light = (x: number, y: number) => {
        const d = ctx.getImageData(Math.round(ox + x * s) - 2, Math.round(oy + y * s) - 2, 5, 5).data;
        let most = 0;
        for (let i = 0; i < d.length; i += 4) most = Math.max(most, (d[i]! + d[i + 1]! + d[i + 2]!) / 3);
        return most;
      };
      const X = (x: number) => x * 74 + 40, Y = (y: number) => 1000 - y * 74;
      return { zero: light(X(0), 1018), twenty: light(X(20), 1018), ten: light(14, Y(10)), between: light(14, Y(10.5)) };
    });
    expect(marks.zero).toBeGreaterThan(120);
    expect(marks.twenty).toBeGreaterThan(120);
    expect(marks.ten).toBeGreaterThan(marks.between + 30);
  });
});
