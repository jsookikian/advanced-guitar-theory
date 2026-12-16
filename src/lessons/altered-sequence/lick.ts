import { OPEN_MIDI } from "../../shared/drop/theory";
import { LABELS, ALTERED, transposeIn, fitAt } from "../../shared/lick/theory";
import type { Lick, LickChord, LickNote, ShapeDef, Spot } from "../../shared/lick/theory";

// A sequence down A altered (A B♭ C D♭ E♭ F G), from string 2 to string 6 at frets 9 to 13. Every step is a step of the scale, not a fixed
// interval. A cell is four notes: a start, up a 4th, then down a 3rd and down a 3rd; one more step down is the next cell's start, so the
// starts fall by 3rds (C, A, F, D♭, B♭, G, E♭) and every note of the scale starts one cell. The three falling 3rds of each cell are a triad
// of the scale, played from the top. Starting one step lower (B♭, the ♭9) gives the other set of starts (B♭ G E♭ C A F D♭): see
// LOWER. Straight 16ths, a cell a beat, over A7(alt) only; the last note is held so the line is two bars long.
export const SOURCE: [number, number][] = [
  [2, 13], [1, 13], [1, 9], [2, 11],
  [2, 10], [1, 9], [2, 11], [3, 12],
  [3, 10], [2, 11], [3, 12], [4, 13],
  [4, 11], [3, 12], [4, 13], [4, 10],
  [5, 13], [4, 13], [4, 10], [5, 12],
  [5, 10], [4, 10], [5, 12], [6, 13],
  [6, 11], [5, 12], [6, 13], [6, 9],
];
export const CELLS = 7;

// The cell in scale steps from its start, and how far the next start is from this one.
export const CELL = [0, 3, 1, -1];
export const NEXT = -2;

const A7ALT: LickChord = { root: 9, rootName: "A", name: "A7(alt)", labels: LABELS.alt, scale: ALTERED, scaleName: "A Altered" };

export const LICK: Lick = {
  chords: [A7ALT],
  notes: SOURCE.map(([str, f], i): LickNote => ({ midi: OPEN_MIDI[6 - str] + f, at: i, len: i === SOURCE.length - 1 ? 5 : 1, chord: 0 })),
};

// The sequence started on each note of the scale, each in one hand position on all six strings, each pitch in one place, numbered up the
// neck: Shape 1 starts on F (frets 2 to 6) and each shape starts one scale note higher. Shape 5 is the line as written (`HOME`). F to B♭ are
// an octave below where the line is written, so they stay on the neck. Every position has at most three scale notes on a string (four
// is too many to teach from); only the other set's last note reaches below it, to finish the line.
const at = (steps: number, p: number, shift = 0): ShapeDef => ({ shift, p, stretch: true, steps });
export const SHAPES: ShapeDef[] = [at(3, 2, -12), at(4, 4, -12), at(5, 6, -12), at(6, 8, -12), { ...at(0, 9), note: "the sequence as written" }, at(1, 11), at(2, 13)];
export const HOME = 4;

// The other set: in each shape's hand position, the sequence started one scale step lower (from the ♭9 in Shape 5 instead of the ♯9), so
// its cells start on the notes the first set skips. Every note but the last fits the position; the last, on string 6, is reached for
// below it (one fret, two in Shapes 6 and 7) unless it fits as it is.
const reachLast = (d: ShapeDef): ShapeDef => {
  const steps = (d.steps ?? 0) - 1;
  const ps = transposeIn(LICK, steps).map((m: number) => m + d.shift);
  const all = fitAt(ps, d.p, true);
  const body = all ?? fitAt(ps.slice(0, -1), d.p, true);
  if (!body) throw new Error(`the lower set does not fit at fret ${d.p}`);
  const spots = all ?? [...body, { s: 0, f: ps[ps.length - 1] - OPEN_MIDI[0] }];
  return { ...d, steps, note: undefined, frets: spots.map((x: Spot): [number, number] => [6 - x.s, x.f]) };
};
export const LOWER: ShapeDef[] = SHAPES.map(reachLast);

// One piece per cell, a beat each.
export const GROUPS: [number, number][] = Array.from({ length: CELLS }, (_: unknown, k: number): [number, number] => [4 * k, 4 * k + 4]);
