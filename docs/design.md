# Design: Other Laws

Hindi name: **और ही नियम**.

Built as designed below, with these changes: a gap starts empty, so nothing is answered by default; on a phone the band is pulled
from anywhere on the picture and the verdict sits under it; the third law-gap strengths are fitted within bounds so that one fit
stays under 60 ms on a slowed processor; the Windows program is a small Rust `wry` window (the fallback named under "How it is
built") with the web build inside it; hand-made places keep their proofs in `src/core/proofs.json`.

## Who it is for

Someone who was told at fourteen that they are bad at physics, and believed it. They like looking at things. They will leave at the
first formula, the first "incorrect", the first number they are asked to type. So there are none.

## The moment

They have watched a few buttons fly in a place where something is off. They fill in a sentence: "A thing left alone *keeps
turning*." The game draws, in blue pencil, the future of a throw nobody has made: a loop. Then the world throws it. The orange
light runs along the blue line, all the way round the loop, and never leaves it. The two hums become one note. The line turns gold.

*You worked out a law of nature.*

## How it plays

1. **Arrive** in a small place drawn in coloured pencil. There is a forked twig, three coat buttons (light, middle, heavy) and nothing else. No text explains.
2. **Play.** Pull back, let go. The trail camera leaves a flash every quarter second, so speed can be *seen*: crowded dots are slow. The last five trails stay.
3. **Notice and measure.** The page edge is a ruler. Two more instruments arrive later: the **thread** (lay it between two dots, it says how
   long) and the **slow clock** (watch a trail again, slowly, and stop it).
4. **Write the law.** A sentence with gaps, filled from word tiles. Early places have one gap and the rest is already written; later ones have all.
5. **Draw the future.** From three throws on, one button draws what the player's law says about a new throw, then the world makes it.
6. **Wrong** is a picture and a question: both paths stay, a thread joins them where they part, and one line asks where to look
   ("Are the dots as crowded high up as low down?"). Change a tile and try again. Nothing counts attempts.
7. **Right** goes in the notebook: a small drawing of the place, the law in the player's own sentence, the gold line. They can write a title for it.

Free play stays open for ever in every place.

### The idea that makes it fair

The player chooses the *form* of the law. The notebook works out *how strong* from the trails they took, and gives **every** law, right or
wrong, its best chance. So a wrong law can look fine on trails already seen and still fail on a new one. That is the real
lesson of science, and nobody has to say it.

## Added after the first review

Each trail ends in its own button, holes and all. A throw can be made again with another button in one tap, and a flight finished with a tap. A law
that missed can be laid over the trails. A gap already answered folds to a line where there are three or more. Each place
says one thing of its own when solved. Before the last words the city's lights come on and every law found crosses the sky.
A tablet held upright is one column.

## What the prototype showed

A prototype (in the history at `7d624fc`) had three places, the notebook, the sound and the solver. It was played by a script and looked at in pictures; **no person has tried it.**

- It works: from readings to the nearest tenth, a bot with four throws finds each of the 36 laws, and the next best law is clearly worse.
- **A law must be strong enough to matter.** "Slows down" at strength zero *is* "keeps going". Every tile needs a smallest strength (`WEAKEST`).
- **The proof throw must be chosen, not hand-placed.** My first one left the picture, so the moment was invisible; an automatic one that
  only looked for difference shot straight up. `pickProof` now asks: in the picture, lands, at least three button-widths from any
  other law, not too delicate; and of those, the most beautiful.
- **Ask for the button thrown least.** With one fixed proof, someone who only threw the middle button got a wrong law past it in about 2% of tries, nearly all
  about weight. With the least-thrown button it was 0.2% or less.
- **A right law can miss** when there are few trails: after three throws of one button, 4 of 72. Never call that wrong. The page then says
  "Your law has the right shape. One more trail will settle how strong it is."
- The joining hums can be measured: with a wrong law the loudness drops to 35% as the notes beat; with the right one it stays above 65%.
- Weak points to solve in the build: black bars above and below the picture (draw more sky, not bars); on a phone the page is long and
  the buttons sit below it (keep the two main buttons in reach, under the picture); blue on a dark hill is a little quiet.

## The laws

One tile from each gap; the first is how it is at home. Tiles marked + are new since the prototype.

| Gap | Tiles |
|---|---|
| The ground pulls | every button alike / heavy ones faster / light ones faster / + all alike, but heavy ones hardly go sideways |
| and its pull is | the same everywhere / weaker higher up / stronger higher up / stronger to the right |
| A thing left alone | keeps going / slows down / keeps turning |
| The pull is there + | always / only after a while / in waves |

That is 144 laws. If any two cannot be told apart by `solve`, or a law has no clear proof, change the numbers or drop a tile; do not lower the bar.
"Slows down", when strong, is the world where force gives speed and not acceleration: a falling thing soon falls evenly. In "sideways",
the launch speed to the side is divided by weight.

### Twelve places

| # | Place | What is different | Open gaps | What it adds |
|---|---|---|---|---|
| 1 | Terraced fields, an evening sun | heavy faster | 1 | the loop itself |
| 2 | A courtyard with washing lines | light faster | 1 | do not trust yourself: it is the other way |
| 3 | Tall chimneys at night | weaker higher up | 2 | read crowded dots; the thread |
| 4 | A honey-yellow pond bottom | slows down | 2 | |
| 5 | Reeds and still water | keeps turning | 3 | the first loop |
| 6 | A slope of wind-bent pines | stronger to the right | 3 | throw it both ways |
| 7 | A stairwell seen from the side | stronger higher up | 3 | the slow clock |
| 8 | A railway yard in fog | heavy ones hardly go sideways | 3 | same fall, different reach |
| 9 | A clock tower | the pull starts after a while | 4 | *when* matters too |
| 10 | A harbour at spring tide | the pull comes in waves | 4 | |
| 11 | A garden inside a greenhouse | two things at once: turning, and weaker higher up | 4 | all the skills together |
| 12 | A rooftop with a water tank, kites and a cricket ball | nothing. This is home | 4 | |

In place 12 many people expect heavy things to fall faster. The place answers no, and the notebook ends:
*"This one is yours. You found it yourself."* A small line below says that real air slows light things, and that here there is no air.

**After that, the blank pages:** endless places from a seed, with one or two gaps changed, a place drawn from mixed parts, checked by the
solver before it is shown. A seed is a short word that can be told to a friend. No daily streak.

### Hints

A pencil in the margin, asked for and never offered twice. Three questions for each gap, from wide to near, all questions: "Throw
the light one and the heavy one the same way. Same curve?" There is no "show answer"; the third question names the two trails to compare.

## Look

A **night notebook**: coloured pencil on dark paper, because light trails need the dark. Every place is hatched stroke by stroke from a seed (`src/shell/art.ts`).
Things that belong to the world are pencil; things that move are light.

| Role | Colour |
|---|---|
| Paper, page | `#1b2224`, `#232c2e` |
| Words, ruler | chalk `#f1ead8`; quiet words `#a9b3ac` |
| The world's button and its path | ember `#ff8a5c`, a solid line |
| Your law and its future | pencil blue `#8fd8e0`, a dashed line |
| When they are one | gold `#ffd873`, a thick line |

Each place has two or three colours of its own, never those three. Lettering is Kalam, a handwriting face with Latin and Devanagari by the same hand. Weights
are the holes in the button (1, 2, 4) and the size, so nothing depends on colour. When a place is solved, its pencil comes alive a
little: reeds sway, smoke rises, a light goes on in the hut. With reduced motion it only becomes brighter.

## Sound

Made in code. Each place has one quiet sound of its own (water, a far train, crickets) and long silences. A flying button hums the height it is at. In
the proof the drawn future hums as well: apart, they grate; close, they beat; together, they are one still note, then four plucked strings. A lighter
button plucks higher. The mute button is always in the same corner, and nothing needs sound to be understood.

## How it is built

- TypeScript and Vite, no framework, Canvas 2D for the place and ordinary HTML for the page, so the notebook works with a screen reader.
- `src/core/` has no drawing and no clock: laws, `fly`, `fit`, `pickProofs`, the generator, the solver. Fixed steps, and only + - * / in
  the physics (waves are made from a polynomial, not `Math.sin`), so every machine gets the same bits.
- The proofs of the twelve places are computed at build time; generated places compute theirs in a worker.
- **Keyboard**: arrows aim, Enter lets go, Tab reaches everything. **Without sight**: after each throw a line of text says where it went, how high,
  how long, and where the dots crowd; the comparison is in words as well. That is honest support, not a promise that it is as good; say so in the README.
- **Windows**: the same build in a Tauri window, one `.exe`, made and started once in CI. Check first in the session with `cargo check` for the gnu target. If
  Tauri fights back for a whole run, ship a small Rust `.exe` with `wry` instead.
- Saves are one small record on the device; "Copy my notebook" gives a text file with the laws found. No network calls.
- Budget: first load under 500 KB (Kalam Devanagari is about 110 KB a weight; load bold only if it is needed). 60 frames a second at 1440 px with a proof running, on
  4x slowed CPU at least 30; one fit under 60 ms on the same slowed CPU.

## Choices not taken

- **Sliders for the strength**: then it is a fitting task with a cursor, and the interesting question disappears.
- **Formulas as a reward**: the very thing that sent this person away. A small folded corner on a solved page may show it to those who ask: "How a physicist writes this".
- **3D**: a path you must judge by eye is clear in 2D and guesswork in 3D.
- **Stars, attempts, targets to hit**: they turn noticing into aiming.
- **Showing the law's line over old trails before the proof**: honest, but then people click tiles until it fits and never look.
  It may be offered *after* a wrong proof, as "lay it over my trails".

## Risks

| Risk | What we do |
|---|---|
| People click through tiles without looking | one new throw for each try, up to 144 laws later on; watch for it with people |
| Place 1 is too quiet and they do not know what to do | the twig sways once and a ghost hand pulls back, only if nothing is touched for 6 seconds |
| Someone feels stupid | wrong is never written; the world "went its own way" |
| It teaches wrong physics | place 12 and the ending; About says which places have cousins in reality (turning: a charge near a magnet; slowing: things in honey). Source each one |
| The generator makes dull places | bot rejects a place if its proof is short or its law is close to home |

## Milestones

1. **One whole place.** App, core with tests, place 1 from arrival to gold line, sound, phone and desktop layout, both languages. *Check:* exact solutions for home, slowing
   and turning laws; a browser test plays wrong then right by pointer and again by keyboard; pictures at 390, 820 and 1440 px with no bars and both buttons in view.
2. **All laws.** The new tiles, 144 laws. *Check:* `npm run solve` writes `results/laws.json`: every law found from four throws, every one with a clear proof,
   true law within half the tolerance; `npm run careless`: wrong laws passing under 0.5%, and a true law that misses always gets the "one more trail" words.
3. **Places 2 to 6**, with their pencil life, the thread, hints. *Check:* solver plays each with the player's instruments only; look at each picture next to
   the others: could you tell them apart as thumbnails?
4. **Places 7 to 12**, slow clock, the notebook, the ending. *Check:* a bot plays the whole game from start to end in the browser; the ending is seen in pictures.
5. **Blank pages.** *Check:* 1,000 seeds: all solvable, all with a clear proof, time to make one in `results/generator.json`.
6. **Everyone, everywhere.** Screen reader text, reduced motion, 200% text, offline web app, Windows build, speed figures in `results/`. Then "Done means" in RULES.md.

`docs/for-people.md` asks the owner: what did you do in the first minute without help; when did you first say "oh"; did you ever feel tested; did the
two notes joining feel like anything; does the Hindi sound like a person talking.
