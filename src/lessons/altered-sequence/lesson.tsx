import type { ReactNode } from "grok/canvas";
import { makeLickLesson } from "../../shared/lick/LickLesson";
import type { Words, Say } from "../../shared/lick/LickLesson";
import { ivOf } from "../../shared/lick/theory";
import type { Shape } from "../../shared/lick/theory";
import { OPEN_MIDI } from "../../shared/drop/theory";
import { chordSymbol, titleNodes } from "../../shared/notation";
import { LICK, SHAPES, GROUPS, CELLS } from "./lick";

// Lick Study: a sequence down A altered, a four-note cell repeated a 3rd lower each time. The notes and the seven hand positions are in
// lick.ts; the screen is the shared Lick lesson (src/shared/lick). This file is the lesson's own words.
// A triad's name in the text, lettered like a chord (chordify leaves a bare major triad, "E♭", as plain text).
const triad = (root: string, kind: "maj" | "min" | "dim" | "aug"): ReactNode => <span style={{ whiteSpace: "nowrap" }}>{titleNodes(chordSymbol(root, kind))}</span>;
const A7 = LICK.chords[0];
const ivAt = (s: Shape, i: number): string => ivOf(A7, OPEN_MIDI[s.spots[i].s] + s.spots[i].f);
const STEP_WORDS = ["", "one note", "two notes", "three notes", "four notes", "five notes", "six notes"];
const shapeLine = (w: Words, s: Shape, i: number): ReactNode => {
  const first = s.spots[0];
  const where = <>the {w.ip(ivAt(s, 0))} at fret {first.f} of string {6 - first.s}</>;
  const end = <>the {w.ip(ivAt(s, s.spots.length - 1))}</>;
  return i === 0
    ? <>Shape 1 is {s.note}: frets {s.lo} to {s.hi}, from {where} down to {end} on string 6. Each shape after it starts one note higher in the scale.</>
    : <>Shape {i + 1}: up {STEP_WORDS[s.steps ?? 0]} of the scale, from {where} down to {end}. Frets {s.lo} to {s.hi}{s.note ? <>, {s.note} to stay on the neck</> : ""}.</>;
};

export default makeLickLesson({
  id: "altered-sequence",
  title: "Lick Study: Altered Sequence",
  lick: LICK,
  shapes: SHAPES,
  groups: GROUPS,
  pieceNames: Array.from({ length: CELLS }, (_: unknown, k: number) => `cell ${k + 1}`),
  chunkTip: "One chip per cell, a beat each. Tap one to play just that cell, or drag across to take a run. The rest dims; Hear it, Loop and the arrows stay inside it.",
  scale: ({ ip, np }: Words) => [
    { focus: "all", text: <>Same scale as the first altered lick, {np("A")} altered. This time one small idea runs down it, across all six strings, without moving your hand.</>, sub: "frets 9 to 13, all six strings" },
    { focus: ["♯9", "3", "♭5", "♭13"], text: <>Every move counts notes of the scale, not frets. Up a 4th from {np("C")} is four notes: {np("C")} {np("D♭")} {np("E♭")} {np("F")}.</>, sub: "up a 4th, counted in the scale" },
    { focus: ["♯9", "♭13", "3", "♭9"], text: <>The cell: start on {np("C")}, up a 4th to {np("F")}, then down a 3rd twice, to {np("D♭")} and {np("B♭")}.</>, sub: "the cell" },
    { focus: ["♭13", "3", "♭9"], text: <>Those three falling notes are a triad, {triad("B♭", "min")}, played from the top. Every cell ends in a triad of the scale.</>, sub: "a triad from the top" },
    { focus: ["R", "3", "♭9", "♭7"], text: <>One step down from {np("B♭")} is {np("A")}, and the cell starts again there: up to {np("D♭")}, down to {np("B♭")} and {np("G")}.</>, sub: "the next cell" },
    { focus: "all", text: <>So it is two sequences at once: 3rds falling inside each cell, and each cell starting a 3rd lower than the last. Seven cells start on all seven notes, {ip("♯9")} {ip("R")} {ip("♭13")} {ip("3")} {ip("♭9")} {ip("♭7")} {ip("♭5")}.</>, sub: "two sequences" },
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
  shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i),
  explore: () => <>Pick a shape and play along; the arrows walk the neck. To make your own, keep the cells falling by 3rds and change the cell: up a 5th instead of a 4th, or the triad from the bottom.</>,
});
