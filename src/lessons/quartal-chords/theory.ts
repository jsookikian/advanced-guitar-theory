import { OPEN_MIDI, MAXF, spellAt } from "../../shared/drop/theory";
import type { RootDef } from "../../shared/drop/theory";

// Pure music theory for the quartal chords lesson (no React). A quartal chord here is four notes of the mode, each a scale 4th above the one
// below (three scale steps up: 1 4 7 3 in scale numbers, so in A Dorian A D G C). Everything is computed from the key; the shapes follow.
// The Dorian mode: semitones above the key's root of its seven degrees.
export const OFFS = [0, 2, 3, 5, 7, 9, 10];
export const SPAN = 4; // frets between the lowest and highest fret of one grip
export const SET_COUNT = 3; // string sets: bass on string 6, 5 or 4 (sets 0, 1, 2); the chord uses the bass string and the three above it
export const HOME_SET = 2; // the top four strings: where the lesson starts
export const HOME_DEG = 6; // the lesson's first chord is stacked from the 7th degree (G in A Dorian: xx5577)
export const PASS_DEG = 0; // the chromatic passing chord is the shape of the chord on this degree (A D G C) slid up one fret

export const degOf = (n: number): number => ((n % 7) + 7) % 7;
/** The pitch (MIDI) of scale step `n`: n = 0 is the key's root in the lowest octave, 7 is the root an octave up. */
export const scalePitch = (k: RootDef, n: number): number => k.pc + 12 * Math.floor(n / 7) + OFFS[degOf(n)];
/** The note name of scale step `n`, spelled by interval (a letter per degree). */
export const noteOfStep = (k: RootDef, n: number): string => spellAt(k, degOf(n), OFFS[degOf(n)]);

export interface Grip {
  n: number; // the scale step of the bottom note: the chord is steps n, n+3, n+6, n+9
  deg: number; // degree of the bottom note, 0 to 6
  set: number;
  strings: number[]; // low string index first (0 is the low E)
  frets: number[];
  pitches: number[];
  names: string[]; // note names, bottom to top
  passing: boolean; // a chromatic passing chord: a diatonic grip slid up one fret
}

const label12 = ["R", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];
/** The interval of a pitch above the key's root, as the lesson writes it (R, 2, ♭3, 4, 5, 6, ♭7 inside the mode). */
export const ivLabel = (k: RootDef, pitch: number): string => label12[(((pitch - k.pc) % 12) + 12) % 12];

const strsOf = (set: number): number[] => [set, set + 1, set + 2, set + 3];
function make(k: RootDef, n: number, set: number): Grip | null {
  const strings = strsOf(set);
  const pitches = [0, 3, 6, 9].map((d: number) => scalePitch(k, n + d));
  const frets = pitches.map((p: number, j: number) => p - OPEN_MIDI[strings[j]]);
  if (Math.min(...frets) < 1 || Math.max(...frets) > MAXF || Math.max(...frets) - Math.min(...frets) > SPAN) return null;
  return { n, deg: degOf(n), set, strings, frets, pitches, names: [0, 3, 6, 9].map((d: number) => noteOfStep(k, n + d)), passing: false };
}

const cache = new Map<string, Grip[]>();
/** Every quartal chord of the mode on a string set, fretted (no open string), from the nut up, one per scale step. */
export function grips(k: RootDef, set: number): Grip[] {
  const id = `${k.pc}:${set}`;
  const have = cache.get(id);
  if (have) return have;
  const out: Grip[] = [];
  for (let n = 0; n < 70; n++) { const g = make(k, n, set); if (g) out.push(g); }
  cache.set(id, out);
  return out;
}

/** The chromatic passing chord: the grip on scale step n slid up one fret, spelled as a stack of 4ths one letter higher (B♭ E♭ A♭ D♭ in A). */
export function passingOf(k: RootDef, g: Grip): Grip {
  const steps = [0, 3, 6, 9].map((d: number) => g.n + d);
  return {
    ...g,
    frets: g.frets.map((f: number) => f + 1),
    pitches: g.pitches.map((p: number) => p + 1),
    names: steps.map((s: number) => spellAt(k, degOf(s) + 1, OFFS[degOf(s)] + 1)),
    passing: true,
  };
}

/** The lesson's first chord: the lowest quartal chord on the top four strings stacked from the 7th degree (xx5577 in A Dorian). */
export const homeGrip = (k: RootDef): Grip => grips(k, HOME_SET).find((g: Grip) => g.deg === HOME_DEG) as Grip;

/**
 * The walk up the neck from the first chord: each next chord of the mode, one scale step higher, up to the first chord again an octave up (or
 * earlier when the neck runs out). Diatonic chords only; the chromatic passing chord is taught afterwards (see `chromatic`).
 */
export function walk(k: RootDef): Grip[] {
  const list = grips(k, HOME_SET);
  const h = homeGrip(k);
  const out: Grip[] = [h];
  for (let i = 1; i <= 7; i++) {
    const g = list.find((x: Grip) => x.n === h.n + i);
    if (!g) break;
    out.push(g);
  }
  return out;
}

/** The chromatic step between the second and third shapes: the second shape (A D G C), slid up one fret, then the third shape (B E A D). */
export function chromatic(k: RootDef): { from: Grip; pass: Grip; to: Grip } {
  const w = walk(k);
  const from = w.find((g: Grip) => g.deg === PASS_DEG && g.n > w[0].n) as Grip;
  const to = w.find((g: Grip) => g.n === from.n + 1) as Grip;
  return { from, pass: passingOf(k, from), to };
}

/** Where in a grip's four intervals the tritone sits (0 = the lowest pair, 1 = the middle, 2 = the highest pair), or -1 when every 4th is perfect. */
export const tritoneAt = (g: Grip): number => [0, 1, 2].find((j: number) => g.pitches[j + 1] - g.pitches[j] === 6) ?? -1;

/**
 * The scale in one position around a grip: every note of the mode on all six strings within five frets, starting one fret below the grip's lowest
 * (frets 4 to 8 in A Dorian for xx5577). The lesson shows it whole first, then greyed out behind the chord.
 */
export interface BoxNote { s: number; f: number; pitch: number; name: string }

// The five CAGED shapes of the mode (A Dorian is G major's shapes). Each is a window of five frets; the first fret of each, relative to the fret where the
// parent major scale's root sits on the low E string, is -3 (G shape), -1 (E shape), +1 (D shape), +4 (C shape), +6 (A shape), repeating every 12 frets.
// In A Dorian (parent G major, root at fret 3) that is frets 0-4, 2-6, 4-8, 7-11 and 9-13, then 12-16 and so on.
export const CAGED_OFFS = [-3, -1, 1, 4, 6];
export const CAGED_SPAN = 4;
/** The CAGED shape (first and last fret) that holds a grip: the window containing all its frets whose middle is nearest the grip's middle, the lower one on a tie. */
export function cagedWindow(k: RootDef, g: Grip): [number, number] {
  const r = (((k.pc + 10) % 12) - 4 + 12) % 12;
  const lo = Math.min(...g.frets);
  const hi = Math.max(...g.frets);
  let best: number | null = null;
  for (let m = -1; m <= 2; m++) for (const o of CAGED_OFFS) {
    const a = r + o + 12 * m;
    if (a > lo || a + CAGED_SPAN < hi) continue;
    if (best === null || Math.abs(a + CAGED_SPAN / 2 - (lo + hi) / 2) < Math.abs(best + CAGED_SPAN / 2 - (lo + hi) / 2) - 1e-9) best = a;
  }
  const a = best ?? Math.max(0, lo - 1);
  return [a, a + CAGED_SPAN];
}
export function scaleBox(k: RootDef, g: Grip): BoxNote[] {
  const [wlo, whi] = cagedWindow(k, g);
  const byPc = new Map<number, string>();
  for (let n = 0; n < 7; n++) byPc.set(scalePitch(k, n) % 12, noteOfStep(k, n));
  const out: BoxNote[] = [];
  for (let s = 0; s < 6; s++) for (let f = Math.max(0, wlo); f <= whi; f++) { const pitch = OPEN_MIDI[s] + f; const name = byPc.get(pitch % 12); if (name) out.push({ s, f, pitch, name }); }
  // One dot per note: the same pitch on two strings is shown once, on the lower string, unless one of them is the chord's own dot.
  const inChord = (b: BoxNote): boolean => g.strings.some((st: number, j: number) => st === b.s && g.frets[j] === b.f);
  const keep = new Map<number, BoxNote>();
  for (const b of out) { const cur = keep.get(b.pitch); if (!cur || (inChord(b) && !inChord(cur))) keep.set(b.pitch, b); }
  return [...keep.values()];
}

/** "x x 5 5 7 7": the fret on each string from the low E, x for a string not played. */
export const tab = (g: Grip): string => [0, 1, 2, 3, 4, 5].map((s: number) => { const j = g.strings.indexOf(s); return j < 0 ? "x" : String(g.frets[j]); }).join(" ");

/** The fret the board starts at (one fret of room below the lowest, seven frets in all) for a set of frets. */
export function windowFor(fr: number[]): number {
  const lo = Math.min(...fr);
  const hi = Math.max(...fr);
  let wl = Math.max(0, lo - 1);
  if (hi > wl + 6) wl = hi - 6;
  return Math.max(0, Math.min(wl, MAXF - 6));
}

/** The shapes are numbered in order up the mode from the first one: Shape 1 is the 7th-degree chord (xx5577 in A Dorian), Shape 2 the next, and so on. */
export const shapeNo = (g: Grip): number => ((g.deg - HOME_DEG + 7) % 7) + 1;
/** The title of a grip: "Shape 3", or "Chromatic" for the passing chord. */
export const title = (g: Grip): string => (g.passing ? "Chromatic" : `Shape ${shapeNo(g)}`);

/**
 * The chord symbol suffix for a set of notes over a bass note, from the semitones above the bass (0 is the bass itself, ignored): quality, 6th or 7th,
 * sus, then the extensions in brackets. "m7(11)" for A D G C over A, "7sus4" over D, "sus4(add9)" over G, "6(9)" over C.
 */
export function chordSuffix(rels: number[]): string {
  const has = (n: number): boolean => rels.includes(n);
  const m3 = has(3);
  const M3 = has(4);
  const p5 = has(7);
  const b5 = has(6) && !p5;
  const b7 = has(10);
  const M7 = has(11);
  const six = has(9) && !b7 && !M7;
  const sus4 = !m3 && !M3 && has(5);
  const sus2 = !m3 && !M3 && !sus4 && has(2) && !six;
  const ext: string[] = [];
  if (b5) ext.push("♭5");
  if (has(1)) ext.push("♭9");
  if (has(2) && !sus2) ext.push("9");
  if (has(5) && !sus4) ext.push("11");
  if (has(6) && p5) ext.push("♯11");
  if (has(8)) ext.push("♭13");
  if (has(9) && (b7 || M7)) ext.push("13");
  let out = m3 ? (M7 ? "m(maj7)" : b7 ? "m7" : six ? "m6" : "m") : M7 ? "maj7" : b7 ? "7" : six ? "6" : "";
  if (sus4) out += "sus4";
  if (sus2) out += "sus2";
  const bare = !b7 && !M7 && !six;
  if (ext.length === 1 && bare && !ext[0].startsWith("♭") && !ext[0].startsWith("♯")) out += `(add${ext[0]})`;
  else if (ext.length) out += `(${ext.join(",")})`;
  return out;
}
