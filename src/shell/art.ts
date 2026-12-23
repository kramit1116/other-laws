// Coloured pencil on dark paper. Every place is hatched stroke by stroke from a seed, so it is the same each time.
// The design space is 1920 wide with the ground at y = 1000; the sky may run a long way above.
export const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

type Ctx = CanvasRenderingContext2D;
type Box = [number, number, number, number];
export interface Shape { path: (c: Ctx) => void; box: Box }

interface Stroke { angle?: number; gap?: number; width?: number; alpha?: number; seed?: number; edge?: boolean }

/** Fills a shape the way a hand does: many slanted strokes that nearly touch. */
export function pencil(c: Ctx, shape: Shape, colour: string, { angle = -0.9, gap = 5, width = 3.2, alpha = 0.55, seed = 7, edge = true }: Stroke = {}) {
  const r = random(seed);
  const [x0, y0, x1, y1] = shape.box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2;
  c.save();
  c.beginPath();
  shape.path(c);
  c.save();
  c.clip();
  c.strokeStyle = colour;
  c.lineCap = 'round';
  c.translate(cx, cy);
  c.rotate(angle);
  for (let y = -R; y < R; y += gap) {
    for (let x = -R; x < R; ) {
      const len = 60 + r() * 150;
      c.globalAlpha = alpha * (0.55 + r() * 0.45);
      c.lineWidth = width * (0.6 + r() * 0.7);
      c.beginPath();
      c.moveTo(x, y + r() * 4);
      c.quadraticCurveTo(x + len / 2, y + r() * 7 - 3, x + len, y + r() * 4);
      c.stroke();
      x += len * (0.8 + r() * 0.15);
    }
  }
  c.restore();
  if (edge) {
    c.globalAlpha = Math.min(1, alpha + 0.3);
    c.strokeStyle = colour;
    c.lineWidth = 3;
    c.beginPath();
    shape.path(c);
    c.stroke();
  }
  c.restore();
}

export const ridge = (pts: [number, number][]): Shape => ({
  path: (c) => {
    c.moveTo(pts[0]![0], 1200);
    pts.forEach(([x, y], i) => {
      if (!i) c.lineTo(x, y);
      else {
        const [a, b] = pts[i - 1]!;
        c.bezierCurveTo((a + x) / 2, b, (a + x) / 2, y, x, y);
      }
    });
    c.lineTo(pts[pts.length - 1]![0], 1200);
    c.closePath();
  },
  box: [pts[0]![0], Math.min(...pts.map((p) => p[1])), pts[pts.length - 1]![0], 1200],
});
export const quad = (...p: [number, number][]): Shape => ({
  path: (c) => { p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); },
  box: [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))],
});
export const box = (x: number, y: number, w: number, h: number, lean = 0): Shape => quad([x, y + h], [x + lean, y], [x + w - lean, y], [x + w, y + h]);
export const disc = (x: number, y: number, r: number): Shape => ({ path: (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }, box: [x - r, y - r, x + r, y + r] });
const ground = (colour: string, seed = 9, y = 1000): [Shape, string, Stroke] => [ridge([[-700, y], [2600, y]]), colour, { angle: 0.1, alpha: 0.65, seed }];

export function line(c: Ctx, colour: string, width: number, alpha: number, draw: () => void) {
  c.save();
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.globalAlpha = alpha;
  c.lineCap = 'round';
  c.beginPath();
  draw();
  c.stroke();
  c.restore();
}

function stars(c: Ctx, seed: number, n: number, low = 640) {
  const r = random(seed);
  c.save();
  c.fillStyle = '#e8e2cf';
  for (let i = 0; i < n; i++) {
    c.globalAlpha = 0.25 + r() * 0.45;
    c.beginPath();
    c.arc(r() * 1920, low - r() * 1600, 1 + r() * 2.2, 0, 7);
    c.fill();
  }
  c.restore();
}

function tree(c: Ctx, x: number, y: number, s: number, leaf = '#7fa65a') {
  pencil(c, box(x - 8 * s, y, 16 * s, 130 * s), '#8a5a3c', { gap: 4, alpha: 0.8 });
  pencil(c, disc(x, y - 30 * s, 62 * s), leaf, { gap: 4, alpha: 0.65, angle: 0.6 });
}

function pine(c: Ctx, x: number, y: number, s: number, lean: number) {
  pencil(c, quad([x - 7 * s, y], [x + lean * s - 3 * s, y - 190 * s], [x + lean * s + 3 * s, y - 190 * s], [x + 7 * s, y]), '#7a5238', { gap: 4, alpha: 0.8 });
  for (let i = 0; i < 3; i++) {
    const t = y - (70 + i * 55) * s, w = (80 - i * 18) * s, off = lean * s * (0.35 + i * 0.3);
    pencil(c, quad([x - w + off * 0.6, t], [x + off + lean * s * 0.3, t - 80 * s], [x + w + off, t]), '#3f7d68', { gap: 4, alpha: 0.7, seed: 50 + i });
  }
}

export interface Place {
  /** The paper behind everything. */
  paper: string;
  draw: (c: Ctx) => void;
  /** Once solved, the place stirs. `t` is in seconds; 0 with reduced motion. */
  alive: (c: Ctx, t: number) => void;
}

const sway = (t: number, i: number) => Math.sin(t * 1.3 + i) * 6;
function smoke(c: Ctx, x: number, y: number, t: number, i: number) {
  for (let j = 0; j < 4; j++) {
    const p = (t * 0.18 + j / 4 + i * 0.13) % 1;
    c.save();
    c.globalAlpha = 0.28 * (1 - p);
    c.fillStyle = '#d8d3c4';
    c.beginPath();
    c.arc(x + p * 60 + Math.sin(p * 9 + i) * 8, y - p * 150, 8 + p * 22, 0, 7);
    c.fill();
    c.restore();
  }
}
function lamp(c: Ctx, x: number, y: number, t: number) {
  c.save();
  c.globalAlpha = 0.8 + 0.15 * Math.sin(t * 2.1 + x);
  c.shadowColor = '#f7c25a';
  c.shadowBlur = 40;
  c.fillStyle = '#f7c25a';
  c.fillRect(x - 10, y - 14, 20, 28);
  c.restore();
}

const REEDS = (() => {
  const r = random(77);
  return Array.from({ length: 46 }, (_, i) => ({ x: i < 30 ? 1250 + r() * 700 : 420 + r() * 300, h: 160 + r() * 330, lean: 30 + r() * 60, w: 4 + r() * 3, col: ['#8fb36a', '#c9c46a', '#5f9468'][i % 3]!, head: i % 3 === 0 }));
})();
function reeds(c: Ctx, t: number) {
  REEDS.forEach((d, i) => {
    const tip = d.x - d.lean + (t ? sway(t, i) : 0);
    line(c, d.col, d.w, 0.75, () => { c.moveTo(d.x, 1010); c.quadraticCurveTo(d.x, 1010 - d.h * 0.6, tip, 1000 - d.h); });
    if (d.head) line(c, '#b5713f', 15, 0.75, () => { c.moveTo(tip, 1000 - d.h); c.lineTo(tip - 9, 950 - d.h); });
  });
}
const ripples = (c: Ctx, t: number, colour: string) => {
  [[1000, 700, 190], [1500, 820, 240], [700, 880, 150]].forEach(([x, y, w], j) => {
    for (let i = 0; i < 4; i++) {
      const s = ((i + (t * 0.25) + j * 0.3) % 4) / 4;
      line(c, colour, 3, 0.45 * (1 - s), () => c.ellipse(x!, y!, w! * (0.2 + s), w! * 0.16 * (0.2 + s), 0, i, 5.4 + i));
    }
  });
};

export const ART: Record<string, Place> = {
  terraces: {
    paper: '#1b2224',
    draw(c) {
      pencil(c, disc(1500, 230, 92), '#e8b04a', { alpha: 0.7, gap: 4 });
      pencil(c, ridge([[-700, 560], [-20, 640], [420, 470], [900, 660], [1400, 520], [1960, 640], [2600, 560]]), '#35545a', { alpha: 0.4, seed: 3 });
      pencil(c, ridge([[-700, 760], [500, 760], [1000, 860], [1500, 700], [2600, 760]]), '#3f6b5c', { angle: 0.35, alpha: 0.5, seed: 5 });
      for (let i = 0; i < 5; i++) { const y = 800 + i * 40; line(c, '#a8c686', 3, 0.5, () => { c.moveTo(1180 - i * 60, y + 30); c.quadraticCurveTo(1500, y - 40, 1960, y + 10); }); }
      pencil(c, box(1590, 640, 110, 100), '#c4604a', { gap: 4, alpha: 0.75 });
      pencil(c, quad([1570, 645], [1645, 570], [1722, 645]), '#d9c9a0', { gap: 4, alpha: 0.7, angle: 0.4 });
      tree(c, 640, 880, 1); tree(c, 760, 900, 0.7); tree(c, 1130, 890, 0.8);
      pencil(c, ...ground('#6f8f4e'));
    },
    alive(c, t) { lamp(c, 1645, 690, t); smoke(c, 1672, 590, t, 1); },
  },
  courtyard: {
    paper: '#221d24',
    draw(c) {
      stars(c, 12, 40, 300);
      pencil(c, box(-700, 420, 1020, 700), '#8a5a68', { alpha: 0.35, angle: 1.3, seed: 4 });
      pencil(c, box(1540, 360, 1060, 760), '#5f6d8a', { alpha: 0.38, angle: -1.3, seed: 5 });
      for (const [x, y] of [[80, 520], [210, 520], [80, 720], [1640, 460], [1800, 460], [1640, 680], [1800, 680]] as const) pencil(c, box(x, y, 70, 100), '#2d2630', { gap: 4, alpha: 0.9 });
      for (const [y, sag, seed] of [[520, 90, 1], [690, 70, 2]] as const) {
        line(c, '#cdbf9a', 3, 0.7, () => { c.moveTo(320, y); c.quadraticCurveTo(930, y + sag * 2, 1540, y - 40); });
        const r = random(seed * 31);
        for (let x = 430; x < 1450; x += 150 + r() * 70) {
          const t = (x - 320) / 1220, at = y + 4 * sag * t * (1 - t) - 40 * t * t;
          pencil(c, box(x, at, 60 + r() * 40, 60 + r() * 80, 4), ['#b56a7a', '#6f9aa0', '#b9a15e', '#7d8f5e'][Math.floor(r() * 4)]!, { gap: 4, alpha: 0.6, angle: 1.4, seed: x | 0 });
        }
      }
      pencil(c, ...ground('#7a5a50'));
    },
    alive(c, t) { lamp(c, 115, 570, t); lamp(c, 1675, 510, t); },
  },
  chimneys: {
    paper: '#1a1c29',
    draw(c) {
      pencil(c, disc(420, 210, 60), '#d9d6c6', { alpha: 0.7, gap: 4 });
      stars(c, 41, 110);
      pencil(c, ridge([[-700, 800], [600, 720], [1200, 820], [2600, 700]]), '#51415a', { alpha: 0.45, seed: 13 });
      ([[720, 420, 120, '#b0563f'], [905, 250, 96, '#c46a45'], [1240, 340, 140, '#a14d3d'], [1460, 160, 104, '#c46a45'], [1700, 470, 130, '#8d4338']] as const).forEach(([x, y, w, col], i) => {
        pencil(c, box(x, y, w, 760, 14), col, { angle: i % 2 ? 1.2 : -1.2, alpha: 0.6, seed: 20 + i });
        pencil(c, box(x - 8, y - 26, w + 16, 34), '#c9a46c', { angle: 0.1, gap: 4, alpha: 0.7, seed: 30 + i });
      });
      pencil(c, ...ground('#5a4a52'));
    },
    alive(c, t) { [[780, 390], [953, 220], [1310, 310], [1512, 130], [1765, 440]].forEach(([x, y], i) => { smoke(c, x!, y!, t, i); lamp(c, x!, y! + 140, t); }); },
  },
  pond: {
    paper: '#241f14',
    draw(c) {
      pencil(c, box(-700, -900, 3300, 2000), '#8a6a1c', { angle: 0.04, alpha: 0.22, gap: 7, seed: 2, edge: false });
      for (let i = 0; i < 6; i++) line(c, '#e0c060', 14, 0.1, () => { c.moveTo(200 + i * 300, -200); c.lineTo(20 + i * 320, 1000); });
      for (const [x, y, r, seed] of [[900, 985, 60, 1], [1010, 995, 38, 2], [1660, 975, 90, 3], [1540, 1000, 40, 4], [520, 1000, 30, 5]] as const) pencil(c, disc(x, y, r), '#8a8a62', { alpha: 0.6, gap: 4, seed });
      const r = random(8);
      for (let i = 0; i < 26; i++) {
        const x = i % 2 ? 1200 + r() * 700 : 320 + r() * 800, h = 120 + r() * 280;
        line(c, ['#6f8f3a', '#97a447', '#4f7a40'][i % 3]!, 9, 0.6, () => { c.moveTo(x, 1010); c.bezierCurveTo(x - 50, 1000 - h * 0.3, x + 50, 1000 - h * 0.6, x - 10, 1000 - h); });
      }
      pencil(c, ...ground('#b08a3c'));
    },
    alive(c, t) {
      for (let i = 0; i < 14; i++) {
        const p = (t * 0.12 + i * 0.137) % 1;
        line(c, '#f0dca0', 3, 0.6 * (1 - p), () => c.arc(300 + ((i * 397) % 1500) + Math.sin(p * 12) * 10, 960 - p * 700, 6 + (i % 3) * 3, 0, 7));
      }
    },
  },
  reeds: {
    paper: '#17232a',
    draw(c) {
      stars(c, 6, 50, 380);
      pencil(c, box(-700, 520, 3300, 600), '#1f5a66', { angle: 0.02, alpha: 0.5, seed: 4, edge: false });
      pencil(c, ridge([[-700, 560], [500, 500], [1100, 545], [2600, 480]]), '#234a4f', { alpha: 0.35, seed: 6, edge: false });
      reeds(c, 0);
      pencil(c, ...ground('#4d7a55'));
    },
    alive(c, t) { ripples(c, t, '#9adbd3'); for (let i = 0; i < 9; i++) { c.save(); c.shadowColor = '#e8f08a'; c.shadowBlur = 24; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i * 2); c.fillStyle = '#e8f08a'; c.beginPath(); c.arc(400 + ((i * 631) % 1400) + sway(t * 0.5, i) * 4, 620 + ((i * 271) % 300), 5, 0, 7); c.fill(); c.restore(); } },
  },
  pines: {
    paper: '#1a2126',
    draw(c) {
      pencil(c, disc(280, 190, 54), '#cfd8dc', { alpha: 0.6, gap: 4 });
      stars(c, 9, 40, 300);
      pencil(c, ridge([[-700, 420], [200, 520], [800, 640], [1400, 760], [2600, 850]]), '#38506a', { alpha: 0.38, seed: 3 });
      pencil(c, ridge([[-700, 700], [500, 760], [1100, 850], [2600, 920]]), '#2f5a52', { alpha: 0.45, seed: 11 });
      [[560, 880, 1], [700, 920, 0.75], [1150, 940, 0.9], [1430, 960, 1.15], [1580, 975, 0.8], [1800, 990, 1.3]].forEach(([x, y, s]) => pine(c, x!, y!, s!, 70));
      pencil(c, ...ground('#45705c'));
    },
    alive(c, t) { for (let i = 0; i < 12; i++) { const p = (t * 0.22 + i * 0.083) % 1; line(c, '#b9ccd4', 3, 0.45 * Math.sin(p * 3.14), () => { const y = 250 + ((i * 173) % 600); c.moveTo(p * 2100 - 150, y); c.quadraticCurveTo(p * 2100 - 60, y - 14, p * 2100, y + 4); }); } },
  },
  stairwell: {
    paper: '#211f1d',
    draw(c) {
      pencil(c, box(-700, -900, 3300, 1900), '#6b5c4a', { angle: 1.45, alpha: 0.2, gap: 8, seed: 2, edge: false });
      for (let i = 0; i < 11; i++) {
        const x = 700 + i * 105, y = 1000 - (i + 1) * 62;
        pencil(c, box(x, y, 110, 16), '#a98f68', { angle: 0.1, gap: 4, alpha: 0.6, seed: 40 + i });
        line(c, '#7a6a52', 5, 0.8, () => { c.moveTo(x + 55, y); c.lineTo(x + 55, y - 90); });
      }
      line(c, '#c08a5a', 9, 0.8, () => { c.moveTo(755, 848); c.lineTo(1805, 228); });
      for (const y of [150, 520]) { pencil(c, box(200, y, 150, 190), '#5c7a96', { gap: 4, alpha: 0.6, seed: y }); line(c, '#cdbf9a', 6, 0.7, () => { c.moveTo(275, y); c.lineTo(275, y + 190); c.moveTo(200, y + 95); c.lineTo(350, y + 95); }); }
      pencil(c, ...ground('#7b6a55'));
    },
    alive(c, t) { lamp(c, 560, 300, t); line(c, '#cdbf9a', 3, 0.7, () => { c.moveTo(560, -900); c.lineTo(560, 285); }); },
  },
  railway: {
    paper: '#22272a',
    draw(c) {
      pencil(c, box(500, 700, 330, 210), '#6d5a58', { alpha: 0.45, seed: 3 });
      pencil(c, box(850, 730, 300, 180), '#4f6b66', { alpha: 0.45, seed: 4 });
      pencil(c, box(1500, 690, 380, 220), '#71643f', { alpha: 0.45, seed: 5 });
      for (const x of [560, 760, 900, 1090, 1570, 1800]) pencil(c, disc(x, 930, 34), '#8d9295', { gap: 4, alpha: 0.6, seed: x });
      for (const x of [1300, 420]) { line(c, '#9aa0a3', 8, 0.7, () => { c.moveTo(x, 1000); c.lineTo(x, 520); c.moveTo(x - 46, 540); c.lineTo(x + 46, 540); }); pencil(c, disc(x + 46, 540, 18), '#b0564a', { gap: 3, alpha: 0.9 }); }
      for (let y = 420; y < 1000; y += 90) line(c, '#c8d0d2', 46, 0.06, () => { c.moveTo(-700, y); c.bezierCurveTo(400, y - 50, 1400, y + 60, 2600, y - 20); });
      pencil(c, ...ground('#5a5f62'));
      for (let x = -600; x < 2500; x += 70) line(c, '#8a6a4a', 10, 0.8, () => { c.moveTo(x, 1022); c.lineTo(x + 24, 1070); });
      line(c, '#b9c0c4', 5, 0.8, () => { c.moveTo(-700, 1028); c.lineTo(2600, 1028); c.moveTo(-700, 1062); c.lineTo(2600, 1062); });
    },
    alive(c, t) { lamp(c, 560, 790, t); lamp(c, 640, 790, t); smoke(c, 1600, 690, t, 2); },
  },
  clocktower: {
    paper: '#1d1b2b',
    draw(c) {
      stars(c, 21, 90);
      pencil(c, box(1340, 260, 250, 760, 10), '#7b5c74', { alpha: 0.5, angle: 1.3, seed: 8 });
      pencil(c, quad([1320, 265], [1465, 90], [1610, 265]), '#8d4a4a', { gap: 4, alpha: 0.7, seed: 9 });
      pencil(c, disc(1465, 390, 92), '#d9cfae', { gap: 4, alpha: 0.75, seed: 10 });
      line(c, '#2b2118', 8, 1, () => { c.moveTo(1465, 390); c.lineTo(1465, 320); c.moveTo(1465, 390); c.lineTo(1510, 420); });
      for (const [x, w, h] of [[500, 200, 200], [720, 160, 280], [1000, 240, 160], [1640, 220, 240]] as const) {
        pencil(c, box(x, 1000 - h, w, h), '#4a4568', { alpha: 0.5, seed: x });
        pencil(c, quad([x - 14, 1000 - h], [x + w / 2, 940 - h], [x + w + 14, 1000 - h]), '#6a4a5a', { gap: 4, alpha: 0.6, seed: x + 1 });
      }
      pencil(c, ...ground('#5c5470'));
    },
    alive(c, t) { line(c, '#8d4a4a', 6, 1, () => { c.moveTo(1465, 390); c.lineTo(1465 + Math.sin(t) * 70, 390 - Math.cos(t) * 70); }); [[600, 880], [800, 800], [1120, 920], [1750, 860]].forEach(([x, y]) => lamp(c, x!, y!, t)); },
  },
  harbour: {
    paper: '#14222c',
    draw(c) {
      stars(c, 31, 50, 420);
      pencil(c, box(-700, 720, 3300, 400), '#1d5670', { angle: 0.02, alpha: 0.55, seed: 4, edge: false });
      for (const [x, s, col] of [[800, 1, '#a0604a'], [1250, 0.75, '#6a8a5a'], [1620, 1.15, '#a08a4a']] as const) {
        pencil(c, quad([x - 110 * s, 850], [x + 110 * s, 850], [x + 70 * s, 910], [x - 70 * s, 910]), col, { gap: 4, alpha: 0.75, seed: x });
        line(c, '#cdbf9a', 5, 0.8, () => { c.moveTo(x, 850); c.lineTo(x, 850 - 280 * s); c.lineTo(x + 90 * s, 850 - 60 * s); c.lineTo(x, 850 - 60 * s); });
      }
      pencil(c, box(1810, 420, 80, 500, 14), '#b9b0a0', { alpha: 0.55, seed: 14 });
      pencil(c, box(1800, 390, 100, 40), '#a0504a', { gap: 4, alpha: 0.8 });
      pencil(c, ...ground('#5a6a72'));
    },
    alive(c, t) { ripples(c, t, '#8fb8d0'); lamp(c, 1850, 410, t); },
  },
  greenhouse: {
    paper: '#16241f',
    draw(c) {
      stars(c, 51, 40, 200);
      for (let x = 340; x <= 1900; x += 260) line(c, '#7fa898', 5, 0.35, () => { c.moveTo(x, 1000); c.lineTo(x, 260); c.quadraticCurveTo(x + 40, 130, x + 130, 110); });
      for (const y of [260, 520]) line(c, '#7fa898', 5, 0.35, () => { c.moveTo(340, y); c.lineTo(1900, y); });
      const r = random(5);
      for (let i = 0; i < 16; i++) {
        const x = 420 + r() * 1450, big = 30 + r() * 55;
        pencil(c, box(x - 26, 946, 52, 54, -8), '#9a5a42', { gap: 4, alpha: 0.75, seed: i });
        pencil(c, disc(x, 930 - big, big), ['#4f8a5a', '#7a9a4a', '#3f7a70'][i % 3]!, { gap: 4, alpha: 0.6, angle: r() * 3, seed: i + 60 });
        if (i % 4 === 0) pencil(c, disc(x + 10, 920 - big * 1.4, 13), '#c0607a', { gap: 3, alpha: 0.9 });
      }
      pencil(c, ...ground('#4a6a50'));
    },
    alive(c, t) { for (let i = 0; i < 5; i++) { const x = 500 + i * 300 + Math.sin(t * 0.7 + i) * 90, y = 560 + Math.sin(t * 1.1 + i * 2) * 140, w = 14 * Math.abs(Math.sin(t * 9 + i)) + 4; c.save(); c.globalAlpha = 0.85; c.fillStyle = '#d99ab0'; c.beginPath(); c.ellipse(x - w / 2, y, w, 10, -0.5, 0, 7); c.ellipse(x + w / 2, y, w, 10, 0.5, 0, 7); c.fill(); c.restore(); } },
  },
  rooftop: {
    paper: '#1d2430',
    draw(c) {
      pencil(c, disc(1650, 200, 70), '#d9d6c6', { alpha: 0.6, gap: 4 });
      stars(c, 61, 70);
      pencil(c, ridge([[-700, 800], [300, 760], [420, 820], [900, 790], [1100, 860], [1600, 780], [2600, 830]]), '#3f4a6a', { alpha: 0.45, seed: 13 });
      for (const x of [1500, 1640]) line(c, '#8a8478', 9, 0.8, () => { c.moveTo(x, 1000); c.lineTo(x, 780); });
      pencil(c, box(1460, 640, 220, 150, 8), '#54706a', { alpha: 0.65, seed: 15 });
      pencil(c, box(1450, 620, 240, 30), '#7a8a80', { gap: 4, alpha: 0.7 });
      line(c, '#cdbf9a', 3, 0.6, () => { c.moveTo(340, 700); c.quadraticCurveTo(700, 830, 1090, 690); });
      for (let x = 430; x < 1000; x += 130) pencil(c, box(x, 738 + Math.sin(x) * 20, 74, 90, 5), ['#a86a6a', '#6a8aa8', '#a89a5a'][(x / 130 | 0) % 3]!, { gap: 4, alpha: 0.6, seed: x });
      pencil(c, ...ground('#8a6a5a'));
      for (let x = -600; x < 2500; x += 120) line(c, '#5a4438', 4, 0.6, () => { c.moveTo(x, 1006); c.lineTo(x - 30, 1080); });
    },
    alive(c, t) {
      ([[520, 300, '#c46a6a'], [1150, 180, '#7aa86a'], [1380, 420, '#b9a04a']] as const).forEach(([x, y, col], i) => {
        const dx = sway(t, i) * 3, dy = sway(t * 1.7, i) * 2;
        line(c, '#cdbf9a', 2, 0.45, () => { c.moveTo(x + dx, y + dy + 46); c.quadraticCurveTo(x - 80, y + 260, x - 130 + i * 70, 1000); });
        pencil(c, quad([x + dx, y + dy - 46], [x + dx + 34, y + dy], [x + dx, y + dy + 46], [x + dx - 34, y + dy]), col, { gap: 4, alpha: 0.85, seed: i });
      });
      pencil(c, disc(1000, 978, 20), '#a8382c', { gap: 3, alpha: 0.95 });
      line(c, '#e8d6b0', 2, 0.9, () => c.arc(1000, 978, 20, -1.2, 1.2));
    },
  },
};

/** A blank page's place is mixed from parts, by its seed. */
export function blankPlace(seed: number): Place {
  const r = random((seed % 2147483646) + 1);
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]!;
  const paper = pick(['#1b2224', '#221d24', '#1a1c29', '#17232a', '#241f14', '#16241f']);
  const far = pick(['#35545a', '#51415a', '#38506a', '#5a4a3a', '#2f5a52']);
  const near = pick(['#6f8f4e', '#7a5a50', '#5a6a72', '#8a6a3c', '#4a6a50']);
  const kind = pick(['trees', 'pines', 'chimneys', 'boats', 'stones']);
  const items = Array.from({ length: 6 }, (_, i) => ({ x: 480 + i * 240 + r() * 120, s: 0.6 + r() * 0.6, c: pick(['#8a5a68', '#5f6d8a', '#7d8f5e', '#a08a4a', '#9a5a42']) }));
  const hills: [number, number][] = [[-700, 700], [200 + r() * 200, 560 + r() * 200], [800 + r() * 200, 650 + r() * 200], [1400 + r() * 200, 540 + r() * 220], [2600, 700]];
  const moon: [number, number, number] = [300 + r() * 1400, 140 + r() * 200, 44 + r() * 50];
  return {
    paper,
    draw(c) {
      pencil(c, disc(...moon), pick(['#e8b04a', '#d9d6c6', '#c97a5a']), { alpha: 0.65, gap: 4 });
      stars(c, seed % 999 + 1, 50, 450);
      pencil(c, ridge(hills), far, { alpha: 0.42, seed: 3 });
      items.forEach(({ x, s, c: col }, i) => {
        if (kind === 'trees') tree(c, x, 1000 - 130 * s, s, col);
        else if (kind === 'pines') pine(c, x, 995, s, (seed % 2 ? 40 : -20));
        else if (kind === 'chimneys') pencil(c, box(x, 1000 - 420 * s, 70 * s, 420 * s, 8), col, { alpha: 0.6, seed: i });
        else if (kind === 'boats') { pencil(c, quad([x - 90 * s, 940], [x + 90 * s, 940], [x + 60 * s, 1000], [x - 60 * s, 1000]), col, { gap: 4, alpha: 0.75, seed: i }); line(c, '#cdbf9a', 5, 0.8, () => { c.moveTo(x, 940); c.lineTo(x, 940 - 230 * s); c.lineTo(x + 70 * s, 890); }); }
        else pencil(c, disc(x, 1000 - 30 * s, 60 * s), col, { gap: 4, alpha: 0.65, seed: i });
      });
      pencil(c, ...ground(near));
    },
    alive(c, t) { items.forEach(({ x }, i) => { if (i % 2) lamp(c, x, 960, t); }); smoke(c, items[0]!.x, 700, t, seed % 5); },
  };
}
