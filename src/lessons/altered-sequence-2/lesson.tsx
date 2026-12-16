import type { ReactNode } from "grok/canvas";
import { makeLickLesson } from "../../shared/lick/LickLesson";
import type { Words, Say } from "../../shared/lick/LickLesson";
import { ivOf } from "../../shared/lick/theory";
import type { Shape } from "../../shared/lick/theory";
import { OPEN_MIDI } from "../../shared/drop/theory";
import { chordSymbol, titleNodes } from "../../shared/notation";
import { LICK, SHAPES, LOWER, HOME, GROUPS, CELLS } from "./lick";

// Lick Study: a second sequence down A altered, from notes 8 to 13 of the first altered lick: two cells in turn (one leaps a 4th, the next
// a 3rd), each starting a 4th below the last, in
// two sets (from the ♯9, or one step lower, from the ♭9). It follows the first altered lick, so there is no Scale step: it opens on the
// line. The notes and the seven hand positions are in lick.ts; the screen is the shared Lick lesson (src/shared/lick).
const A7 = LICK.chords[0];
// A triad's name in the text, lettered like a chord (chordify leaves a bare major triad, "E♭", as plain text).
const triad = (root: string, kind: "maj" | "min" | "dim" | "aug"): ReactNode => <span style={{ whiteSpace: "nowrap" }}>{titleNodes(chordSymbol(root, kind))}</span>;
const ivAt = (s: Shape, i: number): string => ivOf(A7, OPEN_MIDI[s.spots[i].s] + s.spots[i].f);

const shapeLine = (w: Words, s: Shape, i: number, lower: boolean): ReactNode => {
  const n = s.spots.length - 1;
  const first = s.spots[0];
  const where = <>from the {w.ip(ivAt(s, 0))} at fret {first.f} of string {6 - first.s} down to the {w.ip(ivAt(s, n))}</>;
  const frets = <>frets {s.lo} to {s.hi}</>;
  if (i === HOME && !lower) return <>Shape {i + 1} is root position, the one you learned: {frets}, {where}. Each shape starts a note higher.</>;
  return <>Shape {i + 1}: {where}, {frets}.</>;
};

export default makeLickLesson({
  id: "altered-sequence-2",
  title: "Lick Study: Altered Sequence 2",
  lick: LICK,
  shapes: SHAPES,
  home: HOME,
  groups: GROUPS,
  pieceNames: Array.from({ length: CELLS }, (_: unknown, k: number) => `cell ${k + 1}`),
  chunkTip: "One chip per cell. Tap one to play just that cell, or drag across to take a run. The ← → keys step through them, All first. The rest dims; Hear it, Loop and the note arrows stay inside it.",
  buildUp: true,
  pieces: ({ ip }: Words): Say[] => [
    { text: <>The cell, notes 8 to 13 of the first lick: the {ip("♯9")} down a 4th to the {ip("♭7")} and back, then an {triad("F", "maj")} triad down to the {ip("R")} and {ip("♭13")}, and a step to the {ip("♭5")}.</> },
    { text: <>The next cell starts on the {ip("♭7")}, the note the last one leapt to, and leaps a 3rd instead: down to the {ip("♭5")} and back, then a step to a {triad("B♭", "min")} triad down, {ip("♭13")}, {ip("3")}, {ip("♭9")}.</> },
    { text: <>The first cell again, from the {ip("3")}: down a 4th to the {ip("R")} and back, then a {triad("G", "dim")} triad down to the {ip("♭9")} and {ip("♭7")}, and a step to the {ip("♭13")} on string 5.</> },
    { text: <>The second cell again, from the {ip("R")}: down a 3rd to the {ip("♭13")} and back, then a step to a {triad("C", "min")} triad down, {ip("♭7")}, {ip("♭5")}, {ip("♯9")}, held.</> },
  ],
  whole: ({ ip, list }: Words) => ({ text: <>Notes 8 to 13 of the first altered lick, run down the neck as two cells in turn: one leaps a 4th, the next a 3rd. Each starts a 4th below the last, {list(["♯9", "♭7", "3", "R"])}, from string 1 to string 6. Then Continue builds it up a cell at a time.</> }),
  shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, false),
  alt: {
    names: ["Sequence A", "Sequence B"],
    shapes: LOWER,
    whole: ({ ip, list }: Words) => ({ text: <>Sequence B starts one step lower, on the {ip("♭9")}, so its cells start on the notes Sequence A skips: {list(["♭9", "♭13", "♯9", "♭7"])}. Same cells, new starts.</> }),
    pieces: ({ ip }: Words): Say[] => [
      { text: <>Start on the {ip("♭9")}: down a 4th to the {ip("♭13")} and back, then an {triad("E♭", "maj")} triad down to the {ip("♭7")} and {ip("♭5")}, and a step to the {ip("3")}.</> },
      { text: <>From the {ip("♭13")}, leaping a 3rd: down to the {ip("3")} and back, then a step to an {triad("A", "dim")} triad down, {ip("♭5")}, {ip("♯9")}, {ip("R")}.</> },
      { text: <>From the {ip("♯9")}: the cell Sequence A starts with, an octave lower.</> },
      { text: <>The last cell, from the {ip("♭7")}: Sequence A's second cell an octave lower, ending on the {ip("♭9")}, held.</> },
    ],
    shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i, true),
  },
  explore: () => <>Pick a shape and a sequence and play along; the arrows walk the neck. To make your own, take any six notes of a lick as a cell and start each one a 4th lower.</>,
});
