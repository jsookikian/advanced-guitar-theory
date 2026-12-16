import { OPEN_MIDI } from "../../shared/drop/theory";
import { LABELS, ALTERED } from "../../shared/lick/theory";
import type { Lick, LickChord, LickNote, ShapeDef } from "../../shared/lick/theory";

// The lick, A7(alt) to D-7, transcribed from its tab: [string number, fret, start in 16ths, length in 16ths]. A pickup of two 16ths after
// rests, a bar of 16ths over A7(alt), then four 16ths and a half note over D-7, ending on its root. Frets 5 to 8 on strings 4 to 1.
export const SOURCE: [number, number, number, number][] = [
  [3, 5, -2, 1], [4, 7, -1, 1],
  [4, 8, 0, 1], [3, 5, 1, 1], [3, 6, 2, 1], [2, 6, 3, 1],
  [1, 5, 4, 1], [1, 8, 5, 1], [2, 8, 6, 1], [1, 8, 7, 1],
  [1, 5, 8, 1], [2, 6, 9, 1], [3, 8, 10, 1], [2, 8, 11, 1],
  [2, 6, 12, 1], [3, 6, 13, 1], [3, 5, 14, 1], [4, 8, 15, 1],
  [4, 6, 16, 1], [4, 7, 17, 1], [2, 5, 18, 1], [4, 7, 19, 1], [3, 7, 20, 8],
];
// A written-out transposition of it (frets 13 to 17 on strings 4 to 1): the A7(alt) bar moved two notes down the scale and up an octave,
// starting on the root, with its own D-7 bar (9, 11, ♭7, 11, 5).
export const WRITTEN_UP: [number, number][] = [
  [3, 14], [4, 15], [4, 17], [3, 14], [3, 15], [2, 14], [1, 13], [1, 17], [2, 16], [1, 17], [1, 13], [2, 14],
  [3, 17], [2, 16], [2, 14], [3, 15], [3, 14], [4, 17], [4, 14], [4, 17], [2, 13], [4, 17], [3, 14],
];

const A7ALT: LickChord = { root: 9, rootName: "A", name: "A7(alt)", labels: LABELS.alt, scale: ALTERED, scaleName: "A Altered" };
// The D-7 bar moves through D natural minor (the key's one flat), the same number of notes as the A7(alt) bar moves through its scale.
const DM7: LickChord = { root: 2, rootName: "D", name: "D-7", labels: LABELS.m7, scale: [0, 2, 3, 5, 7, 8, 10], scaleName: "D Minor" };

export const LICK: Lick = {
  chords: [A7ALT, DM7],
  notes: SOURCE.map(([str, f, at, len]): LickNote => ({ midi: OPEN_MIDI[6 - str] + f, at, len, chord: at >= 16 ? 1 : 0 })),
};

// The lick in each shape, up the neck, all on strings 4 to 1 (D to high E). Shape n moves the whole lick n - 1 notes up its scales
// (`steps`): the A7(alt) bar through the altered scale, the D-7 bar through D minor. Seven notes in the scale make seven shapes; the
// eighth would be Shape 1 an octave up. Shape 6's A7(alt) bar is the written-out transposition. In every shape a pitch has one place.
const D_TO_E = [4, 3, 2, 1];
const at = (steps: number, p: number): ShapeDef => ({ shift: 0, p, stretch: true, strings: D_TO_E, adjust: true, steps });
export const SHAPES: ShapeDef[] = [
  { ...at(0, 5), note: "the lick as written" },
  at(1, 5),
  at(2, 7),
  at(3, 9),
  at(4, 11),
  { ...at(5, 13), note: "the same A7(alt) bar as the written-out transposition" },
  at(6, 14),
];

// The lick step walks it in these pieces: the pickup, the four beats over A7(alt), and the bar of D-7.
export const GROUPS: [number, number][] = [[0, 2], [2, 6], [6, 10], [10, 14], [14, 18], [18, 23]];
