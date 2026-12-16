import { OPEN_MIDI, MAXF, spellAt } from "../../shared/drop/theory";
import type { RootDef } from "../../shared/drop/theory";
import { LETTERS, NATURAL, chordSymbol } from "../../shared/notation";
import type { ChordKind } from "../../shared/notation";

// Pure music theory for the triad pairs lesson (no React). A triad pair is two triads (major, minor, diminished or augmented) that share no
// notes: together they give six notes, a hexatonic scale. The lesson's own pair is the major triads on the ♭3 and the 4 of the key (C and D over
// A minor, all inside A Dorian); Explore offers every one of the 33 kinds of pair, the first triad on that same ♭3.

export type TQ = "maj" | "min" | "dim" | "aug";
/** Semitones above the root of each triad quality's three notes. */
export const TRIAD: Record<TQ, number[]> = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] };
export const QNAME: Record<TQ, string> = { maj: "major", min: "minor", dim: "diminished", aug: "augmented" };
const ORDER: TQ[] = ["maj", "min", "dim", "aug"];

/**
 * The 33 kinds of pair, with the first triad on C: [first quality, semitones from the first root to the second, second quality]. Every pair of
 * triads that share no note is one of these, moved to another root (tests/triad-pairs-theory.js checks the list by brute force).
 */
export const PAIRS: [TQ, number, TQ][] = [
  ["maj", 1, "maj"], ["maj", 2, "maj"], ["maj", 6, "maj"],
  ["maj", 2, "min"], ["maj", 3, "min"], ["maj", 6, "min"], ["maj", 8, "min"], ["maj", 10, "min"], ["maj", 11, "min"],
  ["maj", 2, "dim"], ["maj", 3, "dim"], ["maj", 5, "dim"], ["maj", 8, "dim"], ["maj", 11, "dim"],
  ["maj", 1, "aug"], ["maj", 2, "aug"],
  ["min", 1, "min"], ["min", 2, "min"], ["min", 6, "min"],
  ["min", 2, "dim"], ["min", 5, "dim"], ["min", 8, "dim"], ["min", 10, "dim"], ["min", 11, "dim"],
  ["min", 1, "aug"], ["min", 2, "aug"],
  ["dim", 1, "dim"], ["dim", 2, "dim"], ["dim", 4, "dim"], ["dim", 5, "dim"],
  ["dim", 1, "aug"],
  ["aug", 1, "aug"], ["aug", 2, "aug"],
];
/** The lesson's own pair: two major triads a whole step apart. Its index in PAIRS. */
export const HOME_PAIR = 1;

// Every note is coloured by its triad: blue for the first, orange for the second (the lesson and its share card).
export const BLUE = "#2448d8";
export const ORANGE = "#d24a1c";
export const pairIndex = (q1: TQ, r2: number, q2: TQ): number => PAIRS.findIndex((p) => p[0] === q1 && p[1] === r2 && p[2] === q2);

// The letter of the second triad's root, counted from the first root's letter, for each distance in semitones (flats for the black keys: D♭, E♭, G♭, A♭, B♭).
const LS: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 5, 9: 5, 10: 6, 11: 6 };
const FLAT_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
/** A triad root spelled with a double accidental, or as F♭, C♭, E♯ or B♯, is renamed as its simple (flat) enharmonic, so no triad is called G♭♭ major. */
export function simpleRoot(r: RootDef): RootDef {
  const nm = spellAt(r, 0, 0);
  if (nm.length < 3 && !["F♭", "C♭", "E♯", "B♯"].includes(nm)) return r;
  const flatNm = FLAT_NAMES[r.pc];
  return { pc: r.pc, letter: LETTERS.indexOf(flatNm[0]) };
}

export interface Triad { root: RootDef; q: TQ; name: string; notes: string[]; pcs: number[] }
/** A triad: its three notes spelled from its own root (a letter for the 3rd and one for the 5th). */
export function triad(root: RootDef, q: TQ): Triad {
  const r = simpleRoot(root);
  return { root: r, q, name: spellAt(r, 0, 0), notes: TRIAD[q].map((s: number, i: number) => spellAt(r, 2 * i, s)), pcs: TRIAD[q].map((s: number) => (r.pc + s) % 12) };
}
/** The root of the first triad: the ♭3 of the key (C in the key of A). */
export const firstRoot = (k: RootDef): RootDef => ({ pc: (k.pc + 3) % 12, letter: (k.letter + 2) % 7 });
export interface Pair { i: number; a: Triad; b: Triad; r2: number }
/** Whether a first triad of quality q1 and a second of quality q2, `r2` semitones higher, share no note. */
export const fits = (q1: TQ, r2: number, q2: TQ): boolean => { const b = TRIAD[q2].map((x: number) => (x + r2) % 12); return r2 % 12 !== 0 && !TRIAD[q1].some((x: number) => b.includes(x)); };
// The pair as two note sets, moved round so the smallest reading comes first: the same key for the same kind of pair on any root, either triad first.
const shapeKey = (q1: TQ, r2: number, q2: TQ): string => {
  let best = "";
  for (let t = 0; t < 12; t++) {
    const A = TRIAD[q1].map((x: number) => (x + t) % 12).sort((x: number, y: number) => x - y).join(",");
    const B = TRIAD[q2].map((x: number) => (x + r2 + t) % 12).sort((x: number, y: number) => x - y).join(",");
    const key = [A, B].sort().join("|");
    if (best === "" || key < best) best = key;
  }
  return best;
};
const KEYS_OF_PAIRS = PAIRS.map(([q1, r2, q2]) => shapeKey(q1, r2, q2));
/** Which of the 33 kinds a pair is (an index into PAIRS), wherever its second triad sits: C + B♭ is the same kind as C + D. */
export const kindOf = (q1: TQ, r2: number, q2: TQ): number => KEYS_OF_PAIRS.indexOf(shapeKey(q1, r2, q2));
/** A pair with its first triad on the ♭3 of the key and its second `r2` semitones above it. */
/** The chord kind of a triad quality, for the one place triad names are made. */
const TRIAD_KIND: Record<TQ, ChordKind> = { maj: "maj", min: "min", dim: "dim", aug: "aug" };
/** A triad of a pair as a chord name: "C", "F♯-", "C+". */
export const triadName = (p: Pair, which: number): string => { const t = which ? p.b : p.a; return chordSymbol(t.name, TRIAD_KIND[t.q]); };

export function pairFrom(k: RootDef, q1: TQ, r2: number, q2: TQ): Pair {
  const a = triad(firstRoot(k), q1);
  const b = triad({ pc: (a.root.pc + r2) % 12, letter: (a.root.letter + LS[r2]) % 7 }, q2);
  return { i: kindOf(q1, r2, q2), a, b, r2 };
}
/** Pair number `i` (an index into PAIRS) with its first triad on the ♭3 of the key. */
export function pairOf(k: RootDef, i: number): Pair {
  const [q1, r2, q2] = PAIRS[i];
  return pairFrom(k, q1, r2, q2);
}
/** Which triad a pitch belongs to: 0 for the first, 1 for the second, -1 for neither. */
export const whichTriad = (p: Pair, pitch: number): number => (p.a.pcs.includes(pitch % 12) ? 0 : p.b.pcs.includes(pitch % 12) ? 1 : -1);

const label12 = ["R", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];
/** The interval of a pitch above the key's root (R, ♭3, 4, 5, 6, ♭7 for the lesson's pair in A). */
export const ivLabel = (k: RootDef, pitch: number): string => label12[(((pitch - k.pc) % 12) + 12) % 12];

// ---- What a pair is for: the chord under it ---------------------------------------------------------------------------------------
// Interval labels over a bass note, one table per sound, so the same semitone reads as the chord's own tension (♯9 over an altered dominant, ♭3
// over a minor chord, ♯4 over a Lydian major).
export const LABELS: Record<string, string[]> = {
  minor: label12,
  lydian: ["R", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"],
  dom: ["R", "♭9", "9", "♯9", "3", "11", "♯11", "5", "♭13", "13", "♭7", "7"],
  alt: ["R", "♭9", "9", "♯9", "3", "11", "♭5", "5", "♭13", "13", "♭7", "7"],
  aug: ["R", "♭9", "9", "♯9", "3", "11", "♯11", "5", "♯5", "13", "♭7", "7"],
  lydaug: ["R", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♯5", "6", "♭7", "7"],
  dim: ["R", "♭9", "9", "♭3", "3", "11", "♭5", "5", "♭13", "6", "♭7", "7"],
  minorT: ["R", "♭9", "9", "♭3", "3", "11", "♭5", "5", "♭13", "13", "♭7", "7"],
  minor11: ["R", "♭9", "9", "♭3", "3", "11", "♯11", "5", "♭13", "13", "♭7", "7"], // a minor chord with a raised 11 (Dorian ♯4)
};
export const ivOver = (table: string, bassPc: number, pitch: number): string => LABELS[table][(((pitch - bassPc) % 12) + 12) % 12];

/** A triad by its place over the key's root: semitones up, letters up, quality. */
export type TriadAt = [number, number, TQ];
/** A chord over a bass note: where the bass sits above the key's root (semitones, letters), the chord, how to read the six notes over it, and the
 * scale over the bass that holds all six (`scale` as semitones above the bass). */
export interface Over { semis: number; ls: number; kind: ChordKind; ext: string; labels: string; scale: number[]; scaleName: string }
export interface PairUse { id: string; a: TriadAt; b: TriadAt; over: Over[]; say: string } // say: what kind of pair it is, for Explore
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const IONIAN = [0, 2, 4, 5, 7, 9, 11];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const LOCRIAN = [0, 1, 3, 5, 6, 8, 10];
const MEL_MINOR = [0, 2, 3, 5, 7, 9, 11];
const LYD_AUG = [0, 2, 4, 6, 8, 9, 11];
const LYD_DOM = [0, 2, 4, 6, 7, 9, 10];
const LOC_NAT2 = [0, 2, 3, 5, 6, 8, 10];
const ALTERED = [0, 1, 3, 4, 6, 8, 10];
const HALF_WHOLE = [0, 1, 3, 4, 6, 7, 9, 10];
const WHOLE_TONE = [0, 2, 4, 6, 8, 10];
const o = (semis: number, ls: number, kind: ChordKind, ext: string, labels: string, scale: number[], scaleName: string): Over => ({ semis, ls, kind, ext, labels, scale, scaleName });
/**
 * Explore: the pairs players learn first, each placed against the key's root, with every chord it works over (as Bergonzi's Hexatonics lists them):
 * each chord's scale over its bass holds all six notes. In A:
 * - C + D, two major triads a whole step apart (the lesson's pair): A-7, C∆7(♯11), C7(♯11), D7, E-7(♭13), F♯ø7, F♯7(alt).
 * - E- + F♯-, two minor triads a whole step apart: A7(13), E-6, G∆7(♯11), C♯ø7.
 * - E + F♯-, major and minor a whole step apart: A∆7 (Ionian with no 4), B7sus4, D∆7(♯11) (with no root: the bass has it), F♯-7.
 * - C+ + D, augmented and major (melodic minor and its modes): A-(∆7), C∆7(♯5), D7(♯11), F♯ø7, G♯7(alt).
 * - A + E♭, two major triads a tritone apart: the 7(♭9) on four roots a minor 3rd apart.
 * - A+ + B+, two augmented triads: the 7(♯5) on all six notes of the whole tone scale.
 */
export const PAIR_USES: PairUse[] = [
  { id: "maj", say: "two major triads a whole step apart", a: [3, 2, "maj"], b: [5, 3, "maj"], over: [
    o(0, 0, "m7", "", "minorT", DORIAN, "Dorian"),
    o(3, 2, "maj7", "(♯11)", "dom", LYDIAN, "Lydian"),
    o(3, 2, "dom7", "(♯11)", "dom", LYD_DOM, "Lydian dominant"),
    o(5, 3, "dom7", "", "dom", MIXO, "Mixolydian"),
    o(7, 4, "m7", "(♭13)", "minorT", AEOLIAN, "Aeolian"),
    o(9, 5, "hdim", "", "minorT", LOCRIAN, "Locrian"),
    o(9, 5, "dom7", "(alt)", "alt", ALTERED, "altered"),
  ] },
  { id: "min", say: "two minor triads a whole step apart", a: [7, 4, "min"], b: [9, 5, "min"], over: [
    o(0, 0, "dom7", "(13)", "dom", MIXO, "Mixolydian"),
    o(7, 4, "m6", "", "minorT", DORIAN, "Dorian"),
    o(10, 6, "maj7", "(♯11)", "dom", LYDIAN, "Lydian"),
    o(4, 2, "hdim", "", "minorT", LOCRIAN, "Locrian"),
  ] },
  { id: "majmin", say: "major and minor a whole step apart", a: [7, 4, "maj"], b: [9, 5, "min"], over: [
    o(0, 0, "maj7", "", "dom", IONIAN, "Ionian"),
    o(2, 1, "dom7sus4", "", "dom", MIXO, "Mixolydian"),
    o(5, 3, "maj7", "(♯11)", "dom", LYDIAN, "Lydian"),
    o(9, 5, "m7", "", "minorT", AEOLIAN, "Aeolian"),
  ] },
  { id: "mel", say: "augmented and major, from melodic minor", a: [3, 2, "aug"], b: [5, 3, "maj"], over: [
    o(0, 0, "min", "(\uE18A7)", "minorT", MEL_MINOR, "melodic minor"),
    o(3, 2, "maj7", "(♯5)", "aug", LYD_AUG, "Lydian augmented"),
    o(5, 3, "dom7", "(♯11)", "dom", LYD_DOM, "Lydian dominant"),
    o(9, 5, "hdim", "", "minorT", LOC_NAT2, "Locrian ♮2"),
    o(11, 6, "dom7", "(alt)", "alt", ALTERED, "altered"),
  ] },
  { id: "tri", say: "two major triads a tritone apart", a: [0, 0, "maj"], b: [6, 4, "maj"], over: [[0, 0], [3, 2], [6, 4], [9, 5]].map(([sm, ls]: number[]) => o(sm, ls, "dom7", "(♭9)", "dom", HALF_WHOLE, "half-whole diminished")) },
  { id: "aug", say: "two augmented triads a whole step apart", a: [0, 0, "aug"], b: [2, 1, "aug"], over: [[0, 0], [2, 1], [4, 2], [6, 4], [8, 5], [10, 6]].map(([sm, ls]: number[]) => o(sm, ls, "dom7", "(♯5)", "aug", WHOLE_TONE, "whole tone")) },
];
const triadAt = (k: RootDef, t: TriadAt): Triad => triad({ pc: (k.pc + t[0]) % 12, letter: (k.letter + t[1]) % 7 }, t[2]);
/** A pair of Explore in a key. */
export function pairUse(k: RootDef, u: PairUse): Pair {
  const a = triadAt(k, u.a);
  const b = triadAt(k, u.b);
  const r2 = (b.root.pc - a.root.pc + 12) % 12;
  return { i: kindOf(u.a[2], r2, u.b[2]), a, b, r2 };
}
/** A chord over a bass note, in a key: the bass's pitch class and name, the chord's name, and the scale notes the pair leaves out (as labels). */
export function overChord(k: RootDef, o: Over, p: Pair): { pc: number; name: string; chord: string; missing: string[] } {
  const name = spellAt(k, o.ls, o.semis);
  const pc = (k.pc + o.semis) % 12;
  const six = [...p.a.pcs, ...p.b.pcs].map((x: number) => (x - pc + 12) % 12);
  return { pc, name, chord: chordSymbol(name, o.kind) + o.ext, missing: o.scale.filter((x: number) => !six.includes(x)).map((x: number) => LABELS[o.labels][x]) };
}
// ---- The parts of the series ---------------------------------------------------------------------------------------------------------
// One part per parent scale: the major scale, melodic minor, harmonic minor, then the symmetric scales. Each part builds one pair of its scale
// (Why, Build, Shapes; Patterns in part 1 only), then shows the scale's other pairs, each over the chord that wants the note it leaves out, and
// Explore offers every pair with the chords it fits. All of it is placed against the key's root (A in the key of A).
export interface PartDef {
  id: string;
  /** The part's pair; its first chord (`use.over[0]`) is the sound of Why, Build, Shapes and Patterns, and its scale is the part's parent. */
  use: PairUse;
  /** How the notes are named over the key's root in those steps (a LABELS table). */
  labels: string;
  /** The scale Why runs first, and the notes of it the pair leaves out ([semitones, letters] above the root). */
  parent: string;
  gaps: [number, number][];
  /** Whether the part has a Patterns step (part 1 only), and how many beats Shapes has (part 1 also walks the lower string sets). */
  patterns: boolean;
  shapes: number;
  /** The Pairs step: a pair over a chord, one beat each. */
  chords: [PairUse, Over][];
  /** Explore's pairs, each with the chords it is shown over. */
  explore: PairUse[];
}
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const HARM_MINOR = [0, 2, 3, 5, 7, 8, 11];
const HARM_MAJOR = [0, 2, 4, 5, 7, 8, 11];
const PHRYG_DOM = [0, 1, 4, 5, 7, 8, 10];
const LOC_NAT6 = [0, 1, 3, 5, 6, 9, 10];
const DOR_SHARP4 = [0, 2, 3, 6, 7, 9, 10];
const MIXO_FLAT2 = [0, 1, 4, 5, 7, 9, 10];
const MIXO_FLAT6 = [0, 2, 4, 5, 7, 8, 10];
const MM = "(\uE18A7)"; // the ∆7 of a minor-major chord, A-(∆7)

// Part 1, the major scale: A Dorian is G major from A, and G major holds four pairs, each leaving out one note.
const A_M7 = o(0, 0, "m7", "", "minorT", DORIAN, "Dorian");
const C_LYD = o(3, 2, "maj7", "(\u266f11)", "dom", LYDIAN, "Lydian");
const C_MAJ = o(3, 2, "maj7", "", "dom", LYDIAN, "Lydian");
const D_7 = o(5, 3, "dom7", "", "dom", MIXO, "Mixolydian");
const D_SUS = o(5, 3, "dom7sus4", "", "dom", MIXO, "Mixolydian");
const E_M7 = o(7, 4, "m7", "", "minorT", AEOLIAN, "Aeolian");
const FS_HD = o(9, 5, "hdim", "", "minorT", LOCRIAN, "Locrian");
const G_MAJ = o(10, 6, "maj7", "", "dom", IONIAN, "Ionian");
const B_M7 = o(2, 1, "m7", "", "minorT", PHRYGIAN, "Phrygian");
const P1: PairUse = { id: "maj", say: "the IV and V of the major scale, two major triads a whole step apart", a: [3, 2, "maj"], b: [5, 3, "maj"], over: [A_M7, C_LYD, FS_HD] };
const MAJ_23: PairUse = { id: "min", say: "the ii and iii of the major scale, two minor triads a whole step apart", a: [0, 0, "min"], b: [2, 1, "min"], over: [D_7, C_LYD, FS_HD] };
const MAJ_12: PairUse = { id: "majmin", say: "the I and ii of the major scale, major and minor a whole step apart", a: [10, 6, "maj"], b: [0, 0, "min"], over: [D_SUS, C_MAJ, A_M7] };
const MAJ_56: PairUse = { id: "majmin2", say: "the V and vi of the major scale, major and minor a whole step apart", a: [5, 3, "maj"], b: [7, 4, "min"], over: [G_MAJ, E_M7, B_M7] };

// Part 2, melodic minor: A melodic minor, and the chords of its modes.
const A_MM = o(0, 0, "min", MM, "minorT", MEL_MINOR, "melodic minor");
const A_M6 = o(0, 0, "m6", "", "minorT", MEL_MINOR, "melodic minor");
const C_AUG = o(3, 2, "maj7", "(\u266f5)", "aug", LYD_AUG, "Lydian augmented");
const D_LD = o(5, 3, "dom7", "(\u266f11)", "dom", LYD_DOM, "Lydian dominant");
const E_M6 = o(7, 4, "dom7", "(\u266d13)", "dom", MIXO_FLAT6, "Mixolydian \u266d6");
const FS_N2 = o(9, 5, "hdim", "", "minorT", LOC_NAT2, "Locrian \u266e2");
const GS_ALT = o(11, 6, "dom7", "(alt)", "alt", ALTERED, "altered");
const P2: PairUse = { id: "mel", say: "the \u266dIII and IV of melodic minor, augmented and major a whole step apart", a: [3, 2, "aug"], b: [5, 3, "maj"], over: [A_MM, D_LD, FS_N2, GS_ALT] };
const MM_45: PairUse = { id: "mel45", say: "the IV and V of melodic minor, two major triads a whole step apart", a: [5, 3, "maj"], b: [7, 4, "maj"], over: [D_LD, GS_ALT, C_AUG] };
const MM_23: PairUse = { id: "mel23", say: "the ii and \u266dIII of melodic minor, minor and augmented a half step apart", a: [2, 1, "min"], b: [3, 2, "aug"], over: [E_M6, A_MM, D_LD] };
const MM_12: PairUse = { id: "mel12", say: "the i and ii of melodic minor, two minor triads a whole step apart", a: [0, 0, "min"], b: [2, 1, "min"], over: [A_M6, FS_N2] };

// Part 3, harmonic minor (and harmonic major): A harmonic minor and a minor ii–V–i, B\u00f87, E7(\u266d9), A-(\u22067).
const A_HM = o(0, 0, "min", MM, "minorT", HARM_MINOR, "harmonic minor");
const A_HMAJ = o(0, 0, "maj7", "(\u266d13)", "dom", HARM_MAJOR, "harmonic major");
const B_HD = o(2, 1, "hdim", "", "minorT", LOC_NAT6, "Locrian \u266e6");
const D_DS4 = o(5, 3, "m7", "(\u266f11)", "minor11", DOR_SHARP4, "Dorian \u266f4");
const D_M6 = o(5, 3, "m6", "", "minor11", DOR_SHARP4, "Dorian \u266f4");
const E_PD = o(7, 4, "dom7", "(\u266d9)", "dom", PHRYG_DOM, "Phrygian dominant");
const E_M2 = o(7, 4, "dom7", "(\u266d9)", "dom", MIXO_FLAT2, "Mixolydian \u266d2");
const P3: PairUse = { id: "harm", say: "the V and \u266dVI of harmonic minor, two major triads a half step apart", a: [7, 4, "maj"], b: [8, 5, "maj"], over: [A_HM, E_PD, D_DS4] };
const HM_45: PairUse = { id: "harm45", say: "the iv and V of harmonic minor, minor and major a whole step apart", a: [5, 3, "min"], b: [7, 4, "maj"], over: [E_PD, B_HD, D_M6] };
const HM_34: PairUse = { id: "harm34", say: "the \u266dIII and iv of harmonic minor, augmented and minor a whole step apart", a: [3, 2, "aug"], b: [5, 3, "min"], over: [B_HD, A_HM, E_PD] };
const HMAJ: PairUse = { id: "hmaj", say: "the V and \u266dVI of harmonic major, major and augmented a half step apart", a: [7, 4, "maj"], b: [8, 5, "aug"], over: [E_M2, A_HMAJ] };

// Part 4, the symmetric scales: half-whole diminished (a 7(\u266d9) on four roots a minor 3rd apart) and whole tone (a 7(\u266f5) on six).
const DIM7 = [[0, 0], [3, 2], [6, 4], [9, 5]].map(([sm, ls]: number[]) => o(sm, ls, "dom7", "(\u266d9)", "dom", HALF_WHOLE, "half-whole diminished"));
const WT7 = [[0, 0], [2, 1], [4, 2], [6, 4], [8, 5], [10, 6]].map(([sm, ls]: number[]) => o(sm, ls, "dom7", "(\u266f5)", "aug", WHOLE_TONE, "whole tone"));
const P4: PairUse = { id: "dim", say: "two major triads a tritone apart, from half-whole diminished", a: [0, 0, "maj"], b: [6, 4, "maj"], over: DIM7 };
const DIM_B: PairUse = { id: "dim2", say: "two major triads a tritone apart, a minor 3rd higher", a: [3, 2, "maj"], b: [9, 5, "maj"], over: DIM7 };
const DIM_M: PairUse = { id: "dimmin", say: "major and minor a minor 3rd apart, from half-whole diminished", a: [0, 0, "maj"], b: [3, 2, "min"], over: [DIM7[0], DIM7[2], DIM7[3]] };
const WT: PairUse = { id: "wt", say: "two augmented triads a whole step apart: the whole tone scale", a: [0, 0, "aug"], b: [10, 6, "aug"], over: WT7 };

export const PARTS: PartDef[] = [
  { id: "major", use: P1, labels: "minor", parent: "Dorian", gaps: [[2, 1]], patterns: true, shapes: 7,
    chords: [[P1, A_M7], [MAJ_23, D_7], [MAJ_12, D_SUS], [MAJ_56, G_MAJ]], explore: [P1, MAJ_23, MAJ_12, MAJ_56] },
  { id: "melodic", use: P2, labels: "minor", parent: "Melodic Minor", gaps: [[2, 1]], patterns: false, shapes: 4,
    chords: [[P2, A_MM], [MM_45, D_LD], [MM_45, GS_ALT], [MM_23, E_M6]], explore: [P2, MM_45, MM_23, MM_12] },
  { id: "harmonic", use: P3, labels: "minor", parent: "Harmonic Minor", gaps: [[5, 3]], patterns: false, shapes: 4,
    chords: [[P3, A_HM], [P3, E_PD], [HM_45, E_PD], [HM_34, B_HD], [HMAJ, E_M2]], explore: [P3, HM_45, HM_34, HMAJ] },
  { id: "symmetric", use: P4, labels: "dom", parent: "Diminished", gaps: [[3, 2], [9, 5]], patterns: false, shapes: 4,
    chords: [[P4, DIM7[0]], [P4, DIM7[1]], [DIM_B, DIM7[0]], [DIM_M, DIM7[0]], [WT, WT7[0]], [WT, WT7[1]]], explore: [P4, DIM_B, DIM_M, WT] },
];
/** A part by its number in the series (1 to 4); part 1 when there is none. */
export const partOf = (n: number | undefined): PartDef => PARTS[Math.max(0, Math.min(PARTS.length - 1, (n ?? 1) - 1))];

// ---- Grips: one triad on three neighbouring strings ----------------------------------------------------------------------------------
export const SET_COUNT = 4; // string sets: bass on string 6, 5, 4 or 3 (sets 0 to 3); a triad uses the bass string and the two above it
export const HOME_SET = 3; // the top three strings (G B e): where the lesson starts
export const SET_LABELS = ["String 6", "String 5", "String 4", "String 3"];
export const INV_NAMES = ["Root position", "First inversion", "Second inversion"];
export const SPAN = 4; // the most frets one triad shape may cover

export interface TGrip {
  which: number; // 0 for the first triad of the pair, 1 for the second
  inv: number; // 0 root in the bass, 1 the 3rd, 2 the 5th
  set: number;
  strings: number[]; // low string index first (0 is the low E)
  frets: number[];
  pitches: number[];
  names: string[];
  tones: number[]; // the chord tone of each note, bottom up (0 root, 1 3rd, 2 5th)
}
const TONE_ORDER = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];

/** Every closed voicing of a triad on a string set, fretted (no open string), from the nut up. */
export function triadGrips(t: Triad, which: number, set: number): TGrip[] {
  const strings = [set, set + 1, set + 2];
  const out: TGrip[] = [];
  for (let p0 = OPEN_MIDI[set] + 1; p0 <= OPEN_MIDI[set] + MAXF; p0++) {
    const inv = TONE_ORDER.findIndex((o: number[]) => t.pcs[o[0]] === p0 % 12);
    if (inv < 0) continue;
    const tones = TONE_ORDER[inv];
    const pitches = [p0];
    for (let j = 1; j < 3; j++) { let p = pitches[j - 1] + 1; while (p % 12 !== t.pcs[tones[j]]) p++; pitches.push(p); }
    const frets = pitches.map((p: number, j: number) => p - OPEN_MIDI[strings[j]]);
    if (Math.min(...frets) < 1 || Math.max(...frets) > MAXF || Math.max(...frets) - Math.min(...frets) > SPAN) continue;
    out.push({ which, inv, set, strings, frets, pitches, names: tones.map((tn: number) => t.notes[tn]), tones });
  }
  return out;
}

const mean = (fr: number[]): number => fr.reduce((s: number, f: number) => s + f, 0) / fr.length;
export interface Spot { a: TGrip; b: TGrip }
/**
 * The pair on a string set, one spot per voicing of the first triad, from the nut up. Each first-triad voicing is paired with the second triad's
 * voicing nearest to it on the neck (the closest average fret); on a tie, the higher one, then the same inversion. Two major triads a whole step
 * apart are then always the same shape two frets apart, and two augmented triads (one shape every four frets, so as near below as above) keep
 * the second triad on the same side all the way up the neck.
 */
export function spots(p: Pair, set: number): Spot[] {
  const A = triadGrips(p.a, 0, set);
  const B = triadGrips(p.b, 1, set);
  const out: Spot[] = [];
  for (const a of A) {
    let best: TGrip | null = null;
    let bd = Infinity;
    for (const b of B) {
      const d = Math.abs(mean(b.frets) - mean(a.frets)) + (mean(b.frets) >= mean(a.frets) ? 0 : 1e-3) + (b.inv === a.inv ? 0 : 1e-6);
      if (d < bd - 1e-9) { bd = d; best = b; }
    }
    if (best) out.push({ a, b: best });
  }
  return out;
}

/**
 * Every way to hold the pair in one position on a string set, for Explore: each grip of the first triad with each grip of the second where all
 * six notes lie within SPAN frets, plus each grip's nearest partner (as in `spots`) so no shape is left out. Ordered up the neck by the mean
 * fret, then the lowest fret. Walking it, one triad changes shape at a time: C xxx553 with D xxx232 below it, then with D xxx775 above it.
 */
export function allSpots(p: Pair, set: number): Spot[] {
  const A = triadGrips(p.a, 0, set);
  const B = triadGrips(p.b, 1, set);
  const keep = new Set<string>();
  const nearest = (g: TGrip, others: TGrip[]): number => {
    let best = -1;
    let bd = Infinity;
    others.forEach((o: TGrip, i: number) => { const d = Math.abs(mean(o.frets) - mean(g.frets)); if (d < bd - 1e-9) { bd = d; best = i; } });
    return best;
  };
  A.forEach((a: TGrip, i: number) => {
    B.forEach((b: TGrip, j: number) => { const fr = [...a.frets, ...b.frets]; if (Math.max(...fr) - Math.min(...fr) <= SPAN) keep.add(`${i},${j}`); });
    const j = nearest(a, B);
    if (j >= 0) keep.add(`${i},${j}`);
  });
  B.forEach((b: TGrip, j: number) => { const i = nearest(b, A); if (i >= 0) keep.add(`${i},${j}`); });
  const out: Spot[] = [...keep].map((key: string) => { const [i, j] = key.split(",").map(Number); return { a: A[i], b: B[j] }; });
  const m = (s: Spot): number => mean([...s.a.frets, ...s.b.frets]);
  const lo = (s: Spot): number => Math.min(...s.a.frets, ...s.b.frets);
  return out.sort((x: Spot, y: Spot) => m(x) - m(y) || lo(x) - lo(y));
}

/** One of the pair's first three positions on the top strings with the second triad's other shape beside it, as [the position, the mixed
 *  spot]: the first position, or the next when nothing fits beside that one (the lowest position can have nothing below it). The three grips
 *  together stay inside seven frets, so a line can climb through them. */
export function mixedSpot(p: Pair): [Spot, Spot] {
  const hs = spots(p, HOME_SET).slice(0, 3);
  const bs = triadGrips(p.b, 1, HOME_SET);
  for (const at of hs) {
    const fits = bs.filter((b: TGrip) => { const fr = [...b.frets, ...at.a.frets, ...at.b.frets]; return b.frets.join() !== at.b.frets.join() && Math.max(...fr) - Math.min(...fr) <= 6; });
    fits.sort((x: TGrip, y: TGrip) => Math.abs(mean(x.frets) - mean(at.a.frets)) - Math.abs(mean(y.frets) - mean(at.a.frets)));
    if (fits.length) return [at, { a: at.a, b: fits[0] }];
  }
  return [hs[0], hs[0]];
}

/** The fret the board starts at (one fret of room below the lowest, seven frets in all) for a set of frets. */
export function windowFor(fr: number[]): number {
  const lo = Math.min(...fr);
  const hi = Math.max(...fr);
  let wl = Math.max(0, lo - 1);
  if (hi > wl + 6) wl = hi - 6;
  return Math.max(0, Math.min(wl, MAXF - 6));
}

// ---- The six notes as a scale --------------------------------------------------------------------------------------------------------
/** The six notes in pitch-class order from a starting pitch class, and the semitone steps between them (the last step returns to the start). */
export function hexScale(p: Pair, from: number): { pcs: number[]; steps: number[] } {
  const pcs = [...p.a.pcs, ...p.b.pcs].sort((x: number, y: number) => ((x - from + 12) % 12) - ((y - from + 12) % 12));
  const steps = pcs.map((pc: number, j: number) => ((pcs[(j + 1) % 6] - pc + 12) % 12) || 12);
  return { pcs, steps };
}
/** The name of a pitch in the pair, as its triad spells it. */
export function nameIn(p: Pair, pitch: number): string {
  const pc = ((pitch % 12) + 12) % 12;
  const ia = p.a.pcs.indexOf(pc);
  if (ia >= 0) return p.a.notes[ia];
  const ib = p.b.pcs.indexOf(pc);
  return ib >= 0 ? p.b.notes[ib] : FLAT_NAMES[pc];
}

export interface BoxNote { s: number; f: number; pitch: number; name: string; which: number } // which: 0 or 1 for the triads, -1 for a note outside the pair (`extras`)
/**
 * All six notes in one position: every place on all six strings, from the lowest fret of a spot to four frets above it (five frets), one dot per
 * pitch (the same pitch on two strings is shown once, on the lower string, unless one of them is a note of the spot).
 */
export function scaleBox(p: Pair, sp: Spot, extras: { pc: number; name: string }[] = []): BoxNote[] {
  const fr = [...sp.a.frets, ...sp.b.frets];
  const lo = Math.min(...fr);
  const hi = Math.max(lo + 4, Math.max(...fr));
  const inSpot = (s: number, f: number): boolean => [sp.a, sp.b].some((g: TGrip) => g.strings.some((st: number, j: number) => st === s && g.frets[j] === f));
  const keep = new Map<number, BoxNote>();
  for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f++) {
    const pitch = OPEN_MIDI[s] + f;
    const extra = extras.find((x: { pc: number; name: string }) => x.pc === pitch % 12);
    const which = extra ? -1 : whichTriad(p, pitch);
    if (which < 0 && !extra) continue;
    const b: BoxNote = { s, f, pitch, name: extra ? extra.name : nameIn(p, pitch), which };
    const cur = keep.get(pitch);
    if (!cur || (inSpot(s, f) && !inSpot(cur.s, cur.f))) keep.set(pitch, b);
  }
  return [...keep.values()].sort((x: BoxNote, y: BoxNote) => x.pitch - y.pitch);
}

// ---- Parent scales: which bigger scales hold all six notes ----------------------------------------------------------------------------
export const PARENTS: { id: string; label: string; offs: number[] }[] = [
  { id: "major", label: "major", offs: [0, 2, 4, 5, 7, 9, 11] },
  { id: "harm", label: "harmonic minor", offs: [0, 2, 3, 5, 7, 8, 11] },
  { id: "mel", label: "melodic minor", offs: [0, 2, 3, 5, 7, 9, 11] },
  { id: "hw", label: "half-whole diminished", offs: [0, 1, 3, 4, 6, 7, 9, 10] },
  { id: "wt", label: "whole tone", offs: [0, 2, 4, 6, 8, 10] },
  { id: "aug", label: "augmented", offs: [0, 3, 4, 7, 8, 11] },
];
/**
 * Every parent scale (major, harmonic minor, melodic minor, half-whole diminished, whole tone, augmented) on every root that holds all six notes, as
 * short phrases: "G major", "E melodic minor", "C/E♭/G♭/A half-whole diminished" (a symmetric scale lists each root it repeats on).
 */
export function parents(p: Pair): string[] {
  const six = [...p.a.pcs, ...p.b.pcs];
  const out: string[] = [];
  for (const sc of PARENTS) {
    const roots: number[] = [];
    for (let t = 0; t < 12; t++) { const pcs = sc.offs.map((o: number) => (o + t) % 12); if (six.every((n: number) => pcs.includes(n))) roots.push(t); }
    if (!roots.length) continue;
    // A symmetric scale (fewer than seven notes, or the eight-note diminished) is one scale on several roots: list them once, joined by slashes.
    if (sc.offs.length !== 7) out.push(`${roots.map((t: number) => FLAT_NAMES[t]).join("/")} ${sc.label}`);
    else roots.forEach((t: number) => out.push(`${FLAT_NAMES[t]} ${sc.label}`));
  }
  return out;
}

/** The pitch class of a note name such as "F♯" or "B♭♭". */
export const pcOfName = (nm: string): number => (NATURAL[LETTERS.indexOf(nm[0])] + [...nm.slice(1)].reduce((s: number, c: string) => s + (c === "♭" ? -1 : c === "♯" ? 1 : 0), 0) + 120) % 12;
