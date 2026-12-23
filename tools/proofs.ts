// The proof throws of the twelve places, worked out once and kept with the code.
import { writeFileSync } from 'node:fs';
import { PLACES } from '../src/core/places.ts';
import { pickProofs } from '../src/core/proof.ts';

const out = Object.fromEntries(PLACES.map((p) => {
  const proofs = pickProofs(p.law, p.g, p.k);
  if (!proofs) throw new Error(`${p.id} has no clear proof`);
  return [p.id, Object.fromEntries(Object.entries(proofs).map(([m, v]) => [m, v.shot]))];
}));
writeFileSync('src/core/proofs.json', `${JSON.stringify(out)}\n`);
console.log('proofs written for', Object.keys(out).length, 'places');
