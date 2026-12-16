import type { ReactNode } from "grok/canvas";
import { makeLickLesson } from "../../shared/lick/LickLesson";
import type { Words, Say } from "../../shared/lick/LickLesson";
import { ivOf } from "../../shared/lick/theory";
import type { Shape } from "../../shared/lick/theory";
import { OPEN_MIDI } from "../../shared/drop/theory";
import { chordSymbol, titleNodes } from "../../shared/notation";
import { LICK, SHAPES, LOWER, HOME, GROUPS, CELLS, SOURCE } from "./lick";

// Lick Study: a sequence down A altered, a four-note cell repeated a 3rd lower each time, in two sets (from the ♯9 or one step lower, from
// the ♭9). The notes and the seven hand positions are in lick.ts; the screen is the shared Lick lesson (src/shared/lick). This file is the
// lesson's own words.
const A7 = LICK.chords[0];
// A triad's name in the text, lettered like a chord (chordify leaves a bare major triad, "E♭", as plain text).
const triad = (root: string, kind: "maj" | "min" | "dim" | "aug"): ReactNode => <span style={{ whiteSpace: "nowrap" }}>{titleNodes(chordSymbol(root, kind))}</span>;
const ivAt = (s: Shape, i: number): string => ivOf(A7, OPEN_MIDI[s.spots[i].s] + s.spots[i].f);
// Places of the written line (string number, fret), for the Scale beats that walk through it.
const at = (...i: number[]): [number, number][] => i.map((k: number) => SOURCE[k]);

const shapeLine = (w: Words, s: Shape, i: number, lower: boolean): ReactNode => {
  const n = s.spots.length - 1;
  const first = s.spots[0];
  const last = s.spots[n];
  const bodyLo = Math.min(...s.spots.slice(0, n).map((x: { f: number }) => x.f));
  const reach = last.f < bodyLo ? <> Reach down to fret {last.f} for the last note.</> : null;
  const where = <>from the {w.ip(ivAt(s, 0))} at fret {first.f} of string {6 - first.s} down to the {w.ip(ivAt(s, n))}</>;
  const frets = <>frets {i === HOME || !reach ? s.lo : bodyLo} to {s.hi}</>;
  if (i === HOME) return lower
    ? <>Shape {i + 1}, Sequence B: the same {frets}, {where}.{reach}</>
    : <>Shape {i + 1} is the sequence as written: {frets}, {where}.</>;
  return <>Shape {i + 1}: {where}, {frets}.{reach}{i === 0 && !lower ? <> Each shape starts a note higher; Shape {HOME + 1} is the one you learned.</> : null}</>;
};

export default makeLickLesson({
  id: "altered-sequence",
  title: "Lick Study: Altered Sequence",
  lick: LICK,
  shapes: SHAPES,
  home: HOME,
  groups: GROUPS,
  pieceNames: Array.from({ length: CELLS }, (_: unknown, k: number) => `cell ${k + 1}`),
  chunkTip: "One chip per cell, a beat each. Tap one to play just that cell, or drag across to take a run. The rest dims; Hear it, Loop and the arrows stay inside it.",
  scale: ({ ip, np, list, ch }: Words) => [
    // First the scale where it is usually learned, from the root on string 6 at fret 5 (as in the first altered lick), with the 3 on
    // string 5 a fret below.
    { focus: "all", frets: [5, 8], add: [[5, 4]], text: <>The altered scale, from the {ip("R")} on string 6 at fret 5. Seven notes: {list(["R", "♭9", "♯9", "3", "♭5", "♭13", "♭7"])}.</>, sub: "the scale at fret 5" },
    { focus: ["R", "3", "♭7"], frets: [5, 8], add: [[5, 4]], text: <>The {ip("R")}, {ip("3")} and {ip("♭7")} are the chord, {ch("A7")}. Everything else is tension.</>, sub: "the chord tones" },
    { focus: ["♭9", "♯9", "♭5", "♭13"], frets: [5, 8], add: [[5, 4]], text: <>Both 9s are altered, {ip("♭9")} and {ip("♯9")}, and both 5ths, {ip("♭5")} and {ip("♭13")}: no plain {ip("9")} or {ip("5")}.</>, sub: "the altered notes" },
    // The four tensions and the ♭7 are E♭ major pentatonic, the major pentatonic a tritone above the root.
    { focus: ["♭9", "♯9", "♭5", "♭13", "♭7"], frets: [5, 8], add: [[5, 4]], text: <>Add the {ip("♭7")} and those five notes are {np("E♭")} major pentatonic: {np("E♭")} {np("F")} {np("G")} {np("B♭")} {np("C")}. This shape is basically that pentatonic box, a tritone above the {ip("R")}.</>, sub: "E♭ major pentatonic" },
    { focus: "all", text: <>The line lives higher up: the same notes at frets 9 to 13, across all six strings. It runs down from string 2 to string 6.</>, sub: "frets 9 to 13, all six strings" },
    // The ♯9 on string 2, then the 3, ♭5 and ♭13 on string 1: a diatonic 4th, counted in notes of the scale.
    { focus: [], at: [SOURCE[0], [1, 9], [1, 11], SOURCE[1]], text: <>Up a 4th here is diatonic: four notes up the scale, whatever the interval. From the {ip("♯9")}: {list(["♯9", "3", "♭5", "♭13"])}. From the {ip("3")} the same count lands on the {ip("♭7")}, a tritone.</>, sub: "up a 4th, diatonically" },
    { focus: [], at: at(0, 1, 2, 3), text: <>The cell: up a 4th from the {ip("♯9")} to the {ip("♭13")}, then down a 3rd twice, to the {ip("3")} and {ip("♭9")}. Those three are a {triad("B♭", "min")} triad.</>, sub: "the cell" },
    { focus: [], at: at(0, 4, 8, 12, 16, 20, 24), text: <>Each cell starts a 3rd below the last: {list(["♯9", "R", "♭13", "3", "♭9", "♭7", "♭5"])}. Sequence B starts a step lower, on the {ip("♭9")}, and takes the starts in between.</>, sub: "Sequence A and Sequence B" },
  ],
  pieces: ({ ip, np, ch }: Words): Say[] => [
    { text: <>Start on the {ip("♯9")}, leap a 4th to the {ip("♭13")}, then fall in 3rds to the {ip("3")} and {ip("♭9")}: a {triad("B♭", "min")} triad from the top.</> },
    { text: <>One step down to the {ip("R")}, up to the {ip("3")}, then down to the {ip("♭9")} and {ip("♭7")}: the whole {ch("A7(♭9)")} chord in one beat.</> },
    { text: <>The {ip("♭13")} up to the {ip("♭9")}, then an {triad("E♭", "maj")} triad down to the {ip("♭5")}. {np("E♭")} is a tritone from {np("A")}, so all three notes are tension.</> },
    { text: <>The {ip("3")} up to the {ip("♭7")}, the two notes that make it a dominant, then a {triad("C", "min")} triad down to the {ip("♯9")}.</> },
    { text: <>Onto string 5: the {ip("♭9")} up to the {ip("♭5")}, then an {triad("A", "dim")} triad down to the {ip("R")}.</> },
    { text: <>The {ip("♭7")} up to the {ip("♯9")}, then an {triad("F", "maj")} triad down to the {ip("♭13")} on string 6.</> },
    { text: <>The last cell: the {ip("♭5")} up to the {ip("R")}, then a {triad("D♭", "aug")} triad down to the {ip("3")}, held. It ends on a chord tone.</> },
  ],
  whole: () => ({ text: <>First, the whole line in rhythm: seven cells of four 16ths, one cell a beat, from string 2 down to string 6. Then Continue takes it a cell at a time.</> }),
  shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, false),
  alt: {
    names: ["Sequence A", "Sequence B"],
    shapes: LOWER,
    whole: ({ ip }: Words) => ({ text: <>Sequence B starts one step lower, on the {ip("♭9")}, so its cells start on the notes Sequence A skips. Same seven cells, in a new order.</> }),
    pieces: ({ ip, ch }: Words): Say[] => [
      { text: <>Start on the {ip("♭9")}, up a 4th to the {ip("♭5")}, then an {triad("A", "dim")} triad down to the {ip("♯9")} and {ip("R")}.</> },
      { text: <>The {ip("♭7")} up to the {ip("♯9")}, then an {triad("F", "maj")} triad down to the {ip("R")} and {ip("♭13")}.</> },
      { text: <>The {ip("♭5")} up to the {ip("R")}, then a {triad("D♭", "aug")} triad down to the {ip("♭13")} and {ip("3")}.</> },
      { text: <>The {ip("♯9")} up to the {ip("♭13")}, then a {triad("B♭", "min")} triad down: the cell Sequence A starts with.</> },
      { text: <>Onto string 4: the {ip("R")} up to the {ip("3")}, then down to the {ip("♭9")} and {ip("♭7")}, the whole {ch("A7(♭9)")} chord.</> },
      { text: <>The {ip("♭13")} up to the {ip("♭9")}, then an {triad("E♭", "maj")} triad down to the {ip("♭5")} on string 6.</> },
      { text: <>The last cell: the {ip("3")} up to the {ip("♭7")}, then a {triad("C", "min")} triad down, reaching to fret 8 for the {ip("♯9")}, held.</> },
    ],
    shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, true),
  },
  explore: () => <>Pick a shape and a sequence and play along; the arrows walk the neck. To make your own, keep the cells falling by 3rds and change the cell: up a 5th instead of a 4th, or the triad from the bottom.</>,
});
