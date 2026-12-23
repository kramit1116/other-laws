// node beats.mjs: renders the two hums together, for a true law and a wrong one, and measures how much the loudness wobbles.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
import { WORLDS, HOME, fly, fit, see, PROBES, pickProof } from './core.js';
let pw; const require = createRequire(import.meta.url); try { pw = require('playwright'); } catch { pw = require(`${execSync('npm root -g').toString().trim()}/playwright`); }
const code = readFileSync(`${import.meta.dirname}/sound.js`, 'utf8').replaceAll('export ', ''), w = WORLDS[1], shot = pickProof(w.law, w.g, w.k).shot, seen = see(w.law, w.g, w.k, PROBES);
const real = fly(w.law, w.g, w.k, shot), b = await pw.chromium.launch(), p = await b.newPage();
for (const [name, law] of [['true law', w.law], ['home law', HOME]]) {
  const f = fit(law, seen), guess = fly(law, f.g, f.k, shot);
  const wobble = await p.evaluate(async ({ code, real, guess }) => {
    const hum = new Function(`${code};return hum`)(), ctx = new OfflineAudioContext(1, 22050 * 3, 22050); hum(ctx, real, 1 / 120); hum(ctx, guess, 1 / 120);
    const d = (await ctx.startRendering()).getChannelData(0), e = [], W = 882; const upto = Math.min(real.length, guess.length) / 120 * 22050;
    for (let i = 4000; i + W < Math.min(d.length, upto); i += W) { let s = 0; for (let j = 0; j < W; j++) s += d[i + j] ** 2; e.push(Math.sqrt(s / W)); }
    return Math.min(...e) / Math.max(...e);
  }, { code, real, guess });
  console.log(`${name}: quietest moment is ${(wobble * 100).toFixed(0)}% of the loudest`);
}
await b.close();
