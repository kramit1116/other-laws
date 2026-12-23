import { WORLDS, SLOTS, HOME, DT, EVERY, CLOSE, fly, photo, fit, gap, pickProofs, leastThrown } from './core.js';
import { T } from './strings.js';
import { PLACES } from './art.js';
import { hum, pluck } from './sound.js';

const cv = document.querySelector('#world'), page = document.querySelector('#page'), c = cv.getContext('2d');
cv.width = 1920; cv.height = 1080;
const q = new URLSearchParams(location.search);
let lang = q.get('lang') === 'hi' ? 'hi' : 'en', n = Number(q.get('world') ?? 0), actx;
let world, back, law, m, aim, seen, trails, flight, mode, note;
const X = (x) => x * 74 + 40, Y = (y) => 1000 - y * 74; // the world is about 25 by 13 units
const t = () => T[lang];

function enter(i) {
  n = i % WORLDS.length; world = { ...WORLDS[n] }; world.proofs = pickProofs(world.law, world.g, world.k); world.proof = world.proofs[4].shot; law = { ...HOME }; m = 2; aim = { dx: 55, dy: 55 }; seen = []; trails = []; flight = null; mode = 'play'; note = [t().pull];
  back = document.createElement('canvas'); back.width = 1920; back.height = 1080;
  const b = back.getContext('2d'); b.fillStyle = '#1b2224'; b.fillRect(0, 0, 1920, 1080); PLACES[world.id](b);
  b.fillStyle = 'rgba(20,27,29,.28)'; b.fillRect(0, 0, 1920, 1000); // keeps the trails brighter than the place
  ruler(b); render(); draw();
}
function ruler(b) {
  b.strokeStyle = b.fillStyle = '#f1ead8'; b.lineWidth = 2; b.font = '24px Kalam'; b.globalAlpha = 0.8; b.textAlign = 'center';
  for (let i = 0; i <= 24; i++) { b.beginPath(); b.moveTo(X(i), 1000); b.lineTo(X(i), i % 5 ? 1012 : 1026); b.stroke(); if (i % 5 === 0) b.fillText(i, X(i), 1054); }
  for (let i = 0; i <= 13; i++) { b.beginPath(); b.moveTo(0, Y(i)); b.lineTo(i % 5 ? 12 : 24, Y(i)); b.stroke(); if (i && i % 5 === 0) b.fillText(i, 42, Y(i) + 8); }
  b.globalAlpha = 1;
}
const radius = () => ({ 1: 11, 2: 15, 4: 20 });
function line(path, upto, colour, width, dash = []) {
  c.save(); c.strokeStyle = colour; c.lineWidth = width; c.setLineDash(dash); c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i <= upto && i < path.length; i += 2) c.lineTo(X(path[i][0]), Y(path[i][1]));
  c.stroke(); c.restore();
}
function ball([x, y], weight, colour = '#ff8a5c') {
  const r = radius()[weight]; c.save(); c.shadowColor = colour; c.shadowBlur = 26; c.fillStyle = colour; c.beginPath(); c.arc(X(x), Y(y), r, 0, 7); c.fill(); c.shadowBlur = 0;
  c.fillStyle = '#1b2224'; for (let i = 0; i < weight; i++) { c.beginPath(); c.arc(X(x) + (weight === 1 ? 0 : i % 2 ? 6 : -6), Y(y) + (weight < 3 ? 0 : i < 2 ? -6 : 6), 2.8, 0, 7); c.fill(); } c.restore();
}
function dots(path, upto, weight, alpha) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = '#ffb08f';
  for (let i = 0; i <= upto && i < path.length; i += EVERY) { c.beginPath(); c.arc(X(path[i][0]), Y(path[i][1]), radius()[weight] * 0.5, 0, 7); c.fill(); } c.restore();
}
function draw() {
  c.drawImage(back, 0, 0);
  trails.forEach((tr, i) => { const a = mode === 'play' ? 0.35 + (0.6 * (i + 1)) / trails.length : 0.18; dots(tr.path, 1e9, tr.shot.m, a); });
  const shot = mode === 'play' ? { ...aim, m } : world.proof, [sx, sy] = [2, 1];
  // the launcher: a forked twig with a band
  c.save(); c.strokeStyle = '#c99b6a'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(sx), Y(0)); c.lineTo(X(sx), Y(0.55)); c.lineTo(X(sx) - 26, Y(sy) - 12); c.moveTo(X(sx), Y(0.55)); c.lineTo(X(sx) + 26, Y(sy) - 12); c.stroke();
  const bx = X(sx) - shot.dx * 1.1, by = Y(sy) + shot.dy * 1.1, held = !flight;
  c.strokeStyle = '#f1ead8'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(sx) - 26, Y(sy) - 12); if (held) c.lineTo(bx, Math.min(by, 1058)); c.lineTo(X(sx) + 26, Y(sy) - 12); c.stroke();
  if (held) { c.setLineDash([3, 14]); c.globalAlpha = 0.9; c.beginPath(); c.moveTo(X(sx), Y(sy)); c.lineTo(X(sx) + shot.dx * 2.4, Y(sy) - shot.dy * 2.4); c.stroke(); }
  c.restore();
  if (held) ball([sx - (shot.dx * 1.1) / 74, Math.max(-0.7, sy - (shot.dy * 1.1) / 74)], shot.m);
  if (!flight) return;
  const f = flight;
  if (f.guess) line(f.guess, f.drawn, f.done && f.right ? '#ffd873' : '#8fd8e0', f.done && f.right ? 11 : 5, f.done && f.right ? [] : [16, 10]);
  if (f.done && f.right) { c.save(); c.shadowColor = '#ffd873'; c.shadowBlur = 50 * f.glow; line(f.path, 1e9, '#fff6da', 5); c.restore(); }
  else if (f.guess && f.at) line(f.path, f.at, '#ff8a5c', 5);
  if (f.done && !f.right) { const i = f.widest; c.save(); c.strokeStyle = '#f1ead8'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(f.guess[i][0]), Y(f.guess[i][1])); c.lineTo(X(f.path[i][0]), Y(f.path[i][1])); c.stroke(); c.restore(); ball(f.guess[i], f.shot.m, '#8fd8e0'); ball(f.path[i], f.shot.m); }
  else { dots(f.path, f.at, f.shot.m, 1); if (f.at !== null && !(f.done && f.right)) ball(f.path[Math.min(f.at, f.path.length - 1)], f.shot.m); }
}
const sound = () => { actx ??= new AudioContext(); actx.resume(); return actx; };
function run(steps, speed, each) { return new Promise((ok) => { const t0 = performance.now(); const go = (now) => { const i = Math.max(0, Math.min(steps, Math.round(((now - t0) / 1000 / DT) * speed))); each(i); draw(); i < steps ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); }); }

async function release() {
  if (flight) return;
  const shot = { ...aim, m }, path = fly(world.law, world.g, world.k, shot);
  flight = { shot, path, at: 0 }; render();
  pluck(sound(), 98 * (shot.m === 4 ? 0.75 : shot.m === 1 ? 1.5 : 1)); hum(actx, path, DT, { level: 0.05 });
  await run(path.length - 1, 1, (i) => { flight.at = i; });
  seen.push({ shot, dots: photo(path) }); trails.push({ shot, path }); trails = trails.slice(-5); flight = null;
  note = [seen.length < 3 ? t().first : t().ready]; render(); draw();
}
async function prove() {
  if (flight) return;
  mode = 'prove'; world.proof = world.proofs[leastThrown(seen.map((x) => x.shot))].shot; m = world.proof.m;
  const f = fit(law, seen), guess = fly(law, f.g, f.k, world.proof), path = fly(world.law, world.g, world.k, world.proof);
  flight = { shot: world.proof, guess, path, drawn: 0, at: null }; note = [t().drawing]; render();
  hum(sound(), guess, DT, { level: 0.1, speed: 2 });
  await run(guess.length - 1, 2, (i) => { flight.drawn = i; });
  await new Promise((r) => setTimeout(r, 900));
  pluck(actx, 98); hum(actx, guess, DT, { level: 0.09 }); hum(actx, path, DT, { level: 0.11 });
  await run(path.length - 1, 1, (i) => { flight.at = i; });
  const off = gap(guess, path); flight.right = off < CLOSE && Math.abs(guess.length - path.length) < 24; flight.glow = 0;
  // where to show the gap: the first moment it is easy to see
  flight.widest = path.findIndex((p, i) => i === Math.min(path.length, guess.length) - 1 || (guess[i] && Math.hypot(p[0] - guess[i][0], p[1] - guess[i][1]) > Math.min(off, 2)));
  flight.done = true;
  if (flight.right) { [0, 7, 12, 16].forEach((s, i) => pluck(actx, 147 * 2 ** (s / 12), 0.35 + i * 0.16, 0.13, 3.4)); note = [t().sub, t().same]; render(); await run(150, 1, (i) => { flight.glow = i / 150; }); }
  else { const slot = world.open.find((s) => law[s] !== world.law[s]); note = [slot ? `${t().wrong} ${t().gap[slot]}` : t().almost]; render(); draw(); }
}
function render() {
  const s = t(), busy = flight && !flight.done; document.documentElement.lang = lang;
  page.innerHTML = `<div class="row" style="justify-content:space-between"><h1 style="flex:1">${s.notebook}</h1><button id="lang" style="flex:none">${s.other}</button></div>
  ${Object.keys(SLOTS).map((k) => world.open.includes(k) ? `<fieldset><legend>${s[k].q}</legend><div class="tiles">${SLOTS[k].map((o) => `<label class="tile"><input type="radio" name="${k}" value="${o}" ${law[k] === o ? 'checked' : ''}>${s[k][o]}</label>`).join('')}</div></fieldset>` : `<p>${s[k].q} <span class="known">${s[k][HOME[k]]}</span>.</p>`).join('')}
  <p class="note" role="status">${note[1] ? `<b>${note[1]}</b>` : ''}${note[0]}</p>
  <fieldset><legend>${s.ball}</legend><div class="tiles">${[[1, 'light'], [2, 'middle'], [4, 'heavy']].map(([v, k]) => `<label class="tile"><input type="radio" name="ball" value="${v}" ${m === v ? 'checked' : ''}>${s[k]}</label>`).join('')}</div></fieldset>
  <div class="row"><button id="go" ${busy ? 'disabled' : ''}>${s.go}</button><button id="prove" class="${flight?.right ? '' : 'main'}" ${busy || seen.length < 3 ? 'disabled' : ''}>${s.prove}</button></div>${flight?.right ? `<button class="main" id="next">${s.next}</button>` : ''}`;
  page.querySelector('#lang').onclick = () => { lang = lang === 'en' ? 'hi' : 'en'; if (!flight) note = [seen.length ? t().first : t().pull]; render(); };
  page.querySelector('#go').onclick = () => { back2play(); release(); };
  page.querySelector('#prove').onclick = () => { back2play(); prove(); };
  const next = page.querySelector('#next'); if (next) next.onclick = () => enter(n + 1);
  page.onchange = (e) => { if (e.target.name === 'ball') { m = Number(e.target.value); back2play(); } else law[e.target.name] = e.target.value; draw(); if (actx) pluck(actx, 330, 0, 0.05, 0.2); };
}
function back2play() { if (flight?.done) { flight = null; mode = 'play'; draw(); } }
const point = (e) => { const r = cv.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * 1920, y = ((e.clientY - r.top) / r.height) * 1080; const l = Math.hypot(X(2) - x, y - Y(1)), s = Math.min(1, 118 / (l * 0.6 || 1)); aim = { dx: Math.round((X(2) - x) * 0.6 * s), dy: Math.round((y - Y(1)) * 0.6 * s) }; draw(); };
let held = false;
cv.onpointerdown = (e) => { back2play(); if (flight) return; held = true; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = (e) => { if (held) point(e); };
cv.onpointerup = () => { if (held) { held = false; release(); } };
cv.onkeydown = (e) => { const d = { ArrowUp: [0, 2], ArrowDown: [0, -2], ArrowRight: [2, 0], ArrowLeft: [-2, 0] }[e.key]; if (d && !flight) { aim.dx = Math.max(-100, Math.min(100, aim.dx + d[0])); aim.dy = Math.max(0, Math.min(100, aim.dy + d[1])); draw(); e.preventDefault(); } if (e.key === 'Enter' || e.key === ' ') { back2play(); release(); e.preventDefault(); } };
await document.fonts.ready; enter(n);
