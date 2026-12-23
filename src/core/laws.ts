// A law is one tile from each gap. The first tile of each gap is how it is at home.
export const SLOTS = {
  weight: ['same', 'heavy', 'light', 'sideways'], // which button is pulled harder
  place: ['even', 'thin', 'thick', 'far'], //        how the pull changes from place to place
  motion: ['keeps', 'tires', 'curls'], //            what a moving thing does when left alone
  time: ['always', 'late', 'waves'], //              when the pull is there
} as const;

export type Slot = keyof typeof SLOTS;
export type Law = { [K in Slot]: (typeof SLOTS)[K][number] };
export const SLOT_NAMES = Object.keys(SLOTS) as Slot[];
export const HOME: Law = { weight: 'same', place: 'even', motion: 'keeps', time: 'always' };

export const allLaws = (): Law[] =>
  SLOTS.weight.flatMap((weight) =>
    SLOTS.place.flatMap((place) => SLOTS.motion.flatMap((motion) => SLOTS.time.map((time) => ({ weight, place, motion, time })))));

export const lawName = (l: Law) => SLOT_NAMES.map((s) => l[s]).join('+');
export const same = (a: Law, b: Law) => SLOT_NAMES.every((s) => a[s] === b[s]);
/** The gaps where two laws disagree. */
export const differ = (a: Law, b: Law) => SLOT_NAMES.filter((s) => a[s] !== b[s]);

/** A world that slows or turns does so enough to be seen; any less would be the same as home. */
export const WEAKEST = 0.35;
