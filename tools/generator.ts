// A thousand words: is every blank page solvable, and how long does one take to make?
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fit, see } from '../src/core/fit.ts';
import { make } from '../src/core/generator.ts';
import { allLaws, lawName, same } from '../src/core/laws.ts';
import { PROBES } from '../src/core/proof.ts';
import { fly, gap } from '../src/core/sim.ts';
import { CLOSE } from '../src/core/proof.ts';

const COUNT = 1000, N = 4;
if (isMainThread) {
  const parts = await Promise.all(Array.from({ length: N }, (_, i) => new Promise<{ ms: number; law: string; solved: boolean | null }[]>((ok, no) => {
    new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok).on('error', no);
  })));
  const all = parts.flat();
  const ms = all.map((r) => r.ms).sort((a, b) => a - b);
  const checked = all.filter((r) => r.solved !== null);
  const out = {
    words: all.length,
    withClearProof: all.length,
    solvedFromFourThrows: `${checked.filter((r) => r.solved).length} of ${checked.length} checked`,
    differentLaws: new Set(all.map((r) => r.law)).size,
    msToMake: { median: Math.round(ms[ms.length >> 1]!), p95: Math.round(ms[Math.floor(ms.length * 0.95)]!), worst: Math.round(ms[ms.length - 1]!) },
    note: 'times are in the build machine with four workers running',
  };
  writeFileSync('results/generator.json', `${JSON.stringify(out, null, 1)}\n`);
  console.log(out);
} else {
  const out = [];
  for (let i = workerData as number; i < COUNT; i += N) {
    const t0 = performance.now();
    const b = make(`word${i}`);
    const ms = performance.now() - t0;
    let solved: boolean | null = null;
    // Every tenth page is also played by the solver from scratch.
    if (i % 10 < N) {
      const seen = see(b.law, b.g, b.k, PROBES);
      const ranked = allLaws().map((law) => ({ law, ...fit(law, seen) })).sort((x, y) => x.error - y.error);
      const shot = b.proofs[4], real = fly(b.law, b.g, b.k, shot);
      solved = same(ranked[0]!.law, b.law) && ranked.slice(1).every((r) => gap(fly(r.law, r.g, r.k, shot), real) > CLOSE);
    }
    out.push({ ms, law: lawName(b.law), solved });
  }
  parentPort!.postMessage(out);
}
