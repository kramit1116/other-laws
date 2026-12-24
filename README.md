# Other Laws · और ही नियम

A game of small worlds where one law of physics is different, and nobody tells you which. Hindi and English.

![A night pond with reeds; a button has flown in a loop, and the player's predicted line lies exactly on it, in gold](docs/screenshot.png)

It is for anyone who was told they are bad at physics. There is nothing to calculate and nothing to type. You throw coat
buttons from a forked twig, watch where the camera's dots crowd together, and fill in a sentence: "A thing left alone
*keeps turning*." Then the game draws, in blue, the future of a throw nobody has made, and the world throws it. If the two
lines are one, you have worked out a law of nature.

**Not tested with real people yet.** Nobody knows whether it is fun.

## Play it

<https://other-laws.vercel.app>

## Run it

```sh
npm install
npm start
```

Then open http://localhost:4173. Node 22 or newer. After one visit it works with no network, and a phone's "Add to Home
Screen" installs it. `npm run build` makes `dist/`,
which any static host can serve.

**Windows:** CI builds `other-laws.exe`, the same game in a window (it needs WebView2, which Windows 10 and 11 have). To
build it yourself on Windows with Rust: `npm run build`, then `cargo build --release` in `src-windows/`.

## What is in it

- Twelve places drawn in coloured pencil, each changing one thing (the last one is ours), in an order where each adds a skill.
- The same throw again with another button in one tap, a wrong law laid over your own trails, and an ending of its own.
- Four gaps in the sentence, 144 possible laws. The notebook works out how strong from your own trails, and gives every
  law, right or wrong, its best chance. A wrong one fails only on something new.
- A thread to measure with, a slow clock, and a pencil that answers only with questions.
- A notebook of what you found, which you can title and copy out as a text file.
- Blank pages: any word makes a new place, the same for everyone who types it.
- No score, no timer, no failure screen.

Keys: arrows aim (Shift for bigger steps), Enter lets go, Tab reaches everything. After each throw a line of text says
where the button went and where the dots crowd, and a parting of the two futures is described in words. That is honest
support for someone who cannot see the picture, not a promise that the game is as good that way.

## How it works

`src/core/` holds the laws, a fixed-step simulation that uses only arithmetic (so every machine gets the same bits), the
fit, and the choice of the proof throw: one that stays on the page, that a ruler reading cannot spoil, and that every other
law misses by three button widths. `src/shell/` draws and listens. All sound is synthesised.

## Checks

```sh
npm run check      # lint, types, physics against exact solutions, then the game in a headless browser
npm run solve      # can every law be found from four throws, and only that one?
npm run careless   # how often would a wrong law look right to someone who throws at random?
npm run generator  # a thousand blank pages
npm run measure    # speed and weight
```

The browser tests play all twelve places to the ending, play by keyboard alone, at 200% text, and with the network off,
and run [axe](https://github.com/dequelabs/axe-core) on the screens.

| Measured | Value | From |
|---|---|---|
| Places and laws solved from four throws, with a clear proof | 12 of 12, 144 of 144 | `results/laws.json` |
| Wrong laws that looked right after 3 or 5 random throws | under 0.1% | `results/careless.json` |
| Blank pages solvable | 1000 of 1000 | `results/generator.json` |
| First load | 251 KB (budget 500) | `results/weight.json` |
| Frames a second, proof running, CPU slowed 4× | about 50 in the middle of 7 runs; single runs from 42 to 60 | `results/speed.json` |
| One fit, CPU slowed 4× | about 35 ms typically, 100 ms at worst over several runs | `results/speed.json` |

The speeds are from a headless browser on the build machine, not from a phone.

## Limits

- Never tried on a real phone, with a real screen reader, or by a person.
- The worlds are toys. Real air, spin and friction are absent; a few laws have cousins in reality and most do not.
- Blank pages change one or two things, which covers 47 of the 144 laws.

Code under the MIT licence. Borrowed work is in [CREDITS.md](CREDITS.md).
