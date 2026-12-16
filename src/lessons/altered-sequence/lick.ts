import { OPEN_MIDI } from "../../shared/drop/theory";
import { LABELS, ALTERED } from "../../shared/lick/theory";
import type { Lick, LickChord, LickNote, ShapeDef } from "../../shared/lick/theory";

// A sequence down A altered (A B♭ C D♭ E♭ F G), from string 2 to string 6 at frets 9 to 13. Every step is a step of the scale, not a fixed
// interval. A cell is four notes: a start, up a 4th, then down a 3rd and down a 3rd; one more step down is the next cell's start, so the
// starts fall by 3rds (C, A, F, D♭, B♭, G, E♭) and every note of the scale starts one cell. The three falling 3rds of each cell are a triad
// of the scale, played from the top. Straight 16ths, a cell a beat, over A7(alt) only; the last note is held so the line is two bars long.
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

// The sequence started on each note of the scale, each in one hand position on all six strings, each pitch in one place. Shape n starts
// n - 1 notes higher; Shapes 1 to 4 climb from fret 9 to fret 18, and Shapes 5 to 7 are an octave down (frets 4 to 11), climbing back to
// Shape 1.
const at = (steps: number, p: number, shift = 0): ShapeDef => ({ shift, p, stretch: true, steps });
export const SHAPES: ShapeDef[] = [
  { ...at(0, 9), note: "the sequence as written" },
  at(1, 11),
  at(2, 13),
  at(3, 14),
  { ...at(4, 4, -12), note: "an octave down" },
  { ...at(5, 5, -12), note: "an octave down" },
  { ...at(6, 7, -12), note: "an octave down" },
];

// One piece per cell, a beat each.
export const GROUPS: [number, number][] = Array.from({ length: CELLS }, (_: unknown, k: number): [number, number] => [4 * k, 4 * k + 4]);
