// The physics and the laws. No drawing, no clock. Only + - * / so every machine gets the same bits.
export const DT = 1 / 120;
export const EVERY = 30; // a camera flash each 30 steps: 0.25 s
const H = 5; // the height over which a pull changes noticeably

// A law is one tile from each slot. The first tile of each slot is how it is at home.
export const SLOTS = {
  weight: ['same', 'heavy', 'light'], //      which ball is pulled harder
  place: ['even', 'thin', 'thick', 'far'], // how the pull changes from place to place
  motion: ['keeps', 'tires', 'curls'], //     what a moving thing does when left alone
};
export const HOME = { weight: 'same', place: 'even', motion: 'keeps' };

export const allLaws = () =>
  SLOTS.weight.flatMap((weight) => SLOTS.place.flatMap((place) => SLOTS.motion.map((motion) => ({ weight, place, motion }))));

const START = [2, 1];
export const WEAKEST = 0.35; // a world that tires or curls does so enough to be seen; less would be the same as home

/** Flies one ball. shot = { dx, dy, m }: the launch velocity in tenths of a unit a second, and the weight.
    Returns every nth position. g: strength of the pull. k: strength of the tiring or curling. */
export function fly(law, g, k, shot, { seconds = 7, dt = DT, nth = 1, stop = true } = {}) {
  const w = g * (law.weight === 'heavy' ? shot.m / 2 : law.weight === 'light' ? 2 / shot.m : 1);
  const tire = law.motion === 'tires' ? k : 0, curl = law.motion === 'curls' ? k : 0, place = law.place;
  const down = (x, y) => {
    const s = 1 + (y > 0 ? y : 0) / H;
    return w * (place === 'thin' ? 1 / (s * s) : place === 'thick' ? s : place === 'far' ? 0.4 + x / 10 : 1);
  };
  let [x, y] = START, u = shot.dx / 10, v = shot.dy / 10;
  const path = [[x, y]], h = dt / 2, n = Math.round(seconds / dt);
  for (let i = 1; i <= n; i++) {
    const a1 = -tire * u - curl * v, b1 = -down(x, y) - tire * v + curl * u;
    const u2 = u + a1 * h, v2 = v + b1 * h;
    const a2 = -tire * u2 - curl * v2, b2 = -down(x + u * h, y + v * h) - tire * v2 + curl * u2;
    const u3 = u + a2 * h, v3 = v + b2 * h;
    const a3 = -tire * u3 - curl * v3, b3 = -down(x + u2 * h, y + v2 * h) - tire * v3 + curl * u3;
    const u4 = u + a3 * dt, v4 = v + b3 * dt;
    const a4 = -tire * u4 - curl * v4, b4 = -down(x + u3 * dt, y + v3 * dt) - tire * v4 + curl * u4;
    x += (dt / 6) * (u + 2 * u2 + 2 * u3 + u4); y += (dt / 6) * (v + 2 * v2 + 2 * v3 + v4);
    u += (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4); v += (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    const out = stop && (y <= 0 || x < -2 || x > 30 || y > 24);
    if (i % nth === 0 || out) path.push([x, y]);
    if (out) break;
  }
  return path;
}

/** What the trail camera gives the player: flashes, read off a ruler with marks at every tenth. */
export const photo = (path) => path.filter((_, i) => i % EVERY === 0).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);

/** Mean square distance between a law's future and the photographs. */
function misfit(law, g, k, seen, enough) {
  let sum = 0, n = 0;
  for (const { dots } of seen) n += dots.length - 1;
  for (const { shot, dots } of seen) {
    const path = fly(law, g, k, shot, { seconds: (dots.length - 1) / 4, dt: 1 / 32, nth: 8, stop: false });
    for (let i = 1; i < dots.length; i++) sum += (path[i][0] - dots[i][0]) ** 2 + (path[i][1] - dots[i][1]) ** 2;
    if (sum / n > enough) return Infinity; // already worse than the best so far
  }
  return sum / Math.max(1, n);
}

/** Gives any law its best chance: the strengths that suit what the player has seen. */
export function fit(law, seen) {
  const two = law.motion !== 'keeps';
  let best = [Infinity, 4, 0];
  const attempt = (g, k) => { if (two && k < WEAKEST) return false; const e = misfit(law, g, k, seen, best[0]); if (e < best[0]) { best = [e, g, k]; return true; } return false; };
  for (let g = 0.5; g < 26; g *= 1.6) for (const k of two ? [WEAKEST, 0.6, 1, 1.5] : [0]) attempt(g, k);
  for (let s = 0.2; s > 0.001; ) {
    const [, g, k] = best;
    const better = [attempt(g * (1 + s), k), attempt(g / (1 + s), k), two && attempt(g, k * (1 + s)), two && attempt(g, k / (1 + s))].some(Boolean);
    if (!better) s /= 2;
  }
  return { error: Math.sqrt(best[0]), g: best[1], k: best[2] };
}

/** The widest gap between two futures while both are in the air. */
export function gap(a, b) {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) d = Math.max(d, Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]));
  return d;
}

export const CLOSE = 0.3; // the two lines count as one below this, about the width of the ball
export const WORLDS = [
  { id: 'terraces', law: { ...HOME, weight: 'heavy' }, g: 4.2, k: 0, open: ['weight'] },
  { id: 'chimneys', law: { ...HOME, place: 'thin' }, g: 7.5, k: 0, open: ['weight', 'place'] },
  { id: 'reeds', law: { ...HOME, motion: 'curls' }, g: 3.2, k: 0.85, open: ['weight', 'place', 'motion'] },
];

export const PROBES = [{ dx: 50, dy: 50, m: 2 }, { dx: 70, dy: 25, m: 1 }, { dx: 30, dy: 70, m: 4 }, { dx: 60, dy: 60, m: 1 }];
export const see = (law, g, k, shots) => shots.map((shot) => ({ shot, dots: photo(fly(law, g, k, shot)) }));
const FRAME = (p) => p.every(([x, y]) => x > 0 && x < 24.5 && y < 13);

/** Picks the throw that settles it: it stays in the picture, lands, and no other law comes near it. Among those, the most beautiful. */
export function pickProof(law, g, k, weights = [4, 1, 2]) {
  const seen = see(law, g, k, PROBES);
  const rivals = allLaws().filter((l) => Object.keys(SLOTS).some((s) => l[s] !== law[s])).map((l) => ({ l, ...fit(l, seen) }));
  const own = fit(law, seen);
  let best = null;
  for (const m of weights) for (let dx = -40; dx <= 100; dx += 10) for (let dy = 20; dy <= 110; dy += 10) {
    if (PROBES.some((p) => p.m === m && Math.hypot(p.dx - dx, p.dy - dy) < 20)) continue;
    const shot = { dx, dy, m }, path = fly(law, g, k, shot);
    if (!FRAME(path) || path.at(-1)[1] > 0 || path.length < 120) continue;
    // Decisive is a condition; beauty is the choice. A long line across the page, with a loop if this world has one.
    const wide = Math.max(...path.map((p) => p[0])) - Math.min(...path.map((p) => p[0]));
    let long = 0; for (let i = 6; i < path.length; i += 6) long += Math.hypot(path[i][0] - path[i - 6][0], path[i][1] - path[i - 6][1]);
    const beauty = Math.min(wide, 12) + long;
    if (best && best.clear && beauty <= best.beauty) continue;
    if (gap(fly(law, own.g, own.k, shot), path) > CLOSE / 2) continue; // too delicate: reading the ruler would spoil it
    let apart = Infinity;
    for (const r of rivals) { apart = Math.min(apart, gap(fly(r.l, r.g, r.k, shot), path)); if (apart < (best?.clear ? 3 * CLOSE : best?.apart ?? 0)) break; }
    const clear = apart >= 3 * CLOSE;
    if (!best || (clear && (!best.clear || beauty > best.beauty)) || (!best.clear && apart > best.apart)) best = { shot, apart, beauty, clear };
  }
  return best;
}

/** One proof for each ball. The game asks for the ball the player has thrown least, so a law about weight cannot pass unseen. */
export const pickProofs = (law, g, k) => Object.fromEntries([1, 2, 4].map((m) => [m, pickProof(law, g, k, [m])]));
export const leastThrown = (shots) => [4, 1, 2].sort((a, b) => shots.filter((s) => s.m === a).length - shots.filter((s) => s.m === b).length)[0];
