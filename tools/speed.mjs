// Frames a second with a proof running, and the time of one fit, on a CPU slowed four times. `node tools/speed.mjs`
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { serve } from './serve.mjs';

const site = await serve();
const browser = await chromium.launch();
const results = {};
// Each figure is taken several times over: one run can be a third off.
const RUNS = 7;
const spread = (all) => {
  const sorted = [...all].sort((x, y) => x - y);
  return { median: sorted[sorted.length >> 1], lowest: sorted[0], highest: sorted[sorted.length - 1] };
};
for (const slow of [1, 4]) {
  const runs = [];
  for (let run = 0; run < RUNS; run++) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(`localStorage.setItem('other-laws', JSON.stringify({ lang: 'en', quiet: true, pages: {} }))`);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await page.goto(site.url);
  const idle = () => page.waitForFunction(() => document.querySelector('#go') && !document.querySelector('#go').disabled, null, { timeout: 90000 });
  await idle();
  for (let n = 0; n < 3; n++) { await page.click('#go'); await idle(); }
  await page.check('#weight-light');
  // Time from the tap to the first picture of the future: one fit and one flight.
  const answer = await page.evaluate(() => new Promise((done) => {
    const t0 = performance.now();
    document.querySelector('#prove').click();
    requestAnimationFrame(() => done(performance.now() - t0));
  }));
  const fps = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else done((n * 1000) / (performance.now() - t0)); };
    requestAnimationFrame(tick);
  }));
  runs.push({ fps: Math.round(fps), ms: Math.round(answer) });
  await page.close();
  }
  results[`cpuSlowed${slow}x`] = { framesPerSecondWithProofRunning: spread(runs.map((r) => r.fps)), msFromTapToFuture: spread(runs.map((r) => r.ms)) };
}
// One fit alone, on the slowest law shape, from twelve trails (as many as the notebook keeps).
const dev = await createServer({ server: { port: 0 }, logLevel: 'silent' });
await dev.listen();
const page = await browser.newPage();
await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.goto(dev.resolvedUrls.local[0]);
results.oneFitOnCpuSlowed4x = await page.evaluate(async () => {
  const { fit, see } = await import('/src/core/fit.ts');
  const { allLaws } = await import('/src/core/laws.ts');
  const { PROBES } = await import('/src/core/proof.ts');
  const truth = { weight: 'same', place: 'thin', motion: 'curls', time: 'waves' };
  const seen = see(truth, 7, 0.9, [...PROBES, ...PROBES, ...PROBES]);
  const times = allLaws().filter((_, i) => i % 6 === 0).map((law) => { const t0 = performance.now(); fit(law, seen); return performance.now() - t0; }).sort((a, b) => a - b);
  return { medianMs: Math.round(times[times.length >> 1]), worstMs: Math.round(times[times.length - 1]), laws: times.length, trails: 12 };
});
await dev.close();
await browser.close();
await site.close();
writeFileSync('results/speed.json', `${JSON.stringify({ ...results, note: 'headless Chromium with software drawing on the build machine, 1440 x 900' }, null, 2)}\n`);

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(`${dir}/${f}`).isDirectory() ? walk(`${dir}/${f}`) : [`${dir}/${f}`]));
const files = walk('dist').sort().map((f) => ({ file: f.slice(5).replace(/-[\w-]{8}(?=\.\w+$)/, ''), bytes: statSync(f).size, gzip: gzipSync(readFileSync(f)).length }));
const bytes = files.reduce((n, f) => n + f.bytes, 0);
writeFileSync('results/weight.json', `${JSON.stringify({ budgetBytes: 500000, bytes, gzipBytes: files.reduce((n, f) => n + f.gzip, 0), files }, null, 2)}\n`);
console.log(results, bytes);
