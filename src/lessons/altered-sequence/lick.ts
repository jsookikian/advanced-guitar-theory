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
// neck from root position: Shape 1 (frets 4 to 8, the root on string 6 at fret 5) starts on G, the ♭7, and each shape starts one scale
// note higher. Shape 1 is the one the lesson teaches (`HOME`); Shape 4 is the line as first written (SOURCE), from the ♯9 at frets 9 to
// 13. Shapes 1 to 3 are an octave below where the line is written, so they stay on the neck. Every position has at most three scale
// notes on a string (four is too many to teach from); only the other set's last note reaches below it, to finish the line.
const at = (steps: number, p: number, shift = 0): ShapeDef => ({ shift, p, stretch: true, steps });
// In root position the ♭5 is played on string 3 at fret 8, not string 2 at fret 4, so the hand stays at frets 5 to 8 (only the 3 on
// string 5 sits a fret below).
const FLAT5_ON_3 = (fr: [number, number][]): [number, number][] => fr.map(([str, f]): [number, number] => (str === 2 && f === 4 ? [3, 8] : [str, f]));
const pinned = (d: ShapeDef): ShapeDef => {
  const spots = fitAt(transposeIn(LICK, d.steps ?? 0).map((m: number) => m + d.shift), d.p, true);
  if (!spots) throw new Error(`no fingering at fret ${d.p}`);
  return { ...d, frets: FLAT5_ON_3(spots.map((x: Spot): [number, number] => [6 - x.s, x.f])) };
};
export const SHAPES: ShapeDef[] = [pinned(at(4, 4, -12)), at(5, 6, -12), at(6, 8, -12), { ...at(0, 9), note: "the sequence as written" }, at(1, 11), at(2, 13), at(3, 14)];
export const HOME = 0;

// The other set: in each shape's hand position, the sequence started one scale step lower (from the ♭13 in Shape 1 instead of the ♭7), so
// its cells start on the notes the first set skips. Every note but the last fits the position; the last, on string 6, is reached for
// below it unless it fits as it is.
const reachLast = (d: ShapeDef): ShapeDef => {
  const steps = (d.steps ?? 0) - 1;
  const ps = transposeIn(LICK, steps).map((m: number) => m + d.shift);
  const all = fitAt(ps, d.p, true);
  const body = all ?? fitAt(ps.slice(0, -1), d.p, true);
  if (!body) throw new Error(`the lower set does not fit at fret ${d.p}`);
  const spots = all ?? [...body, { s: 0, f: ps[ps.length - 1] - OPEN_MIDI[0] }];
  return { ...d, steps, note: undefined, frets: spots.map((x: Spot): [number, number] => [6 - x.s, x.f]) };
};
export const LOWER: ShapeDef[] = SHAPES.map(reachLast).map((d: ShapeDef, i: number): ShapeDef => (i === 0 && d.frets ? { ...d, frets: FLAT5_ON_3(d.frets) } : d));

// One piece per cell, a beat each.
export const GROUPS: [number, number][] = Array.from({ length: CELLS }, (_: unknown, k: number): [number, number] => [4 * k, 4 * k + 4]);
