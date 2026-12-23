// node solve.mjs: a player with only the photographs. Can the law be found, and is it the only one that fits?
import { WORLDS, SLOTS, HOME, allLaws, fly, photo, fit, gap, CLOSE, pickProof } from './core.js';
const tries = [{ dx: 50, dy: 50, m: 2 }, { dx: 70, dy: 25, m: 1 }, { dx: 30, dy: 70, m: 4 }, { dx: 60, dy: 60, m: 1 }];
const name = (l) => Object.keys(SLOTS).map((s) => l[s]).join('+');
let bad = 0;
const check = (label, truth, g, k, open, proof) => {
  const seen = tries.map((shot) => ({ shot, dots: photo(fly(truth, g, k, shot)) }));
  const real = fly(truth, g, k, proof);
  const rank = allLaws().filter((l) => Object.keys(SLOTS).every((s) => open.includes(s) || l[s] === HOME[s]))
    .map((l) => { const f = fit(l, seen); return { l, ...f, off: gap(fly(l, f.g, f.k, proof), real) }; }).sort((a, b) => a.error - b.error);
  const wrong = Math.min(...rank.slice(1).map((r) => r.off));
  const ok = name(rank[0].l) === name(truth) && rank[0].off < CLOSE && wrong > CLOSE;
  if (!ok) bad++;
  console.log(`${ok ? 'ok ' : 'BAD'} ${label.padEnd(20)} found ${name(rank[0].l).padEnd(18)} error ${rank[0].error.toFixed(3)}, next ${name(rank[1].l)} ${rank[1].error.toFixed(3)}; at the proof: right ${rank[0].off.toFixed(2)}, nearest wrong ${wrong.toFixed(2)}`);
};
// exact solution, at home
const t0 = performance.now(); for (let i = 0; i < 20; i++) fit(allLaws()[i], tries.map((shot) => ({ shot, dots: photo(fly(WORLDS[2].law, 3.2, 0.85, shot)) })));
console.log(`one fit takes ${((performance.now() - t0) / 20).toFixed(0)} ms`);
const p = fly(HOME, 9.8, 0, { dx: 60, dy: 90, m: 2 }), t = (p.length - 1) / 120, end = p.at(-1);
console.log(`exact parabola: off by ${Math.hypot(end[0] - (2 + 6 * t), end[1] - (1 + 9 * t - 4.9 * t * t)).toExponential(1)}`);
for (const w of WORLDS) check(w.id, w.law, w.g, w.k, w.open, pickProof(w.law, w.g, w.k).shot);
for (const l of allLaws()) check(name(l), l, 5, l.motion === 'keeps' ? 0 : 0.6, Object.keys(SLOTS), pickProof(l, 5, l.motion === 'keeps' ? 0 : 0.6).shot);
console.log(bad ? `${bad} problems` : 'every law can be found');
