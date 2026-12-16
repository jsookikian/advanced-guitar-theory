import type { ReactNode } from "grok/canvas";
import { makeLickLesson } from "../../shared/lick/LickLesson";
import type { Words, Say } from "../../shared/lick/LickLesson";
import { ivOf } from "../../shared/lick/theory";
import { OPEN_MIDI } from "../../shared/drop/theory";
import type { Shape } from "../../shared/lick/theory";
import { LICK, SHAPES, GROUPS } from "./lick";

// Lick Study: an altered line over A7(alt) resolving to D-7. The lick and its seven hand positions are in lick.ts; the screen is the shared Lick
// lesson (src/shared/lick). This file is the lesson's own words.
// The scale step's box is frets 5 to 8 from the root on string 6; its 3 on string 5 sits a fret below, at fret 4.
const STRING5_3: [number, number][] = [[5, 4]];
const strs = (s: Shape): string => `strings ${6 - Math.min(...s.strings)} to ${6 - Math.max(...s.strings)}`;
// Which piece of the lick note i is in ("the pickup", "beat 2", "bar 2"), for naming the notes a shape moves.
const pieceOf = (i: number): string => {
  const at = LICK.notes[GROUPS.find(([a, z]: [number, number]) => i >= a && i < z)?.[0] ?? i].at;
  return at < 0 ? "the pickup" : at >= 16 ? "bar 2" : `beat ${Math.floor(at / 4) + 1}`;
};
// "the ♭13 of the pickup and the 9 of bar 2": the notes a shape moves one way, by piece, each interval once per piece.
const movedNotes = (w: Words, s: Shape, dir: number): ReactNode[] => {
  const by = new Map<string, string[]>();
  s.moved.forEach((m: number, i: number) => {
    if (Math.sign(m) !== dir) return;
    const n = LICK.notes[i];
    const iv = ivOf(LICK.chords[n.chord], n.midi);
    const at = by.get(pieceOf(i)) ?? [];
    if (!at.includes(iv)) at.push(iv);
    by.set(pieceOf(i), at);
  });
  const parts = [...by.entries()].map(([piece, ivs]: [string, string[]], k: number) => <span key={piece}>{k > 0 ? (k === by.size - 1 ? " and " : ", ") : ""}the {ivs.map((v: string, j: number) => <span key={v}>{j > 0 ? (j === ivs.length - 1 ? " and " : ", ") : ""}{w.ip(v)}</span>)} of {piece}</span>);
  return parts;
};
const STEP_WORDS = ["", "one note", "two notes", "three notes", "four notes", "five notes", "six notes"];
const shapeLine = (w: Words, s: Shape, i: number): ReactNode => {
  const up = movedNotes(w, s, 1);
  const down = movedNotes(w, s, -1);
  const first = LICK.notes[0];
  const startIv = ivOf(LICK.chords[first.chord], OPEN_MIDI[s.spots[0].s] + s.spots[0].f);
  const last = LICK.notes.length - 1;
  const endIv = ivOf(LICK.chords[LICK.notes[last].chord], OPEN_MIDI[s.spots[last].s] + s.spots[last].f);
  const where = <>the {w.ip(startIv)} at fret {s.spots[0].f} of string {6 - s.spots[0].s}</>;
  return (
    <>{i === 0 ? <>Shape 1 is {s.note}: frets {s.lo} to {s.hi}, starting on {where}. The dotted rings are where it lands on {w.ch("D-7")}, and the grey rings are scale notes the lick skips.</>
      : <>Shape {i + 1}: up {STEP_WORDS[s.steps ?? 0]} of the scale, starting on {where}. Frets {s.lo} to {s.hi}{s.note ? <>, {s.note}</> : ""}.</>}
      {i > 0 ? <> The {w.ch("D-7")} bar moves the same way, through {w.np("D", "D")} minor, and lands on the {w.ip(endIv)}.</> : null}
      {up.length ? <> To stay on {strs(s)}, {up} {up.length > 1 ? "go" : "goes"} up an octave.</> : null}
      {down.length ? <> To stay on {strs(s)}, {down} {down.length > 1 ? "go" : "goes"} down an octave.</> : null}
    </>
  );
};

export default makeLickLesson({
  id: "altered-lick",
  title: "Lick Study: Altered Dominant",
  lick: LICK,
  shapes: SHAPES,
  groups: GROUPS,
  scale: ({ ip, np, list, ch }: Words) => [
    { add: STRING5_3, focus: "all", text: <>This lick is from the middle of Robben Ford’s solo on “Help the Poor”. Over the {ch("A7(alt)")} bar, every note comes from one scale: A altered.</>, sub: "where the lick lives, frets 5 to 8" },
    { add: STRING5_3, focus: ["R", "3", "♭7"], text: <>Start with the chord. The {ip("R")}, {ip("3")} and {ip("♭7")} are what make it {ch("A7")}, and the scale keeps all three.</>, sub: "the chord tones" },
    { add: STRING5_3, focus: ["♭9", "♯9", "♭5", "♭13"], text: <>Everything else is tension. Instead of a plain {ip("9")} you get both {ip("♭9")} and {ip("♯9")}; instead of a plain {ip("5")}, both {ip("♭5")} and {ip("♭13")}.</>, sub: "the altered notes" },
    // The four tensions and the ♭7 are E♭ major pentatonic, the major pentatonic a tritone above the root.
    { add: STRING5_3, focus: ["♭9", "♯9", "♭5", "♭13", "♭7"], text: <>Add the {ip("♭7")} and those five notes are {np("E♭")} major pentatonic: {np("E♭")} {np("F")} {np("G")} {np("B♭")} {np("C")}. This shape is basically that pentatonic box, a tritone above the {ip("R")}.</>, sub: "E♭ major pentatonic" },
    { add: STRING5_3, focus: "all", text: <>Seven notes: {list(["R", "♭9", "♯9", "3", "♭5", "♭13", "♭7"])}. They are the notes of {np("B♭")} melodic minor, so if you know that shape, you know this one.</>, sub: "the whole scale" },
    { add: STRING5_3, focus: ["♭9", "♯9", "♭5", "♭13"], text: <>The tension pulls toward {ch("D-7")}: {np("B♭")} falls a half step to {np("A")}, and {np("E♭")} to {np("D", "D")}. {np("C")} and {np("F")} are already in {ch("D-7")}.</>, sub: "where the tension goes" },
  ],
  pieces: ({ ip, list, ch }: Words): Say[] => [
    { text: <>The pickup: the {ip("♯9")} down to the {ip("R")}. The grey rings are the rest of the scale, notes the lick skips.</> },
    { text: <>Climb {list(["♭9", "♯9", "3"])} to the {ip("♭13")}: both 9s on the way up.</> },
    { text: <>{list(["R", "♯9"])} on string 1, the {ip("♭7")} between, and the {ip("♯9")} again.</> },
    { text: <>Back down: {list(["R", "♭13", "♭5"])}, then up to the {ip("♭7")}.</> },
    { text: <>Down the scale, {list(["♭13", "3", "♯9", "♭9"])}. The {ip("♭9")} sits a half step above the {ip("5")} of {ch("D-7")}.</> },
    { text: <>Over {ch("D-7")}: the {ip("♭5")} slides up to the {ip("5")}, then the {ip("9")}, the {ip("5")} again, and land on the {ip("R")}.</> },
  ],
  whole: () => ({ text: <>First, the whole lick in rhythm. Hear it a few times, slowed down with Tempo if you like; then Continue takes it a piece at a time.</> }),
  shapeSay: (w: Words, s: Shape, i: number) => shapeLine(w, s, i),
  explore: () => <>Pick a shape and play along; the arrows walk the neck.</>,
});
