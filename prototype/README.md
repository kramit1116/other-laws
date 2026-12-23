# Prototype: finding a law

From this folder: `python3 -m http.server 8000`, then http://localhost:8000/?world=0 (also 1 and 2, `&lang=hi` for Hindi).

- `node solve.mjs`: a player with only ruler readings finds each of the 36 laws, and no other law fits.
- `node proofs.mjs`: a proof throw exists for every law at three strengths.
- `node careless.mjs`: random, lazy players; how often a wrong law gets through.
- `node beats.mjs`: the two hums, measured. `node shoot.mjs <folder>`: plays three worlds and takes pictures.

Font: Kalam, SIL Open Font License 1.1, from `@fontsource/kalam`.
