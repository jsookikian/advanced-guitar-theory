import type { ReactNode } from "grok/canvas";
import { makeLickLesson } from "../../shared/lick/LickLesson";
import type { Words, Say } from "../../shared/lick/LickLesson";
import { ivOf, shapesFor } from "../../shared/lick/theory";
import type { Shape } from "../../shared/lick/theory";
import { OPEN_MIDI } from "../../shared/drop/theory";
import { chordSymbol, titleNodes } from "../../shared/notation";
import { LICK, SHAPES, LOWER, HOME, GROUPS, CELLS } from "./lick";

// Lick Study: a sequence down A altered, a four-note cell repeated a 3rd lower each time, taught in root position (frets 4 to 8), in two
// sets (from the ♭7, or one step lower, from the ♭13). The notes and the seven hand positions are in lick.ts; the screen is the shared Lick lesson (src/shared/lick). This file is the
// lesson's own words.
const A7 = LICK.chords[0];
// A triad's name in the text, lettered like a chord (chordify leaves a bare major triad, "E♭", as plain text).
const triad = (root: string, kind: "maj" | "min" | "dim" | "aug"): ReactNode => <span style={{ whiteSpace: "nowrap" }}>{titleNodes(chordSymbol(root, kind))}</span>;
const ivAt = (s: Shape, i: number): string => ivOf(A7, OPEN_MIDI[s.spots[i].s] + s.spots[i].f);
// Places of the line in root position (string number, fret), for the Scale beats that walk through it.
const LINE: [number, number][] = shapesFor(LICK, SHAPES)[HOME].spots.map((x: { s: number; f: number }): [number, number] => [6 - x.s, x.f]);
const at = (...i: number[]): [number, number][] => i.map((k: number) => LINE[k]);
// The Scale step's box: frets 5 to 8, plus the 3 on string 5 at fret 4.
const BOX: { frets: [number, number]; add: [number, number][] } = { frets: [5, 8], add: [[5, 4]] };

const shapeLine = (w: Words, s: Shape, i: number, lower: boolean): ReactNode => {
  const n = s.spots.length - 1;
  const first = s.spots[0];
  const last = s.spots[n];
  const bodyLo = Math.min(...s.spots.slice(0, n).map((x: { f: number }) => x.f));
  const reach = last.f < bodyLo ? <> Reach down to fret {last.f} for the last note.</> : null;
  const where = <>from the {w.ip(ivAt(s, 0))} at fret {first.f} of string {6 - first.s} down to the {w.ip(ivAt(s, n))}</>;
  const frets = <>frets {reach ? bodyLo : s.lo} to {s.hi}</>;
  if (i === HOME && !lower) return <>Shape {i + 1} is root position, the one you learned: {frets}, {where}. Each shape starts a note higher.</>;
  return <>Shape {i + 1}: {where}, {frets}.{reach}</>;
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
  buildUp: true,
  scale: ({ ip, np, list, ch }: Words) => [
    // The scale in root position, frets 5 to 8 from the root on string 6 at fret 5, with the 3 on string 5 a fret below (the ♭5 on string 3
    // at fret 8): the box the line is taught in.
    { ...BOX, focus: "all", text: <>The altered scale, from the {ip("R")} on string 6 at fret 5. Seven notes: {list(["R", "♭9", "♯9", "3", "♭5", "♭13", "♭7"])}.</>, sub: "the scale at fret 5" },
    { ...BOX, focus: ["R", "3", "♭7"], text: <>The {ip("R")}, {ip("3")} and {ip("♭7")} are the chord, {ch("A7")}. Everything else is tension.</>, sub: "the chord tones" },
    { ...BOX, focus: ["♭9", "♯9", "♭5", "♭13"], text: <>Both 9s are altered, {ip("♭9")} and {ip("♯9")}, and both 5ths, {ip("♭5")} and {ip("♭13")}: no plain {ip("9")} or {ip("5")}.</>, sub: "the altered notes" },
    // The four tensions and the ♭7 are E♭ major pentatonic, the major pentatonic a tritone above the root.
    { ...BOX, focus: ["♭9", "♯9", "♭5", "♭13", "♭7"], text: <>Add the {ip("♭7")} and those five notes are {np("E♭")} major pentatonic: {np("E♭")} {np("F")} {np("G")} {np("B♭")} {np("C")}. This shape is basically that pentatonic box, a tritone above the {ip("R")}.</>, sub: "E♭ major pentatonic" },
    // The ♭7 on string 2, then the R, ♭9 and ♯9 on string 1: a diatonic 4th, counted in notes of the scale.
    { ...BOX, focus: [], at: [LINE[0], [1, 5], [1, 6], LINE[1]], text: <>Up a 4th here is diatonic: four notes up the scale, whatever the interval. From the {ip("♭7")}: {list(["♭7", "R", "♭9", "♯9"])}. From the {ip("♭5")} the same count lands on the {ip("R")}, a tritone.</>, sub: "up a 4th, diatonically" },
    { ...BOX, focus: [], at: at(0, 1, 2, 3), text: <>The cell: up a 4th from the {ip("♭7")} to the {ip("♯9")}, then down a 3rd twice, to the {ip("R")} and {ip("♭13")}. Those three are an {triad("F", "maj")} triad.</>, sub: "the cell" },
  ],
  pieces: ({ ip, np, ch }: Words): Say[] => [
    { text: <>Start on the {ip("♭7")}, leap a 4th to the {ip("♯9")}, then fall in 3rds to the {ip("R")} and {ip("♭13")}: an {triad("F", "maj")} triad from the top.</> },
    { text: <>Down to the {ip("♭5")} on string 3, up a 4th to the {ip("R")} (a tritone this time), then a {triad("D♭", "aug")} triad down to the {ip("♭13")} and {ip("3")}.</> },
    { text: <>The {ip("♯9")} up to the {ip("♭13")}, then a {triad("B♭", "min")} triad down to the {ip("3")} and {ip("♭9")}.</> },
    { text: <>Onto string 4: the {ip("R")} up to the {ip("3")}, then down to the {ip("♭9")} and {ip("♭7")}: the whole {ch("A7(♭9)")} chord in one beat.</> },
    { text: <>Onto string 5: the {ip("♭13")} up to the {ip("♭9")}, then an {triad("E♭", "maj")} triad down to the {ip("♭5")}. {np("E♭")} is a tritone from {np("A")}, so all three notes are tension.</> },
    { text: <>The {ip("3")} up to the {ip("♭7")}, the two notes that make it a dominant, then a {triad("C", "min")} triad down to the {ip("♯9")} on string 6.</> },
    { text: <>The last cell: the {ip("♭9")} up to the {ip("♭5")}, then an {triad("A", "dim")} triad down to the {ip("R")}, held. It ends on the root.</> },
  ],
  whole: () => ({ text: <>First, the whole line in rhythm: seven cells of four 16ths, one cell a beat, from string 2 down to string 6. Then Continue builds it up a cell at a time.</> }),
  shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, false),
  alt: {
    names: ["Sequence A", "Sequence B"],
    shapes: LOWER,
    whole: ({ ip }: Words) => ({ text: <>Sequence B starts one step lower, on the {ip("♭13")}, so its cells start on the notes Sequence A skips. Same seven cells, in a new order.</> }),
    pieces: ({ ip, ch }: Words): Say[] => [
      { text: <>Start on the {ip("♭13")}, up a 4th to the {ip("♭9")}, then an {triad("E♭", "maj")} triad down to the {ip("♭7")} and {ip("♭5")}.</> },
      { text: <>Onto string 3: the {ip("3")} up to the {ip("♭7")}, then a {triad("C", "min")} triad down to the {ip("♭5")} and {ip("♯9")}.</> },
      { text: <>Onto string 4: the {ip("♭9")} up to the {ip("♭5")}, then an {triad("A", "dim")} triad down to the {ip("♯9")} and {ip("R")}.</> },
      { text: <>The {ip("♭7")} up to the {ip("♯9")}, then an {triad("F", "maj")} triad down to the {ip("R")} and {ip("♭13")}: the cell Sequence A starts with.</> },
      { text: <>Onto string 5: the {ip("♭5")} up to the {ip("R")}, then a {triad("D♭", "aug")} triad down to the {ip("♭13")} and {ip("3")}.</> },
      { text: <>Onto string 6: the {ip("♯9")} up to the {ip("♭13")}, then a {triad("B♭", "min")} triad down to the {ip("3")} and {ip("♭9")}.</> },
      { text: <>The last cell: the {ip("R")} up to the {ip("3")}, down to the {ip("♭9")}, then reach to fret 3 for the {ip("♭7")}, held: the whole {ch("A7(♭9)")} chord.</> },
    ],
    shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, true),
  },
  explore: () => <>Pick a shape and a sequence and play along; the arrows walk the neck. To make your own, keep the cells falling by 3rds and change the cell: up a 5th instead of a 4th, or the triad from the bottom.</>,
});
