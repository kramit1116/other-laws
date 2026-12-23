// node careless.mjs: people who throw little and at random. How often would a wrong law pass the proof, or the true one fail?
import { allLaws, pickProofs, pickProof, leastThrown, see, fit, fly, gap, CLOSE } from './core.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const random = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
if (isMainThread) {
  const parts = (await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok))))).flat();
  for (const how of ['fixed', 'least thrown']) for (const kind of ['one ball only', 'any balls']) for (const n of [1, 3, 5]) {
    const x = parts.filter((r) => r.how === how && r.kind === kind && r.n === n), wrong = x.reduce((a, r) => a + r.passed.length, 0);
    const which = {}; x.flatMap((r) => r.passed).forEach((p) => { which[p] = (which[p] ?? 0) + 1; });
    console.log(`${how.padEnd(13)} ${kind.padEnd(14)} ${n} throws: wrong laws that pass ${((100 * wrong) / (x.length * 35)).toFixed(1)}%, true law fails ${x.filter((r) => r.failed).length}/${x.length}; slots mistaken ${JSON.stringify(which)}`);
  }
} else {
  const out = [];
  allLaws().filter((_, i) => i % 4 === workerData).forEach((law, li) => {
    const g = 5, k = law.motion === 'keeps' ? 0 : 0.6, proofs = pickProofs(law, g, k), fixed = pickProof(law, g, k), r = random(100 + li * 7 + workerData);
    for (const kind of ['one ball only', 'any balls']) for (const n of [1, 3, 5]) for (let rep = 0; rep < 2; rep++) {
      const only = [1, 2, 4][Math.floor(r() * 3)];
      const shots = Array.from({ length: n }, () => ({ dx: Math.round(20 + r() * 70), dy: Math.round(20 + r() * 70), m: kind === 'any balls' ? [1, 2, 4][Math.floor(r() * 3)] : only })), seen = see(law, g, k, shots);
      const fits = allLaws().map((l) => ({ l, ...fit(l, seen) }));
      for (const how of ['fixed', 'least thrown']) {
        const shot = (how === 'fixed' ? fixed : proofs[leastThrown(shots)] ?? fixed).shot, real = fly(law, g, k, shot), passed = []; let failed = false;
        for (const f of fits) { const ok = gap(fly(f.l, f.g, f.k, shot), real) < CLOSE, same = Object.keys(law).filter((s) => f.l[s] !== law[s]); if (!same.length) failed = !ok; else if (ok) passed.push(same.join('+')); }
        out.push({ how, kind, n, passed, failed });
      }
    }
  });
  parentPort.postMessage(out);
}
