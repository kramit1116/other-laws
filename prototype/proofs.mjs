// node proofs.mjs: for every law, a proof throw that stays in the picture and that only the true law can pass.
import { WORLDS, SLOTS, allLaws, pickProof, fit, see, fly, gap, PROBES, CLOSE } from './core.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const jobs = [...WORLDS.map((w) => [w.id, w.law, w.g, w.k]), ...allLaws().flatMap((l) => [3.5, 6, 9].map((g) => [`${Object.values(l).join('+')} g${g}`, l, g, l.motion === 'keeps' ? 0 : 0.6]))];
if (isMainThread) {
  const all = (await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok))))).flat();
  const good = all.filter((r) => r.apart > 2 * CLOSE), weak = all.filter((r) => !(r.apart > 2 * CLOSE));
  all.filter((r) => WORLDS.some((w) => w.id === r.name)).forEach((r) => console.log(JSON.stringify(r)));
  console.log(`${good.length} of ${all.length} have a clear proof; without: ${weak.map((r) => `${r.name} ${r.apart?.toFixed(2)}`).join(', ')}`);
  console.log(`true law, only one throw seen: passes ${all.filter((r) => r.one < CLOSE).length}, fails ${all.filter((r) => r.one >= CLOSE).map((r) => `${r.name} ${r.one.toFixed(2)}`).join(', ')}`);
} else parentPort.postMessage(jobs.filter((_, i) => i % 4 === workerData).map(([name, l, g, k]) => {
  const p = pickProof(l, g, k); if (!p) return { name };
  const f = fit(l, see(l, g, k, PROBES.slice(0, 1)));
  return { name, ...p, one: gap(fly(l, f.g, f.k, p.shot), fly(l, g, k, p.shot)) };
}));
