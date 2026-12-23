// A player with only the camera and the ruler. Can every law be found, and is it the only one that fits?
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fit, see } from '../src/core/fit.ts';
import { allLaws, lawName, same, type Law } from '../src/core/laws.ts';
import { PLACES } from '../src/core/places.ts';
import { CLOSE, leastThrown, pickProofs, PROBES } from '../src/core/proof.ts';
import { fly, gap } from '../src/core/sim.ts';

interface Job { name: string; law: Law; g: number; k: number }
const jobs: Job[] = [
  ...PLACES.map((p) => ({ name: p.id, law: p.law, g: p.g, k: p.k })),
  ...allLaws().map((law) => ({ name: lawName(law), law, g: 0, k: 0 })),
];
/** A law from the whole set may be played at any of these strengths: the first with a clear proof. */
const STRENGTHS = [[4.5, 0.7], [7, 0.9], [8.5, 1.1], [3, 0.6], [10, 1.3]] as const;

function solve({ name, law, g, k }: Job) {
  let proofs = g ? pickProofs(law, g, k) : null;
  for (const [tg, tk] of g ? [] : STRENGTHS) {
    [g, k] = [tg, law.motion === 'keeps' ? 0 : tk];
    proofs = pickProofs(law, g, k);
    if (proofs) break;
  }
  const shot = proofs?.[leastThrown(PROBES)].shot;
  const seen = see(law, g, k, PROBES);
  const real = shot ? fly(law, g, k, shot) : null;
  const ranked = allLaws().map((l) => {
    const f = fit(l, seen);
    return { law: l, ...f, off: shot && real ? gap(fly(l, f.g, f.k, shot), real) : NaN };
  }).sort((a, b) => a.error - b.error);
  const [first, second] = ranked;
  return {
    name,
    g,
    k,
    found: same(first!.law, law),
    error: +first!.error.toFixed(3),
    next: lawName(second!.law),
    nextError: +second!.error.toFixed(3),
    proof: shot ?? null,
    rightAtProof: +(ranked.find((r) => same(r.law, law))!.off).toFixed(3),
    nearestWrongAtProof: +Math.min(...ranked.filter((r) => !same(r.law, law)).map((r) => r.off)).toFixed(3),
  };
}

const N = 4;
if (isMainThread) {
  const t0 = Date.now();
  const results = (await Promise.all(Array.from({ length: N }, (_, i) => new Promise<ReturnType<typeof solve>[]>((ok, no) => {
    new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok).on('error', no);
  })))).flat();
  results.sort((a, b) => jobs.findIndex((j) => j.name === a.name) - jobs.findIndex((j) => j.name === b.name));
  const bad = results.filter((r) => !(r.found && r.proof && r.rightAtProof < CLOSE && r.nearestWrongAtProof > 2 * CLOSE));
  writeFileSync('results/laws.json', `${JSON.stringify({ throws: PROBES, problems: bad.length, places: results.slice(0, PLACES.length), laws: results.slice(PLACES.length) }, null, 1)}\n`);
  console.log(`${results.length - bad.length} of ${results.length} solved with a clear proof, ${Math.round((Date.now() - t0) / 1000)} s`);
  for (const r of bad) console.log(JSON.stringify(r));
} else parentPort!.postMessage(jobs.filter((_, i) => i % N === workerData).map(solve));
