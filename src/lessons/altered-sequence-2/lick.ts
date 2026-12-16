import { LABELS, ALTERED, transposeIn, fitAt } from "../../shared/lick/theory";
import type { Lick, LickChord, LickNote, ShapeDef, Spot } from "../../shared/lick/theory";

// A second sequence down A altered (A B♭ C D♭ E♭ F G), from notes 8 to 13 of the first altered lick: ♯9 ♭7 ♯9 R ♭13 ♭5 (C G C A F E♭,
// string 1 fret 8 to string 3 fret 8). Every move is counted in notes of the scale: down a 4th, back up, then down a 3rd, a 3rd and a step.
// The next cell starts on the note the cell leapt down to, a 4th below its start, so the starts fall by 4ths: ♯9 ♭7 3 R. Four cells in
// root position (frets 4 to 8), from string 1 down to string 6, ending on the ♯9 at string 6 fret 8. Over A7(alt) only.
export const CELL = [0, -3, 0, -2, -4, -5];
export const NEXT = -3;
export const CELLS = 4;
// Scale steps from A4 to the first note (C5), and the scale's notes in semitones above A.
const START = 2;
const STEP = [0, 1, 3, 4, 6, 8, 10];
const pitch = (d: number): number => 69 + 12 * Math.floor(d / 7) + STEP[((d % 7) + 7) % 7];
export const DEGREES: number[] = Array.from({ length: CELLS }, (_: unknown, k: number) => CELL.map((c: number) => START + NEXT * k + c)).flat();

// The rhythm is still being chosen: each cell is the first note on its own, then five more together ("ba ba-da-da-da-da"). Four ways to
// play it, picked by ?rhythm= in the page's address (a temporary switch on the page sets it):
//   q: the first note a quarter, the five a quintuplet on the next beat; a cell is half a bar, so the line is two bars.
//   e: the first note an 8th, then five 16ths; a cell is 7 16ths, so the cells drift against the beat.
//   r: the first note a 16th, a 16th rest, then five 16ths.
//   f: as r, with a 16th rest after the five; a cell is half a bar again.
// Times in 16ths; the last note is held to the end of bar 2.
export type RhythmId = "q" | "e" | "r" | "f";
export const RHYTHMS: { id: RhythmId; name: string }[] = [
  { id: "q", name: "Quarter + 5 in a beat" },
  { id: "e", name: "8th + five 16ths" },
  { id: "r", name: "16th, rest, five 16ths" },
  { id: "f", name: "16th, rest, five 16ths, rest" },
];
const timesFor = (id: RhythmId): [number, number][] => {
  const out: [number, number][] = [];
  for (let k = 0; k < CELLS; k++) {
    if (id === "q") {
      out.push([8 * k, 4]);
      for (let j = 0; j < 5; j++) out.push([8 * k + 4 + (4 * j) / 5, 4 / 5]);
    } else {
      // "f" rests a 16th after the five too, so each cell fills half a bar.
      const cell = id === "f" ? 8 : 7;
      out.push([cell * k, id === "e" ? 2 : 1]);
      for (let j = 0; j < 5; j++) out.push([cell * k + 2 + j, 1]);
    }
  }
  const [at] = out[out.length - 1];
  out[out.length - 1] = [at, 32 - at];
  return out;
};
const asked = typeof location !== "undefined" ? new URLSearchParams(location.search).get("rhythm") : null;
export const RHYTHM: RhythmId = asked === "e" || asked === "r" || asked === "f" ? asked : "q";

const A7ALT: LickChord = { root: 9, rootName: "A", name: "A7(alt)", labels: LABELS.alt, scale: ALTERED, scaleName: "A Altered" };

export const lickFor = (id: RhythmId): Lick => ({
  chords: [A7ALT],
  notes: timesFor(id).map(([at, len], i: number): LickNote => ({ midi: pitch(DEGREES[i]), at, len, chord: 0 })),
});
export const LICK: Lick = lickFor(RHYTHM);

// The line started on each note of the scale, each in one hand position on all six strings, each pitch in one place, numbered up the neck
// from root position: Shape 1 (frets 4 to 8, the root on string 6 at fret 5) starts on the ♯9 and is the one the lesson teaches (`HOME`);
// each shape starts one scale note higher. The same hand positions as the first sequence. At most three notes on a string, in the line and
// in its scale box.
const at = (steps: number, p: number): ShapeDef => ({ shift: 0, p, stretch: true, steps });
// In root position the ♭5 is played on string 3 at fret 8, not string 2 at fret 4, so the hand stays at frets 5 to 8 (only the 3 on
// string 5 sits a fret below).
const FLAT5_ON_3 = (fr: [number, number][]): [number, number][] => fr.map(([str, f]): [number, number] => (str === 2 && f === 4 ? [3, 8] : [str, f]));
const pinned = (d: ShapeDef): ShapeDef => {
  const spots = fitAt(transposeIn(LICK, d.steps ?? 0).map((m: number) => m + d.shift), d.p, true);
  if (!spots) throw new Error(`no fingering at fret ${d.p}`);
  return { ...d, frets: FLAT5_ON_3(spots.map((x: Spot): [number, number] => [6 - x.s, x.f])) };
};
export const SHAPES: ShapeDef[] = [pinned(at(0, 4)), at(1, 6), at(2, 8), at(3, 9), at(4, 11), at(5, 13), at(6, 14)];
export const HOME = 0;

// The other set: in each shape's hand position, the line started one scale step lower (from the ♭9 in Shape 1 instead of the ♯9), so its
// cells start on the notes the first set skips. It fits each position as it is.
export const LOWER: ShapeDef[] = SHAPES.map((d: ShapeDef, i: number): ShapeDef => {
  const def: ShapeDef = { shift: d.shift, p: d.p, stretch: true, steps: (d.steps ?? 0) - 1 };
  return i === 0 ? pinned(def) : def;
});

// One piece per cell.
export const GROUPS: [number, number][] = Array.from({ length: CELLS }, (_: unknown, k: number): [number, number] => [6 * k, 6 * k + 6]);
