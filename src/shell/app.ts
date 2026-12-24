// The page: it holds the visit, turns taps into throws, and tells the player what happened.
// The rules are in core/, the drawing in view.ts.
import { load, save, type Book } from '../core/book.ts';
import { tidy, type Blank } from '../core/generator.ts';
import { HOME, SLOTS, type Slot } from '../core/laws.ts';
import { instruments, PLACES, type Place } from '../core/places.ts';
import { leastThrown } from '../core/proof.ts';
import proofs from '../core/proofs.json';
import { begin, complete, describe, fill, lay, prove, ready, throwButton, NEEDED, type Proving, type Session } from '../core/session.ts';
import { DT, EVERY, fly, type Point, type Shot, type Weight } from '../core/sim.ts';
import { say, type Key, type Lang } from '../strings.ts';
import { ART, blankPlace, type Place as Art } from './art.ts';
import { button, h } from './dom.ts';
import { air, audio, found, hum, mute, pluck, silence, type Air } from './sound.ts';
import { seconds, View, type Scene, type Trail } from './view.ts';

const query = new URLSearchParams(location.search);
// `?speed=8` shortens every flight, so the browser tests can play whole games.
const speed = Math.max(1, Number(query.get('speed')) || 1);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = (() => { try { return window.localStorage; } catch { return undefined; } })();

const AIRS: Record<string, Air> = { terraces: 'crickets', courtyard: 'crickets', chimneys: 'wind', pond: 'water', reeds: 'water', pines: 'wind', stairwell: 'still', railway: 'wind', clocktower: 'still', harbour: 'water', greenhouse: 'crickets', rooftop: 'wind' };

export interface Stage {
  place: Place;
  art: Art;
  proofs: Record<Weight, Shot>;
  name: (lang: Lang) => string;
}

export const stageOf = (p: Place): Stage => ({
  place: p,
  art: ART[p.id]!,
  proofs: (proofs as unknown as Record<string, Record<Weight, Shot>>)[p.id]!,
  name: (lang) => say(`p_${p.id}` as Key, lang),
});

/** Words a friend can say over the phone. */
const WORDS = {
  en: ['neem', 'kite', 'lantern', 'monsoon', 'tamarind', 'ferry', 'pebble', 'bangle', 'kettle', 'peacock', 'jasmine', 'well', 'mango', 'drum', 'comet', 'saffron', 'bamboo', 'otter', 'quilt', 'anvil'],
  hi: ['नीम', 'पतंग', 'लालटेन', 'सावन', 'इमली', 'नाव', 'कंकड़', 'चूड़ी', 'केतली', 'मोर', 'चमेली', 'कुआँ', 'आम', 'ढोलक', 'तारा', 'केसर', 'बाँस', 'रज़ाई', 'झूला', 'दीया'],
};
export const newWord = (lang: Lang) => `${WORDS[lang][Math.floor(Math.random() * 20)]}-${Math.floor(Math.random() * 90) + 10}`;

export const blankStage = (b: Blank): Stage => ({
  place: { id: `word:${b.word}`, law: b.law, g: b.g, k: b.k, open: b.open },
  art: blankPlace(b.seed),
  proofs: b.proofs,
  name: (lang) => say('blankName', lang, { w: b.word }),
});

function makeBlank(word: string): Promise<Blank> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise((done, fail) => {
    worker.onmessage = (e: MessageEvent<Blank>) => { worker.terminate(); done(e.data); };
    worker.onerror = (e) => { worker.terminate(); fail(e); };
    worker.postMessage(word);
  });
}

export function start(root: HTMLElement) {
  let book: Book = load(store);
  let lang: Lang = book.lang ?? (navigator.language.startsWith('hi') ? 'hi' : 'en');
  const t = (k: Key, v?: Record<string, string | number>) => say(k, lang, v);
  const keep = (change: Partial<Book>) => { book = { ...book, ...change }; save(store, book); };
  mute(book.quiet);

  let stage: Stage;
  let visit: Session;
  let trails: Trail[] = [];
  let aim = { dx: 55, dy: 55 };
  let weight: Weight = 2;
  let flight: { path: Point[]; at: number; m: Weight } | null = null;
  let proof: (Proving & { drawn: number; at: number; done: 'right' | 'parted' | null; glow: number }) | null = null;
  // What the world has just said, worked out afresh each time so that it follows the language.
  let note: () => { text: string; big?: string; more?: string; twin?: Weight; lay?: boolean } = () => ({ text: '' });
  /** The last throw, so that it can be made again with another button. */
  let lastShot: Shot | null = null;
  let laid: Point[][] | null = null;
  let openGap: Slot | null = null;
  let ghost: number | null = null;
  let ghostTimer = 0;
  let finale: Scene['finale'] = null;
  /** The last words wait until the lights have had their turn. */
  let holding = false;
  let hurry = false;
  const tell = (key: Key) => { note = () => ({ text: t(key) }); };
  let solved = false;
  let solvedAt = 0;
  const thread: Scene['thread'] = { from: null, to: null };
  let clock: Point | null = null;
  let tool: 'thread' | 'clock' | null = null;
  const hints: Partial<Record<Slot, number>> = {};
  let hintKey: Key | null = null;
  let run = 0; // flights belonging to a place already left are dropped
  let busy = false;

  const canvas = h('canvas', { tabindex: 0, role: 'application' });
  const controls = h('div', { id: 'controls' });
  const page = h('aside', { id: 'page' });
  const dialog = h('dialog', { id: 'places' });
  const live = h('p', { class: 'sr', 'aria-live': 'polite' });
  const noteBox = h('div', { class: 'note', role: 'status' });
  const viewBox = h('section', { id: 'view' }, canvas, controls);
  const main = h('main', {}, viewBox, page);
  root.replaceChildren(main, dialog, live);
  // One column when the screen is narrow for the size of its text, however that came about.
  let stacked = false;
  const fold = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // A phone held sideways keeps the notebook beside the picture: there is no room below it.
    const sideways = innerHeight <= 500 && innerWidth > innerHeight && innerWidth / rem >= 36;
    // A tablet held upright is one column too: two would leave the place a strip under an empty sky.
    const now = (innerWidth / rem < 51 || innerHeight > innerWidth * 1.15) && !sideways;
    main.classList.toggle('sideways', sideways);
    main.classList.toggle('stack', now);
    // With very large text the words come first: the picture scrolls away with them. Decided by the
    // screen and the text size alone, so that a long answer never moves the picture off the screen.
    main.classList.toggle('loose', now && innerHeight / rem < 30);
    // A long answer takes height from the picture, never its place on the screen and never a word.
    canvas.style.height = '';
    if (now && innerHeight / rem >= 30) {
      const spare = innerHeight * 0.78 - (viewBox.offsetHeight - canvas.offsetHeight);
      if (spare < canvas.offsetHeight) canvas.style.height = `${Math.max(spare, innerHeight * 0.26)}px`;
    }
    const changed = now !== stacked;
    stacked = now;
    return changed;
  };
  const view = new View(canvas);

  const scene = (): Scene => ({
    trails,
    held: flight || proof ? (proof && !proof.done ? { ...proof.shot, show: false } : null) ?? (flight ? null : { ...aim, m: weight, show: !proof }) : { ...aim, m: weight, show: true },
    flying: flight,
    proof: proof && !laid ? { guess: proof.guess, real: proof.real, drawn: proof.drawn, at: proof.at, m: proof.shot.m, done: proof.done, widest: proof.widest, glow: proof.glow } : null,
    thread,
    clock,
    alive: solved ? (calm.matches ? 0 : (performance.now() - solvedAt) / 1000) : null,
    laid,
    ghost,
    finale,
  });
  const draw = () => view.draw(scene());

  let looping = false;
  const stir = () => {
    if (looping) return;
    looping = true;
    const go = () => {
      if (!solved || calm.matches) { looping = false; draw(); return; }
      if (!busy) draw();
      requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  };

  /** After a flight the place brightens again, gently. */
  const brighten = () => {
    const mine = run;
    const go = () => {
      if (mine !== run || busy) return;
      draw();
      if (!view.settled(!!(proof && !laid))) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  };

  /** Once, if a newcomer has touched nothing for six seconds, a hand shows the pull. */
  function awaitTouch() {
    clearTimeout(ghostTimer);
    ghost = null;
    if (stage.place.id !== 'terraces' || solved) return;
    const mine = run;
    ghostTimer = window.setTimeout(() => {
      const t0 = performance.now();
      canvas.dataset.ghost = 'shown';
      const go = (now: number) => {
        if (mine !== run || ghostTimer === 0) return;
        const p = (now - t0) / (2600 / speed);
        ghost = p >= 1 ? null : calm.matches ? 0.5 : Math.max(0.001, p);
        draw();
        if (p < 1) requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    }, 6000 / speed);
  }
  const touched = () => {
    clearTimeout(ghostTimer);
    ghostTimer = 0;
    if (ghost !== null) { ghost = null; draw(); }
  };

  /** Plays `steps` simulation steps in time; calls `each` with the step reached. False if the place was left. */
  function play(steps: number, rate: number, each: (i: number) => void): Promise<boolean> {
    const mine = run;
    return new Promise((done) => {
      let last = performance.now(), elapsed = 0;
      const go = (now: number) => {
        if (mine !== run) return done(false);
        // A long gap means the page was out of sight: the flight waited, like its sound.
        const gap = Math.max(0, now - last);
        elapsed += gap > 250 ? 16 : gap;
        last = now;
        const i = hurry ? steps : Math.min(steps, Math.round((elapsed / 1000 / DT) * rate * speed));
        each(i);
        draw();
        if (i < steps) requestAnimationFrame(go);
        else done(true);
      };
      requestAnimationFrame(go);
    });
  }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms / speed));

  function enter(next: Stage) {
    run++;
    silence();
    busy = false;
    stage = next;
    visit = begin(next.place);
    trails = [];
    flight = proof = null;
    lastShot = laid = finale = openGap = null;
    holding = false;
    hurry = false;
    thread.from = thread.to = clock = null;
    tool = null;
    hintKey = null;
    for (const k of Object.keys(hints)) delete hints[k as Slot];
    aim = { dx: 55, dy: 55 };
    weight = 2;
    solved = next.place.id in book.pages;
    solvedAt = performance.now();
    if (solved) {
      const law = book.pages[next.place.id]!.law;
      for (const slot of next.place.open) visit = fill(visit, slot, law[slot] as never);
    }
    tell('pull');
    // An unfinished blank page is kept while they look elsewhere, until it is solved.
    const blank = next.place.id.startsWith('word:') ? next.place.id.slice(5) : undefined;
    if (blank === undefined) keep({ away: true });
    else keep({ word: solved ? (book.word === blank ? undefined : book.word) : blank, away: false });
    view.setPlace(next.art);
    air(AIRS[next.place.id] ?? 'still');
    render();
    draw();
    awaitTouch();
    if (solved) stir();
  }

  async function release() {
    if (busy) return;
    busy = true;
    touched();
    laid = null;
    const shot: Shot = { ...aim, m: weight };
    const thrown = throwButton(visit, shot);
    proof = null;
    clock = null;
    const path = thrown.path;
    flight = { path, at: 0, m: shot.m };
    render();
    audio();
    pluck(98 * (shot.m === 4 ? 0.75 : shot.m === 1 ? 1.5 : 1));
    hum(path.map((p) => p[1]), seconds(path) / speed, 0.05);
    hurry = false;
    if (!(await play(path.length - 1, 1, (i) => { flight!.at = i; }))) return;
    if (hurry) silence();
    hurry = false;
    lastShot = shot;
    visit = thrown.session;
    trails = [...trails, { path, m: shot.m }].slice(-5);
    flight = null;
    busy = false;
    const d = describe(path);
    const key: Key = visit.seen.length < NEEDED ? 'first' : complete(visit) ? 'ready' : 'fillAll';
    note = () => ({ text: t(key), more: `${t('landed', d)} ${t('crowd', { x: d.crowdX, y: d.crowdY })}`, twin: otherWeight(shot) });
    render();
    draw();
    brighten();
  }

  /** The button not yet thrown this way: two throws alike but for one thing are what teaches. */
  function otherWeight(shot: Shot): Weight {
    const made = new Set(visit.seen.filter((x) => x.shot.dx === shot.dx && x.shot.dy === shot.dy).map((x) => x.shot.m));
    return ([4, 1, 2] as Weight[]).find((m) => !made.has(m)) ?? (shot.m === 4 ? 1 : 4);
  }

  async function future() {
    if (busy || !ready(visit)) return;
    busy = true;
    touched();
    laid = null;
    hurry = false;
    const mine = run;
    const p = prove(visit, stage.proofs);
    flight = null;
    clock = null;
    tool = null;
    thread.from = thread.to = null;
    weight = p.shot.m;
    proof = { ...p, drawn: 0, at: -1, done: null, glow: 0 };
    tell('drawing');
    render();
    page.scrollTop = 0;
    canvas.scrollIntoView({ block: 'nearest' });
    audio();
    hum(p.guess.map((q) => q[1]), seconds(p.guess) / 2 / speed);
    if (!(await play(p.guess.length - 1, 2, (i) => { proof!.drawn = i; }))) return;
    await wait(900);
    if (mine !== run) return;
    tell('watching');
    render();
    pluck(98);
    hum(p.guess.map((q) => q[1]), seconds(p.guess) / speed, 0.08);
    hum(p.real.map((q) => q[1]), seconds(p.real) / speed, 0.1);
    if (!(await play(p.real.length - 1, 1, (i) => { proof!.at = i; }))) return;
    if (p.verdict === 'right') {
      proof!.done = 'right';
      const first = !(stage.place.id in book.pages);
      keep({ pages: { ...book.pages, [stage.place.id]: { law: stage.place.law, title: book.pages[stage.place.id]?.title ?? '' } } });
      if (first) solvedAt = performance.now();
      solved = true;
      found();
      const id = stage.place.id;
      holding = id === 'rooftop' && !calm.matches;
      const own = id !== 'rooftop' && PLACES.some((p) => p.id === id) ? t(`law_${id}` as Key) : '';
      // The first time they hear what they have done; after that, what this place in particular is.
      note = () => (!own ? { big: t('worked'), text: t('same') } : id === 'terraces' ? { big: t('worked'), text: t(`law_${id}` as Key) } : { big: t(`law_${id}` as Key), text: t('same') });
      render();
      showVerdict();
      if (!(await play(150, 1, (i) => { proof!.glow = i / 150; }))) return;
      if (holding) {
        if (!(await lastPage())) return;
        holding = false;
      }
      stir();
    } else {
      proof!.done = 'parted';
      const n = p.widest, a = p.guess[Math.min(n, p.guess.length - 1)]!, b = p.real[Math.min(n, p.real.length - 1)]!;
      const up = b[1] - a[1], side = b[0] - a[0];
      const off = p.guess.some(([x, y]) => x < -0.5 || x > 25.4 || y > 13.5);
      // In a place where the pull changes from side to side, ask about left and right.
      const ask: Record<Slot, Key> = { weight: 'askWeight', place: stage.place.law.place === 'far' ? 'askPlaceSide' : 'askPlace', motion: 'askMotion', time: 'askTime' };
      note = () => {
        const bits = [
          Math.abs(up) >= 0.2 ? `${Math.abs(up).toFixed(1)} ${t(up > 0 ? 'higher' : 'lower')}` : '',
          Math.abs(side) >= 0.2 ? `${Math.abs(side).toFixed(1)} ${t(side > 0 ? 'rightward' : 'leftward')}` : '',
        ].filter(Boolean).join(t('and'));
        const how = bits ? t('partedHow', { t: (n * DT).toFixed(1), bits }) : '';
        return p.verdict === 'almost' ? { text: t('almost') } : p.verdict === 'agrees' ? { text: t('agrees') } : { text: `${t(off ? 'partedOff' : 'parted')} ${p.slot ? t(ask[p.slot]) : ''}`, more: how };
      };
      if (p.verdict === 'wrong') {
        const said = note;
        note = () => ({ ...said(), lay: true });
      }
      pluck(110, 0, 0.08);
    }
    busy = false;
    render();
    showVerdict();
    draw();
  }

  /** Ten quiet seconds before the last words: the lights come on and their own lines cross the sky. A tap ends it. */
  async function lastPage() {
    const paths = PLACES.filter((p) => p.id in book.pages && p.id !== 'rooftop').map((p) => fly(p.law, p.g, p.k, stageOf(p).proofs[2]));
    finale = { t: 0, paths };
    hurry = false;
    const steps = 1200;
    paths.forEach((_, i) => pluck(147 * 2 ** ([0, 2, 4, 7, 9, 12][i % 6]! / 12), (1.5 + i * 0.55) / speed, 0.05, 1.8));
    scrollToPicture();
    if (!(await play(steps, 1, (i) => { finale = { t: i * DT, paths }; }))) return false;
    finale = null;
    hurry = false;
    return true;
  }
  const scrollToPicture = () => canvas.scrollIntoView({ block: 'nearest' });

  const showPicture = () => { if (stacked) canvas.scrollIntoView({ block: 'nearest' }); };

  /** In one column the answer may be below the fold: bring it up. */
  const showVerdict = () => { if (stacked) noteBox.scrollIntoView({ block: 'nearest' }); };

  /** Back to aiming, after a proof has been looked at. */
  function clear() {
    if (busy || !proof) return;
    proof = null;
    laid = null;
    tell('ready');
    render();
    draw();
  }

  function ask() {
    const slot = stage.place.open.find((s) => visit.filled[s] !== stage.place.law[s]) ?? stage.place.open[0]!;
    const n = Math.min(3, (hints[slot] ?? 0) + 1);
    hints[slot] = n;
    const side = slot === 'place' && stage.place.law.place === 'far' && n > 1 ? 'Side' : '';
    hintKey = `hint${slot[0]!.toUpperCase()}${slot.slice(1)}${side}${n}` as Key;
    render();
  }

  // ---------- the page ----------

  const focusKey = () => (document.activeElement as HTMLElement | null)?.id || '';
  function render() {
    if (!visit) return; // the first place is still being laid out
    const had = focusKey();
    document.documentElement.lang = lang;
    document.title = t('title');
    canvas.setAttribute('aria-label', t('worldLabel'));
    renderControls();
    renderPage();
    fold();
    if (stacked) viewBox.insertBefore(noteBox, controls);
    fold();
    // A button that has turned into another one hands its focus on.
    if (had) (document.getElementById(had) ?? (had === 'prove' ? document.getElementById('next') : had === 'next' ? canvas : null))?.focus({ preventScroll: true });
  }

  // Nothing is ever `disabled`: that would throw keyboard focus away in the middle of a throw.
  function choice(group: string, value: string, label: string, checked: boolean, onpick: () => void, off = false) {
    return h('label', { class: 'tile' }, h('input', { type: 'radio', name: group, value, id: `${group}-${value}`, checked, 'aria-disabled': off ? 'true' : undefined, onchange: () => (busy ? render() : onpick()) }), h('span', {}, label));
  }

  function renderControls() {
    const names: Record<Weight, Key> = { 1: 'light', 2: 'middle', 4: 'heavy' };
    const solvedNow = proof?.done === 'right';
    controls.replaceChildren(
      h('fieldset', { class: 'balls' }, h('legend', { class: 'sr' }, t('ball')),
        ...([1, 2, 4] as Weight[]).map((m) => choice('ball', String(m), `${'•'.repeat(m)} ${t(names[m])}`, weight === m, () => { weight = m; clear(); draw(); }, busy))),
      h('div', { class: 'row' },
        button(t('go'), () => { clear(); void release(); }, { id: 'go', 'aria-disabled': busy ? 'true' : 'false' }),
        solvedNow
          ? button(t('next'), () => next(), { id: 'next', class: 'main' })
          : button(t('prove'), () => { proof = null; void future(); }, { id: 'prove', class: 'main', 'aria-disabled': busy || !ready(visit) ? 'true' : 'false' })),
    );
    const go = controls.querySelector('#prove');
    go?.addEventListener('click', () => {
      if (ready(visit) || busy) return;
      tell(visit.seen.length < NEEDED ? 'needThrows' : 'fillAll');
      render();
    });
  }

  function sentenceView() {
    return h('div', { class: 'sentence' }, ...(Object.keys(SLOTS) as Slot[]).map((slot) => {
      const q = t(`q${slot[0]!.toUpperCase()}${slot.slice(1)}` as Key);
      // A gap that is not open reads as it does at home; the last gap is left out where it could not be doubted.
      if (!stage.place.open.includes(slot)) return slot === 'time' ? false : h('p', {}, `${q} `, h('b', {}, t(`${slot}_${HOME[slot]}` as Key)), '।.'[lang === 'hi' ? 0 : 1]!);
      const picked = visit.filled[slot];
      // With many gaps, an answered one takes a single line once they have moved on to another.
      if (stage.place.open.length >= 3 && picked !== undefined && openGap !== null && openGap !== slot) {
        return h('button', { type: 'button', id: `gap-${slot}`, class: 'folded', onclick: () => { openGap = slot; render(); document.getElementById(`${slot}-${picked}`)?.focus(); } },
          h('span', {}, `${q} `, h('b', {}, t(`${slot}_${picked}` as Key))), h('small', {}, t('change')));
      }
      return h('fieldset', { class: 'gap' }, h('legend', {}, q), h('div', { class: 'tiles' },
        ...SLOTS[slot].map((tile) => choice(slot, tile, t(`${slot}_${tile}` as Key), visit.filled[slot] === tile, () => {
          visit = fill(visit, slot, tile as never);
          openGap = slot;
          clear();
          if (complete(visit) && visit.seen.length >= NEEDED) tell('ready');
          pluck(330, 0, 0.05, 0.2);
          render();
        }, busy))));
    }));
  }

  function toolView(): Node | false {
    if (!trails.length) return false;
    const dots = trails.flatMap((tr, i) => tr.path.filter((_, k) => k % EVERY === 0).map((p, k) => ({ p, label: `${i + 1} · ${t('threadDot', { n: k + 1 })} (${p[0].toFixed(1)}, ${p[1].toFixed(1)})`, id: `${i}:${k}` })));
    const pickList = (which: 'from' | 'to') => h('label', {}, t(which === 'from' ? 'threadFrom' : 'threadTo'),
      h('select', { id: `thread-${which}`, onchange: (e) => { thread[which] = dots.find((d) => d.id === (e.target as HTMLSelectElement).value)?.p ?? null; render(); draw(); } },
        h('option', { value: '' }, '–'),
        ...dots.map((d) => h('option', { value: d.id, selected: thread[which] === d.p }, d.label))));
    const toggle = (which: 'thread' | 'clock') => button(t(which), () => { tool = tool === which ? null : which; thread.from = thread.to = clock = null; clear(); render(); draw(); }, { id: which, 'aria-pressed': tool === which ? 'true' : 'false' });
    const last = trails[trails.length - 1]!.path;
    const readout = h('p', { id: 'clock-read' });
    const slide = h('input', {
      type: 'range', id: 'clock-slide', min: 0, max: last.length - 1, step: 3, value: 0, 'aria-label': t('clockHelp'),
      oninput: () => {
        const i = Number(slide.value);
        clock = last[i]!;
        readout.textContent = t('clockAt', { t: (i * DT).toFixed(2), x: clock[0].toFixed(1), y: clock[1].toFixed(1) });
        slide.setAttribute('aria-valuetext', readout.textContent);
        draw();
      },
    });
    const has = instruments(stage.place.id);
    if (!has.thread && !has.clock) return false;
    return h('div', { class: 'tools' },
      h('div', { class: 'row' }, has.thread && toggle('thread'), has.clock && toggle('clock')),
      tool === 'thread' && h('div', {}, h('p', {}, t('threadHelp')), pickList('from'), pickList('to'),
        h('p', { role: 'status' }, thread.from && thread.to ? t('threadIs', { n: Math.hypot(thread.from[0] - thread.to[0], thread.from[1] - thread.to[1]).toFixed(1) }) : '')),
      tool === 'clock' && h('div', {}, h('p', {}, t('clockHelp')), slide, readout));
  }

  function renderPage() {
    const said = note();
    // The last words of the game take the verdict's own place, where they cannot be missed.
    const ending = stage.place.id === 'rooftop' && proof?.done === 'right' && !holding;
    noteBox.classList.toggle('ending', ending);
    const lines: (HTMLElement | false | '' | undefined)[] = ending
      ? [h('b', {}, t('yours')), h('p', {}, said.big ?? ''), h('p', {}, t('air')), h('p', {}, t('about'))]
      : [!!said.big && h('b', {}, said.big), h('p', {}, said.text), !!said.more && h('p', { class: 'more' }, said.more),
        !!said.twin && !!lastShot && button(t(`twin${said.twin}` as Key), () => { const s = lastShot!; weight = said.twin!; aim = { dx: s.dx, dy: s.dy }; clear(); void release(); }, { id: 'twin', 'aria-disabled': busy ? 'true' : 'false' }),
        !!said.lay && !busy && button(t(laid ? 'unlay' : 'lay'), () => { laid = laid ? null : lay(visit, trails.length); render(); draw(); brighten(); showPicture(); }, { id: 'lay', 'aria-pressed': laid ? 'true' : 'false' })];
    noteBox.replaceChildren(...lines.filter((n): n is HTMLElement => !!n));
    page.replaceChildren(
      h('header', {},
        h('div', { class: 'row top' },
          button(t('places'), openPlaces, { id: 'open-places' }),
          button(t(book.quiet ? 'soundOff' : 'soundOn'), () => { keep({ quiet: !book.quiet }); mute(book.quiet); if (!book.quiet) air(AIRS[stage.place.id] ?? 'still'); render(); }, { id: 'sound', 'aria-pressed': book.quiet ? 'true' : 'false' }),
          button(t('otherLang'), () => { lang = lang === 'en' ? 'hi' : 'en'; keep({ lang }); render(); }, { id: 'lang' })),
        h('h1', {}, stage.name(lang))),
      // What the world answered comes first: below a long sentence it would be off the screen.
      noteBox,
      h('h2', {}, t('notebook')),
      sentenceView(),
      toolView() || '',
      h('div', { class: 'hint' }, button(`✎ ${t('hint')}`, ask, { id: 'hint' }), hintKey ? h('p', { role: 'status' }, t(hintKey)) : false),
    );
  }

  // ---------- places and the notebook ----------

  function next() {
    const i = PLACES.findIndex((p) => p.id === stage.place.id);
    const after = i < 0 ? undefined : PLACES[i + 1] ?? PLACES.find((p) => !(p.id in book.pages));
    if (after) enter(stageOf(after));
    else openPlaces();
  }

  const lawText = (law: Book['pages'][string]['law'], open: Slot[]) =>
    // "The ground pulls …, and its pull is …" is one sentence; the rest stand alone.
    open.map((s, i) => `${i === 0 ? '' : s === 'place' && open[i - 1] === 'weight' ? ', ' : lang === 'hi' ? '। ' : '. '}${t(`q${s[0]!.toUpperCase()}${s.slice(1)}` as Key)} ${t(`${s}_${law[s]}` as Key)}`).join('') + (lang === 'hi' ? '।' : '.');

  function thumb(p: Place) {
    const c = h('canvas', { width: 240, height: 135, 'aria-hidden': 'true' });
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = ART[p.id]!.paper;
    ctx.fillRect(0, 0, 240, 135);
    ctx.scale(0.125, 0.125);
    ART[p.id]!.draw(ctx);
    const path = fly(p.law, p.g, p.k, stageOf(p).proofs[leastThrown([])]);
    ctx.strokeStyle = '#ffd873';
    ctx.lineWidth = 16;
    ctx.beginPath();
    for (const [x, y] of path) ctx.lineTo(x * 74 + 40, 1000 - y * 74);
    ctx.stroke();
    return c;
  }

  function copyNotebook() {
    const lines = PLACES.filter((p) => p.id in book.pages).map((p) => {
      const pg = book.pages[p.id]!;
      return `${say(`p_${p.id}` as Key, lang)}${pg.title ? ` — ${pg.title}` : ''}\n  ${lawText(pg.law, p.open)}`;
    });
    for (const [id, pg] of Object.entries(book.pages)) if (id.startsWith('word:')) lines.push(`${t('blankName', { w: id.slice(5) })}\n  ${lawText(pg.law, Object.keys(SLOTS) as Slot[])}`);
    const url = URL.createObjectURL(new Blob([`${t('fileHead')}\n\n${lines.join('\n\n')}\n`], { type: 'text/plain;charset=utf-8' }));
    const a = h('a', { href: url, download: 'other-laws-notebook.txt' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function blankForm() {
    const status = h('p', { role: 'status' });
    const word = h('input', { id: 'word', value: book.word ?? newWord(lang), maxlength: 24, autocomplete: 'off' });
    const go = () => openWord(word.value, status);
    return h('div', { class: 'blank' },
      h('h2', {}, t('blank')), h('p', {}, t('blankHelp')),
      h('label', {}, t('blankWord'), word),
      h('div', { class: 'row' }, button(t('blankNew'), () => { word.value = newWord(lang); }, { id: 'new-word' }), button(t('blankGo'), () => void go(), { id: 'blank-go', class: 'main' })),
      status);
  }

  async function openWord(typed: string, status: HTMLElement) {
    const w = tidy(typed);
    if (!w) { status.textContent = t('blankNeeds'); return; }
    status.textContent = t('making');
    let made: Blank;
    try {
      made = await makeBlank(w);
    } catch {
      status.textContent = t('blankFailed');
      return;
    }
    if (!dialog.open) return; // they changed their mind
    dialog.close();
    enter(blankStage(made));
  }

  function openPlaces() {
    const solvedPlaces = PLACES.filter((p) => p.id in book.pages);
    const blanks = Object.keys(book.pages).filter((id) => id.startsWith('word:'));
    dialog.replaceChildren(
      h('div', { class: 'row' }, h('h2', {}, t('places')), button(t('close'), () => dialog.close(), { id: 'close' })),
      h('ol', {}, ...PLACES.map((p, i) => h('li', {}, button(`${i + 1}. ${say(`p_${p.id}` as Key, lang)}${p.id in book.pages ? ' ✓' : ''}`, () => { dialog.close(); enter(stageOf(p)); }, { id: `place-${p.id}`, 'aria-current': p.id === stage.place.id ? 'page' : undefined })))),
      blankForm(),
      h('h2', {}, t('bookTitle')),
      solvedPlaces.length || blanks.length
        ? h('div', { class: 'book' }, ...solvedPlaces.map((p) => h('article', {},
          thumb(p),
          h('div', {}, h('h3', {}, say(`p_${p.id}` as Key, lang)), h('p', {}, lawText(book.pages[p.id]!.law, p.open)),
            h('label', {}, t('giveTitle'), h('input', { id: `title-${p.id}`, maxlength: 60, value: book.pages[p.id]!.title, oninput: (e) => keep({ pages: { ...book.pages, [p.id]: { ...book.pages[p.id]!, title: (e.target as HTMLInputElement).value } } }) })),
            h('details', {}, h('summary', {}, t('physicist')), h('p', { class: 'math' }, formula(p.law)))))),
          ...blanks.map((id) => {
            const status = h('p', { role: 'status' });
            return h('article', {}, h('div', {}, h('h3', {}, t('blankName', { w: id.slice(5) })), h('p', {}, lawText(book.pages[id]!.law, Object.keys(SLOTS) as Slot[])),
              button(t('blankOpen'), () => void openWord(id.slice(5), status), { id: `open-${id}` }), status));
          }))
        : h('p', {}, t('bookEmpty')),
      solvedPlaces.length || blanks.length ? button(t('copy'), copyNotebook, { id: 'copy' }) : '',
    );
    dialog.showModal();
  }

  addEventListener('resize', () => { if (fold()) render(); });
  addEventListener('pointerdown', touched, true);
  addEventListener('keydown', touched, true);
  // Text size can change without the window changing.
  new ResizeObserver(() => { if (fold()) render(); }).observe(page);
  const observer = new ResizeObserver(() => { if (view.resize()) draw(); });
  observer.observe(canvas);

  // Pull from anywhere: the band follows how far the finger has moved, not where it started.
  let from: { x: number; y: number; aim: typeof aim } | null = null;
  const pulled = (e: PointerEvent) => {
    const scale = 110 / Math.max(120, Math.min(240, canvas.clientWidth * 0.3));
    const x = (from!.x - e.clientX) * scale, y = (e.clientY - from!.y) * scale;
    const k = Math.min(1, 125 / (Math.hypot(x, y) || 1));
    return { dx: Math.max(-60, Math.min(100, Math.round(x * k))), dy: Math.max(-20, Math.min(110, Math.round(y * k))) };
  };
  /** A tap while a button flies finishes its flight. The proof is never hurried; the last page may be. */
  const finish = () => { if ((flight && !proof) || finale) hurry = true; };
  canvas.addEventListener('pointerdown', (e) => {
    touched();
    if (busy) return finish();
    if (tool === 'thread') {
      const dot = view.dotAt(trails, e.clientX, e.clientY);
      if (dot) {
        if (!thread.from || thread.to) [thread.from, thread.to] = [dot, null];
        else thread.to = dot;
        pluck(440, 0, 0.06, 0.3);
        render();
        draw();
      }
      return;
    }
    clear();
    from = { x: e.clientX, y: e.clientY, aim };
    canvas.setPointerCapture(e.pointerId);
    audio();
  });
  const moved = (e: PointerEvent) => Math.hypot(e.clientX - from!.x, e.clientY - from!.y) > 16;
  canvas.addEventListener('pointermove', (e) => {
    if (!from) return;
    aim = moved(e) ? pulled(e) : from.aim;
    draw();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!from) return;
    // A tap, or a pull taken back, throws nothing.
    const threw = moved(e);
    aim = threw ? pulled(e) : from.aim;
    from = null;
    draw();
    if (threw) void release();
  });
  canvas.addEventListener('pointercancel', () => { from = null; });
  canvas.addEventListener('keydown', (e) => {
    touched();
    if (busy && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { finish(); e.preventDefault(); return; }
    const step = e.shiftKey ? 10 : 2;
    const d = ({ ArrowUp: [0, step], ArrowDown: [0, -step], ArrowRight: [step, 0], ArrowLeft: [-step, 0] } as Record<string, [number, number]>)[e.key];
    if (d && !busy) {
      clear();
      aim = { dx: Math.max(-60, Math.min(100, aim.dx + d[0])), dy: Math.max(-20, Math.min(110, aim.dy + d[1])) };
      live.textContent = t('aim', { x: aim.dx, y: aim.dy });
      draw();
      e.preventDefault();
    }
    if (e.key === 'Enter' || e.key === ' ') { clear(); void release(); e.preventDefault(); }
  });

  /** The law as a physicist would write it, for those who ask. */
  function formula(l: Place['law']) {
    const g = l.weight === 'heavy' ? 'g·m/2' : l.weight === 'light' ? 'g·2/m' : 'g';
    const where = l.place === 'thin' ? ' / (1 + y/5)²' : l.place === 'thick' ? ' · (1 + y/5)' : l.place === 'far' ? ' · (0.4 + x/10)' : '';
    const when = l.time === 'late' ? ',  t > 0.75' : l.time === 'waves' ? ' · (1 + w(t)),  period 1.5' : '';
    const moving = l.motion === 'tires' ? '  −k·v' : l.motion === 'curls' ? '  +k·(−v_y, v_x)' : '';
    return `dv/dt = (0, −${g}${where}${when})${moving}${l.weight === 'sideways' ? ';  v_x(0) ∝ 1/m' : ''}`;
  }

  void document.fonts.load('20px Kalam', 'क a').finally(() => {
    const first = PLACES.find((p) => !(p.id in book.pages)) ?? PLACES[0]!;
    const left = book.away ? undefined : book.word;
    view.resize();
    enter(stageOf(first));
    view.resize();
    draw();
    // The Windows window asks, when it is being checked, whether anything was drawn.
    const host = (window as { ipc?: { postMessage: (m: string) => void } }).ipc;
    if (host && view.painted()) host.postMessage('drawn');
    // A blank page left unfinished is still there.
    if (left) {
      keep({ word: left });
      void makeBlank(left).then((made) => { if (!trails.length && !busy) enter(blankStage(made)); }, () => {});
    }
  });
}

