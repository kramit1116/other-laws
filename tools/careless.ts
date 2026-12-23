// Players who throw little and at random: how often would a wrong law look right, or the true one miss?
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import proofs from '../src/core/proofs.json' with { type: 'json' };
import { HOME, same, SLOTS, type Law } from '../src/core/laws.ts';
import { PLACES, type Place } from '../src/core/places.ts';
import { begin, fill, prove, throwButton } from '../src/core/session.ts';
import { WEIGHTS, type Shot, type Weight } from '../src/core/sim.ts';

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const sentences = (p: Place): Law[] => p.open.reduce<Law[]>((all, slot) => all.flatMap((l) => SLOTS[slot].map((tile) => ({ ...l, [slot]: tile }))), [HOME]);
const N = 4, REPEATS = 6;

interface Tally { wrongTried: number; wrongAgreed: number; trueTried: number; trueAlmost: number }

function play(p: Place, throws: number, repeat: number): Tally {
  const r = random(1 + PLACES.indexOf(p) * 101 + throws * 7 + repeat * 1009);
  for (let i = 0; i < 10; i++) r();
  let s = begin(p);
  for (let i = 0; i < throws; i++) {
    const shot: Shot = { dx: Math.round(20 + r() * 70), dy: Math.round(20 + r() * 70), m: WEIGHTS[Math.floor(r() * 3)]! };
    s = throwButton(s, shot).session;
  }
  const kept = (proofs as unknown as Record<string, Record<Weight, Shot>>)[p.id]!;
  const t = { wrongTried: 0, wrongAgreed: 0, trueTried: 0, trueAlmost: 0 };
  for (const law of sentences(p)) {
    let mine = s;
    for (const slot of p.open) mine = fill(mine, slot, law[slot] as never);
    const { verdict } = prove(mine, kept);
    if (same(law, p.law)) { t.trueTried++; if (verdict !== 'right') t.trueAlmost++; }
    else { t.wrongTried++; if (verdict === 'agrees') t.wrongAgreed++; }
  }
  return t;
}

const jobs = [3, 5].flatMap((throws) => PLACES.flatMap((p) => Array.from({ length: REPEATS }, (_, repeat) => ({ throws, p, repeat }))));
if (isMainThread) {
  const all = (await Promise.all(Array.from({ length: N }, (_, i) => new Promise<(Tally & { throws: number })[]>((ok, no) => {
    new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok).on('error', no);
  })))).flat();
  const out = [3, 5].map((throws) => {
    const x = all.filter((t) => t.throws === throws);
    const sum = (k: keyof Tally) => x.reduce((n, t) => n + t[k], 0);
    return {
      throws,
      wrongLawsThatLookedRight: `${sum('wrongAgreed')} of ${sum('wrongTried')}`,
      trueLawAskedForOneMoreTrail: `${sum('trueAlmost')} of ${sum('trueTried')}`,
    };
  });
  writeFileSync('results/careless.json', `${JSON.stringify(out, null, 2)}\n`);
  console.log(out);
} else parentPort!.postMessage(jobs.filter((_, i) => i % N === workerData).map(({ throws, p, repeat }) => ({ throws, ...play(p, throws, repeat) })));
