// Coloured pencil on dark paper. Every place is hatched stroke by stroke from a seed.
export const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Fills a shape the way a hand does: many slanted strokes that nearly touch. */
export function pencil(c, shape, colour, { angle = -0.9, gap = 5, width = 3.2, alpha = 0.55, seed = 7, edge = true } = {}) {
  const r = random(seed);
  c.save(); c.beginPath(); shape(c); c.save(); c.clip();
  c.strokeStyle = colour; c.lineCap = 'round';
  const R = 2600; c.translate(960, 540); c.rotate(angle);
  for (let y = -R / 2; y < R / 2; y += gap) {
    for (let x = -R / 2; x < R / 2; ) {
      const len = 60 + r() * 150;
      c.globalAlpha = alpha * (0.55 + r() * 0.45); c.lineWidth = width * (0.6 + r() * 0.7);
      c.beginPath(); c.moveTo(x, y + r() * 4); c.quadraticCurveTo(x + len / 2, y + r() * 7 - 3, x + len, y + r() * 4); c.stroke();
      x += len * (0.8 + r() * 0.15);
    }
  }
  c.restore();
  if (edge) { c.globalAlpha = Math.min(1, alpha + 0.3); c.strokeStyle = colour; c.lineWidth = 3; c.beginPath(); shape(c); c.stroke(); }
  c.restore();
}

const ridge = (pts) => (c) => { c.moveTo(-20, 1120); pts.forEach(([x, y], i) => { if (!i) c.lineTo(x, y); else { const [a, b] = pts[i - 1]; c.bezierCurveTo((a + x) / 2, b, (a + x) / 2, y, x, y); } }); c.lineTo(1960, 1120); c.closePath(); };
const box = (x, y, w, h, lean = 0) => (c) => { c.moveTo(x, y + h); c.lineTo(x + lean, y); c.lineTo(x + w - lean, y); c.lineTo(x + w, y + h); c.closePath(); };
const disc = (x, y, r) => (c) => c.arc(x, y, r, 0, 7);

// The canvas is 1920 x 1080; the ground line, y = 0, is at 1000.
export const PLACES = {
  terraces(c) {
    pencil(c, disc(1500, 230, 92), '#e8b04a', { alpha: 0.7, gap: 4 });
    pencil(c, ridge([[-20, 640], [420, 470], [900, 660], [1400, 520], [1960, 640]]), '#35545a', { alpha: 0.4, seed: 3 });
    pencil(c, ridge([[-20, 820], [500, 760], [1000, 860], [1500, 700], [1960, 760]]), '#3f6b5c', { angle: 0.35, alpha: 0.5, seed: 5 });
    for (let i = 0; i < 5; i++) { const y = 800 + i * 40; c.save(); c.strokeStyle = '#a8c686'; c.globalAlpha = 0.5; c.lineWidth = 3; c.beginPath(); c.moveTo(1180 - i * 60, y + 30); c.quadraticCurveTo(1500, y - 40, 1960, y + 10); c.stroke(); c.restore(); }
    pencil(c, box(1590, 640, 110, 100), '#d9694a', { gap: 4, alpha: 0.75 }); pencil(c, (k) => { k.moveTo(1570, 645); k.lineTo(1645, 570); k.lineTo(1722, 645); k.closePath(); }, '#e9d8b0', { gap: 4, alpha: 0.7, angle: 0.4 });
    tree(c, 640, 880, 1); tree(c, 760, 900, 0.7); tree(c, 1130, 890, 0.8);
    pencil(c, ridge([[-20, 1000], [1960, 1000]]), '#6f8f4e', { angle: 0.1, alpha: 0.6, seed: 9 });
  },
  chimneys(c) {
    pencil(c, disc(420, 210, 60), '#f1ead8', { alpha: 0.75, gap: 4 });
    const r = random(41); c.fillStyle = '#f1ead8'; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.3 + r() * 0.5; c.beginPath(); c.arc(r() * 1920, r() * 640, 1 + r() * 2.2, 0, 7); c.fill(); } c.globalAlpha = 1;
    pencil(c, ridge([[-20, 800], [600, 720], [1200, 820], [1960, 700]]), '#51415a', { alpha: 0.45, seed: 13 });
    [[720, 420, 120, '#b0563f'], [905, 250, 96, '#c46a45'], [1240, 340, 140, '#a14d3d'], [1460, 160, 104, '#c46a45'], [1700, 470, 130, '#8d4338']].forEach(([x, y, w, col], i) => {
      pencil(c, box(x, y, w, 760, 14), col, { angle: i % 2 ? 1.2 : -1.2, alpha: 0.62, seed: 20 + i });
      pencil(c, box(x - 8, y - 26, w + 16, 34), '#ecc07c', { angle: 0.1, gap: 4, alpha: 0.7, seed: 30 + i });
      pencil(c, box(x + w / 2 - 14, y + 90, 28, 44), '#ffd873', { gap: 3, alpha: 0.9 });
    });
    pencil(c, ridge([[-20, 1000], [1960, 1000]]), '#5a4a52', { angle: 0.1, alpha: 0.7, seed: 9 });
  },
  reeds(c) {
    pencil(c, box(-30, 520, 1980, 600), '#1f5a66', { angle: 0.02, alpha: 0.5, seed: 4, edge: false });
    pencil(c, ridge([[-20, 560], [500, 500], [1100, 545], [1960, 480]]), '#234a4f', { alpha: 0.35, seed: 6, edge: false });
    for (const [x, y, w] of [[1000, 700, 190], [1500, 820, 240], [700, 880, 150]]) for (let i = 0; i < 4; i++) { c.save(); c.globalAlpha = 0.45; c.strokeStyle = '#9adbd3'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, w * (1 - i * 0.22), w * 0.16 * (1 - i * 0.22), 0, i, 5.4 + i); c.stroke(); c.restore(); }
    const r = random(77);
    for (let i = 0; i < 46; i++) { const x = i < 30 ? 1250 + r() * 700 : 420 + r() * 300, h = 160 + r() * 330, lean = 30 + r() * 60; c.save(); c.globalAlpha = 0.75; c.strokeStyle = ['#8fb36a', '#c9c46a', '#5f9468'][i % 3]; c.lineWidth = 4 + r() * 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 1010); c.quadraticCurveTo(x, 1010 - h * 0.6, x - lean, 1000 - h); c.stroke(); if (i % 3 === 0) { c.strokeStyle = '#b5713f'; c.lineWidth = 15; c.beginPath(); c.moveTo(x - lean, 1000 - h); c.lineTo(x - lean - 9, 950 - h); c.stroke(); } c.restore(); }
    pencil(c, ridge([[-20, 1000], [1960, 1000]]), '#4d7a55', { angle: 0.1, alpha: 0.65, seed: 9 });
  },
};
function tree(c, x, y, s) { pencil(c, box(x - 8 * s, y, 16 * s, 130 * s), '#8a5a3c', { gap: 4, alpha: 0.8 }); pencil(c, disc(x, y - 30 * s, 62 * s), '#7fa65a', { gap: 4, alpha: 0.65, angle: 0.6 }); }
