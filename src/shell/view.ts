// Draws the place and everything that moves in it. It knows nothing about laws.
import { DT, EVERY, START, type Point, type Shot, type Weight } from '../core/sim.ts';
import { distance } from '../core/sim.ts';
import type { Place } from './art.ts';

const EMBER = '#ff8a5c', MINE = '#8fd8e0', GOLD = '#ffd873', CHALK = '#f1ead8';
export const X = (x: number) => x * 74 + 40;
export const Y = (y: number) => 1000 - y * 74; // the page is about 25 by 13 units
const RADIUS: Record<Weight, number> = { 1: 12, 2: 16, 4: 21 };
export const reach = 1.1; // design units of band pulled for each unit of launch

export interface Trail { path: Point[]; m: Weight }
export interface Scene {
  trails: Trail[];
  /** The button on the twig, waiting. */
  held: (Shot & { show: boolean }) | null;
  flying: { path: Point[]; at: number; m: Weight } | null;
  proof: { guess: Point[]; real: Point[]; drawn: number; at: number; m: Weight; done: 'right' | 'parted' | null; widest: number; glow: number } | null;
  thread: { from: Point | null; to: Point | null };
  clock: Point | null;
  /** Seconds since the place was solved, or null. */
  alive: number | null;
  /** The player's law drawn over the throws they have already seen. */
  laid: Point[][] | null;
  /** From 0 to 1: a hand showing, once, how the twig is pulled. */
  ghost: number | null;
  /** The last page: seconds since it began, and every law they found, as a golden line. */
  finale: { t: number; paths: Point[][] } | null;
}

export class View {
  private back = document.createElement('canvas');
  private s = 1;
  /** On a small screen the buttons and lines are drawn larger than life, so they can be seen. */
  private big = 1;
  private ox = 0;
  private oy = 0;
  private c: CanvasRenderingContext2D;
  private marks = document.createElement('canvas');
  /** How far the place is dimmed, so that the lights in front of it can be followed. */
  private dim = 0;
  private dimAt = 0;
  private place!: Place;
  constructor(readonly canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
  }

  setPlace(place: Place) {
    this.place = place;
    this.paint();
  }

  /** Fits the canvas to its box. The page is as wide as the box allows; extra height becomes sky. */
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (w === this.canvas.width && h === this.canvas.height) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    if (this.place) this.paint();
    return true;
  }

  private paint() {
    const { width: w, height: h } = this.canvas;
    this.s = Math.min(w / 1920, h / 1080);
    this.big = Math.max(1, Math.min(1.9, 0.42 / (this.s * (this.canvas.clientWidth / w || 1))));
    this.ox = (w - 1920 * this.s) / 2;
    this.oy = h - 1080 * this.s;
    this.back.width = w;
    this.back.height = h;
    const b = this.back.getContext('2d')!;
    b.fillStyle = this.place.paper;
    b.fillRect(0, 0, w, h);
    b.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    this.place.draw(b);
    b.setTransform(1, 0, 0, 1, 0, 0);
    // A picture wider than the page: its ground, water and hills carry on, mirrored, to the edges.
    // The sky is left alone, or there would be two moons.
    const side = Math.ceil(this.ox);
    const low = Math.max(0, Math.floor(this.oy + 500 * this.s));
    if (side > 0) {
      for (const edge of [side, w - side]) {
        b.save();
        b.translate(2 * edge, 0);
        b.scale(-1, 1);
        const from = edge === side ? side : w - 2 * side;
        b.drawImage(this.back, from, low, side, h - low, from, low, side, h - low);
        b.restore();
      }
    }
    // The ruler is kept apart, so that dimming the place never dims it.
    this.marks.width = w;
    this.marks.height = h;
    const r = this.marks.getContext('2d')!;
    r.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    this.ruler(r);
  }

  /** The edge of the page is a ruler. Its lettering keeps a readable size on a small screen. */
  private ruler(b: CanvasRenderingContext2D) {
    const px = Math.min(56, Math.max(24, (13 * (this.canvas.width / Math.max(1, this.canvas.clientWidth))) / this.s));
    const every = px > 36 ? 10 : 5;
    b.strokeStyle = b.fillStyle = CHALK;
    // Never thinner than a pixel of the screen, or a small phone shows only a ghost of it.
    b.lineWidth = Math.max(2, this.canvas.width / Math.max(1, this.canvas.clientWidth) / this.s);
    b.font = `${px}px Kalam, cursive`;
    b.globalAlpha = 0.85;
    b.textAlign = 'center';
    for (let i = 0; i <= 24; i++) {
      b.beginPath();
      b.moveTo(X(i), 1000);
      b.lineTo(X(i), i % 5 ? 1012 : 1028);
      b.stroke();
      if (i % every === 0) b.fillText(String(i), X(i), 1030 + px * 0.9);
    }
    b.textAlign = 'left';
    for (let i = 1; i <= 24; i++) {
      b.beginPath();
      b.moveTo(0, Y(i));
      b.lineTo(i % 5 ? 12 : 26, Y(i));
      b.stroke();
      if (i % every === 0) b.fillText(String(i), 34, Y(i) + px * 0.3);
    }
    b.globalAlpha = 1;
  }

  /** Whether the picture is more than one flat colour. */
  painted(): boolean {
    const { width: w, height: h } = this.canvas;
    const seen = new Set<string>();
    for (let i = 1; i < 40; i++) seen.add(this.c.getImageData((i * w) / 40, (i % 2 ? 0.9 : 0.6) * h, 1, 1).data.join());
    return seen.size > 3;
  }

  /** A pointer position in the page's own units. */
  at(clientX: number, clientY: number): { x: number; y: number; dx: number; dy: number } {
    const r = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / r.width;
    const dx = ((clientX - r.left) * k - this.ox) / this.s, dy = ((clientY - r.top) * k - this.oy) / this.s;
    return { x: (dx - 40) / 74, y: (1000 - dy) / 74, dx, dy };
  }

  /** The dot of a trail nearest to a touch, if one is close enough for a finger. */
  dotAt(trails: Trail[], clientX: number, clientY: number): Point | null {
    const p = this.at(clientX, clientY);
    const unit = (74 * this.s) / (this.canvas.width / Math.max(1, this.canvas.clientWidth));
    let best: Point | null = null, near = 24 / unit;
    for (const t of trails) for (let i = 0; i < t.path.length; i += EVERY) {
      const d = distance(t.path[i]!, [p.x, p.y]);
      if (d < near) [near, best] = [d, t.path[i]!];
    }
    return best;
  }

  private line(path: Point[], upto: number, colour: string, width: number, dash: number[] = []) {
    const c = this.c;
    c.save();
    c.strokeStyle = colour;
    c.lineWidth = width * this.big;
    c.setLineDash(dash);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    const n = Math.min(upto, path.length - 1);
    for (let i = 0; i <= n; i += 2) c.lineTo(X(path[i]![0]), Y(path[i]![1]));
    if (n % 2) c.lineTo(X(path[n]![0]), Y(path[n]![1]));
    c.stroke();
    c.restore();
  }

  /** A coat button: the number of holes is its weight, so nothing rests on colour. */
  private button([x, y]: Point, m: Weight, colour = EMBER) {
    const c = this.c, r = RADIUS[m] * this.big;
    c.save();
    c.shadowColor = colour;
    c.shadowBlur = 26;
    c.fillStyle = colour;
    c.beginPath();
    c.arc(X(x), Y(y), r, 0, 7);
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#1b2224';
    for (let i = 0; i < m; i++) {
      c.beginPath();
      c.arc(X(x) + (m === 1 ? 0 : i % 2 ? r * 0.33 : -r * 0.33), Y(y) + (m < 4 ? 0 : i < 2 ? -r * 0.33 : r * 0.33), r * 0.17, 0, 7);
      c.fill();
    }
    c.restore();
  }

  private dots(path: Point[], upto: number, m: Weight, alpha: number) {
    const c = this.c;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = '#ffb08f';
    for (let i = 0; i <= upto && i < path.length; i += EVERY) {
      c.beginPath();
      c.arc(X(path[i]![0]), Y(path[i]![1]), RADIUS[m] * 0.45 * this.big, 0, 7);
      c.fill();
    }
    c.restore();
  }

  draw(scene: Scene) {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.back, 0, 0);
    c.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    if (scene.alive !== null) this.place.alive(c, scene.alive);
    this.veil(!!(scene.flying || scene.proof || scene.finale));
    // The ruler was drawn to scale already: lay it down as it is.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.marks, 0, 0);
    c.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    if (scene.finale) return this.finale(scene.finale);
    scene.trails.forEach((t, i) => {
      const alpha = scene.proof ? 0.18 : 0.35 + (0.6 * (i + 1)) / scene.trails.length;
      this.dots(t.path, Infinity, t.m, alpha);
      this.landed(t, scene.proof ? 0.3 : Math.max(0.6, alpha));
    });
    scene.laid?.forEach((path) => this.line(path, Infinity, MINE, 4, [14, 10]));
    // Before the hand comes, the twig sways, to be noticed.
    const sway = scene.ghost !== null && scene.ghost < 0.3 ? Math.sin((scene.ghost / 0.3) * Math.PI * 4) * 0.12 : 0;
    c.save();
    c.translate(X(START[0]), Y(0));
    c.rotate(sway);
    c.translate(-X(START[0]), -Y(0));
    this.launcher(scene.held);
    c.restore();
    if (scene.ghost !== null) this.ghost(scene.ghost);
    if (scene.flying) {
      this.dots(scene.flying.path, scene.flying.at, scene.flying.m, 1);
      this.button(scene.flying.path[Math.min(scene.flying.at, scene.flying.path.length - 1)]!, scene.flying.m);
    }
    if (scene.proof) this.proof(scene.proof);
    const { from, to } = scene.thread;
    for (const p of [from, to]) if (p) { c.save(); c.strokeStyle = CHALK; c.lineWidth = 4; c.beginPath(); c.arc(X(p[0]), Y(p[1]), 18, 0, 7); c.stroke(); c.restore(); }
    if (from && to) {
      c.save();
      c.strokeStyle = CHALK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(X(from[0]), Y(from[1]));
      c.lineTo(X(to[0]), Y(to[1]));
      c.stroke();
      c.fillStyle = CHALK;
      c.font = '700 40px Kalam, cursive';
      c.textAlign = 'center';
      c.shadowColor = '#101516';
      c.shadowBlur = 8;
      c.fillText(distance(from, to).toFixed(1), (X(from[0]) + X(to[0])) / 2, (Y(from[1]) + Y(to[1])) / 2 - 14);
      c.restore();
    }
    if (scene.clock) { c.save(); c.strokeStyle = CHALK; c.lineWidth = 4; c.beginPath(); c.arc(X(scene.clock[0]), Y(scene.clock[1]), 28, 0, 7); c.stroke(); c.restore(); this.button(scene.clock, 2, CHALK); }
  }

  /** Where each button came down lies the button itself: its holes say which one made the trail. */
  private landed({ path, m }: Trail, alpha: number) {
    let i = path.length - 1;
    while (i > 0 && (path[i]![0] < 0.3 || path[i]![0] > 24.4 || path[i]![1] > 13)) i--;
    if (i === 0) return;
    this.c.save();
    this.c.globalAlpha = alpha;
    this.button(path[i]!, m, '#ffb08f');
    this.c.restore();
  }

  get dimmed() { return this.dim; }
  private veil(on: boolean) {
    const now = performance.now(), want = on ? 0.34 : 0;
    const step = Math.min(64, now - this.dimAt) / 1000;
    this.dimAt = now;
    this.dim = on ? Math.min(want, this.dim + step) : Math.max(want, this.dim - step);
    if (!this.dim) return;
    this.c.save();
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.fillStyle = `rgba(16,22,24,${this.dim})`;
    this.c.fillRect(0, 0, this.canvas.width, this.oy + 1000 * this.s);
    this.c.restore();
  }

  /** Whether the dimming has reached where it is going. */
  settled(on: boolean) { return this.dim === (on ? 0.34 : 0); }

  /** A fingertip draws the button back, once, and lets it spring home. */
  private ghost(p: number) {
    const c = this.c, [sx, sy] = START;
    const pull = p < 0.7 ? Math.sin((p / 0.7) * (Math.PI / 2)) : 1;
    const x = X(sx) - 55 * reach * pull, y = Y(sy) + 45 * reach * pull;
    c.save();
    c.globalAlpha = Math.min(1, p * 6, (1 - p) * 6);
    c.strokeStyle = CHALK;
    c.lineWidth = 5 * this.big;
    c.lineCap = 'round';
    c.setLineDash([4, 14]);
    c.beginPath();
    c.moveTo(X(sx), Y(sy));
    c.lineTo(x, y);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(241,234,216,.35)';
    c.beginPath();
    c.arc(x, y, 30 * this.big, 0, 7);
    c.fill();
    c.stroke();
    // The rest of the finger, going down and away.
    c.beginPath();
    c.moveTo(x - 30 * this.big, y + 8);
    c.lineTo(x - 66 * this.big, y + 90 * this.big);
    c.moveTo(x + 14 * this.big, y + 28 * this.big);
    c.lineTo(x - 22 * this.big, y + 110 * this.big);
    c.stroke();
    c.restore();
  }

  /** The city's windows come on one by one, and every line they worked out passes once across the sky. */
  private finale({ t, paths }: NonNullable<Scene['finale']>) {
    const c = this.c;
    c.save();
    c.fillStyle = '#f7c25a';
    // No canvas glow here: it is far too dear on a cheap phone. A faint larger square does it.
    for (let i = 0; i < 90; i++) {
      const on = Math.max(0, Math.min(1, t - (i % 30) * 0.12));
      if (!on) continue;
      const x = ((i * 397 + ((i * i * 131) % 251)) % 1900) + 10, y = 862 + ((i * i * 73 + i * 41) % 113), lit = on * (0.55 + ((i * 7) % 5) * 0.09);
      c.globalAlpha = lit * 0.18;
      c.fillRect(x - 6, y - 6, 21, 25);
      c.globalAlpha = lit;
      c.fillRect(x, y, 9, 13);
    }
    c.restore();
    paths.forEach((path, i) => {
      // Each starts a little after the last, draws itself, and stays faintly.
      const p = (t - 1.5 - i * 0.55) / 1.6;
      if (p <= 0) return;
      const alpha = p < 1 ? 1 : Math.max(0.45, 1 - (p - 1) * 0.5), upto = Math.round(Math.min(1, p) * (path.length - 1));
      c.save();
      c.globalAlpha = alpha * 0.2;
      this.line(path, upto, GOLD, 18);
      c.globalAlpha = alpha;
      this.line(path, upto, GOLD, 5);
      c.restore();
    });
  }

  /** The forked twig and its band. */
  private launcher(held: Scene['held']) {
    const c = this.c, [sx, sy] = START;
    c.save();
    c.strokeStyle = '#c99b6a';
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(X(sx), Y(0));
    c.lineTo(X(sx), Y(0.55));
    c.lineTo(X(sx) - 26, Y(sy) - 12);
    c.moveTo(X(sx), Y(0.55));
    c.lineTo(X(sx) + 26, Y(sy) - 12);
    c.stroke();
    const bx = held ? X(sx) - held.dx * reach : X(sx), by = held ? Math.min(Y(sy) + held.dy * reach, 1056) : Y(sy) - 12;
    c.strokeStyle = CHALK;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(X(sx) - 26, Y(sy) - 12);
    if (held) c.lineTo(bx, by);
    c.lineTo(X(sx) + 26, Y(sy) - 12);
    c.stroke();
    if (held?.show) {
      c.setLineDash([3, 14]);
      c.globalAlpha = 0.9;
      c.beginPath();
      c.moveTo(X(sx), Y(sy));
      c.lineTo(X(sx) + held.dx * 2.4, Y(sy) - held.dy * 2.4);
      c.stroke();
    }
    c.restore();
    if (held) this.button([(bx - 40) / 74, (1000 - by) / 74], held.m);
  }

  private proof(p: NonNullable<Scene['proof']>) {
    const c = this.c;
    if (p.done === 'right') {
      c.save();
      c.shadowColor = GOLD;
      c.shadowBlur = 50 * p.glow;
      this.line(p.guess, Infinity, GOLD, 12);
      this.line(p.real, Infinity, '#fff6da', 5);
      c.restore();
      this.dots(p.real, Infinity, p.m, 1);
      return;
    }
    this.line(p.guess, p.drawn, MINE, 5, [16, 10]);
    if (p.at >= 0) {
      this.line(p.real, p.at, EMBER, 5);
      this.dots(p.real, p.at, p.m, 1);
    }
    if (p.done === 'parted') {
      const a = p.guess[Math.min(p.widest, p.guess.length - 1)]!, b = p.real[Math.min(p.widest, p.real.length - 1)]!;
      c.save();
      c.strokeStyle = CHALK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(X(a[0]), Y(a[1]));
      c.lineTo(X(b[0]), Y(b[1]));
      c.stroke();
      c.restore();
      this.button(a, p.m, MINE);
      this.button(b, p.m);
    } else if (p.at >= 0) this.button(p.real[Math.min(p.at, p.real.length - 1)]!, p.m);
  }
}

export const seconds = (path: Point[]) => (path.length - 1) * DT;
