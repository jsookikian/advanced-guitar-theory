import { OPEN_MIDI } from "../drop/theory";

// Pure music logic for a lick lesson: the lick as pitches and rhythm over its chords, the hand positions it can be played in (computed, never
// drawn by hand), and the scale around each position. No React here, so tests can load it.

// A chord the lick is played over. `labels` names every semitone above the root as this chord's own interval (♯9 over an altered dominant,
// 9 over a minor 7); `scale` is the semitones of the scale shown behind the lick while this chord sounds.
export interface LickChord { root: number; rootName: string; name: string; labels: string[]; scale: number[]; scaleName: string }
// One note: MIDI pitch (as the guitar sounds it), when it starts and how long it lasts in 16ths from the first downbeat (a pickup is negative),
// and which chord it is heard over.
export interface LickNote { midi: number; at: number; len: number; chord: number }
export interface Lick { chords: LickChord[]; notes: LickNote[] }
// A place on the neck: string index (0 = string 6, low E) and fret.
export interface Spot { s: number; f: number }
// A hand position the whole lick fits in: index finger at fret `p`, one finger per fret up to p + 3, and, when `stretch`, the pinky
// reaching p + 4. `shift` is how far the lick is moved from where it is written (-12 = an octave down).
// `strings` keeps the lick on those strings (string numbers, 1 = high E); `adjust` lets single notes move an octave so the line stays on them,
// as few as possible. `frets` pins the fingering (string number, fret per note) where a lesson wants its own; otherwise it is computed.
// `steps` moves the lick through its scale first (see transposeIn); `pitches` gives a version of the line note for note instead (a
// transposition someone wrote out, with its own ending).
// `endShift` moves the notes over the last chord (the resolution) by octaves, as a whole.
export interface ShapeDef { shift: number; p: number; stretch: boolean; note?: string; strings?: number[]; adjust?: boolean; frets?: [number, number][]; steps?: number; pitches?: number[]; endShift?: number }
// `moved[i]` is how far note i is played from where the shape's octave puts it (0, 12 up, -12 down).
export interface Shape extends ShapeDef { spots: Spot[]; lo: number; hi: number; strings: number[]; moved: number[] }

export const pc = (m: number): number => ((m % 12) + 12) % 12;
export const ivOf = (c: LickChord, midi: number): string => c.labels[pc(midi - c.root)];

/**
 * Finger the pitches in one hand position, or null when one of them has no place there. Every note may sit on any string where its fret is
 * inside the position; the choice with the fewest skipped strings wins, and a pinky stretch (fret p + 4) costs a little, so it is used only
 * where it saves a string skip or is the only place. Ties keep the lower string, which keeps a line on neighbouring strings.
 */
// A pitch has one place in a shape: where a stretch puts the same note on two strings (fret f on string 2 is fret f + 4 on string 3), the
// higher string, lower fret, is the one used and shown.
const onePlace = (m: number, lo: number, hi: number, allowed: number[] = [0, 1, 2, 3, 4, 5]): Spot[] => {
  const all = allowed.map((s: number) => ({ s, f: m - OPEN_MIDI[s] })).filter((x: Spot) => x.f >= lo && x.f <= hi && x.f >= 1);
  return all.length ? [all.reduce((a: Spot, b: Spot) => (b.f < a.f ? b : a))] : [];
};

/**
 * Finger the pitches in one hand position, or null when one of them has no place there. Each note goes where its fret is inside the position
 * (on the allowed strings; with `adjust`, an octave up or down when it has no place as it is). The cheapest choice wins: a moved note costs
 * most, then each skipped string, then a pinky stretch (fret p + 4), so a stretch is used only where it saves a skip or is the only place.
 */
export function fitAt(pitches: number[], p: number, stretch: boolean, allowed: number[] = [0, 1, 2, 3, 4, 5], adjust = false): Spot[] | null {
  const hi = p + (stretch ? 4 : 3);
  const places = (m: number): (Spot & { o: number })[] => (adjust ? [0, 12, -12] : [0])
    .flatMap((o: number) => onePlace(m + o, p, hi, allowed).map((x: Spot) => ({ ...x, o })));
  let layer: { cost: number; path: Spot[] }[] = [{ cost: 0, path: [] }];
  for (const m of pitches) {
    const opts = places(m);
    if (opts.length === 0) return null;
    layer = opts.map((sp: Spot & { o: number }) => {
      let best: { cost: number; path: Spot[] } | null = null;
      for (const prev of layer) {
        const last = prev.path[prev.path.length - 1];
        const skip = last ? Math.max(0, Math.abs(last.s - sp.s) - 1) : 0;
        const c = prev.cost + (sp.o ? 100 : 0) + skip + (sp.f === p + 4 ? 2 : 0);
        if (!best || c < best.cost) best = { cost: c, path: [...prev.path, { s: sp.s, f: sp.f }] };
      }
      return best as { cost: number; path: Spot[] };
    });
  }
  layer.sort((a, b) => a.cost - b.cost);
  return layer[0].path;
}

// The shapes a lesson teaches, each fingered by fitAt. A definition that does not fit throws, so a bad lesson config fails the build's tests.
export function shapesFor(lick: Lick, defs: ShapeDef[]): Shape[] {
  return defs.map((d: ShapeDef): Shape => {
    const allowed = d.strings ? d.strings.map((n: number) => 6 - n) : undefined;
    const last = lick.chords.length - 1;
    const base = (d.pitches ?? transposeIn(lick, d.steps ?? 0)).map((m: number, i: number) => m + (lick.notes[i].chord === last ? d.endShift ?? 0 : 0));
    const spots = d.frets ? d.frets.map(([str, f]: [number, number]): Spot => ({ s: 6 - str, f })) : fitAt(base.map((m: number) => m + d.shift), d.p, d.stretch, allowed, d.adjust);
    if (!spots) throw new Error(`The lick does not fit at fret ${d.p} (shift ${d.shift})`);
    const fs = spots.map((x: Spot) => x.f);
    const moved = spots.map((x: Spot, i: number) => OPEN_MIDI[x.s] + x.f - base[i] - d.shift);
    return { ...d, spots, lo: Math.min(...fs), hi: Math.max(...fs), strings: [...new Set(spots.map((x: Spot) => x.s))].sort((a, b) => a - b), moved };
  });
}

/**
 * The lick moved `steps` notes along the scale of the chord each note is over (up when positive), so it keeps its contour and stays in the
 * scale. A note outside the scale (a chromatic approach) keeps its distance in semitones from the note after it. Notes over a chord listed in
 * `fixed` are not moved. Pitches only; the shape picks the octave and the frets.
 */
export function transposeIn(lick: Lick, steps: number, fixed: number[] = []): number[] {
  const out: (number | null)[] = lick.notes.map((n: LickNote): number | null => {
    const c = lick.chords[n.chord];
    if (steps === 0 || fixed.includes(n.chord)) return n.midi;
    const sc = [...c.scale].sort((a, b) => a - b);
    const rel = n.midi - c.root;
    const oct = Math.floor(rel / 12);
    const deg = sc.indexOf(pc(rel));
    if (deg < 0) return null;
    const t = deg + steps;
    const o2 = oct + Math.floor(t / sc.length);
    return c.root + 12 * o2 + sc[((t % sc.length) + sc.length) % sc.length];
  });
  for (let i = out.length - 1; i >= 0; i--) if (out[i] === null) out[i] = (out[i + 1] ?? lick.notes[i].midi) + (lick.notes[i].midi - (lick.notes[i + 1]?.midi ?? lick.notes[i].midi));
  return out as number[];
}

// Every single-position shape the lick has (for tests and for finding shapes in a new lick): both octaves, every fret, with and without the stretch.
export function allShapes(lick: Lick, maxFret = 20): Shape[] {
  const seen = new Set<string>();
  const out: Shape[] = [];
  for (const shift of [0, -12, 12]) for (let p = 1; p <= maxFret; p++) for (const stretch of [false, true]) {
    const spots = fitAt(lick.notes.map((n: LickNote) => n.midi + shift), p, stretch);
    if (!spots || Math.max(...spots.map((x: Spot) => x.f)) > maxFret) continue;  // (the lick as it is; transpositions are tested in the lesson's own test)
    const sig = spots.map((x: Spot) => `${x.s}:${x.f}`).join(" ");
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(...shapesFor(lick, [{ shift, p, stretch }]));
  }
  return out;
}

// The scale of a chord around a shape: every scale note between the shape's lowest and highest fret, each pitch once (see onePlace).
export interface BoxNote extends Spot { midi: number }
export function scaleBox(c: LickChord, lo: number, hi: number, strings: number[] = [0, 1, 2, 3, 4, 5]): BoxNote[] {
  const out: BoxNote[] = [];
  for (const s of strings) for (let f = Math.max(1, lo); f <= hi; f++) {
    const midi = OPEN_MIDI[s] + f;
    const here = onePlace(midi, lo, hi, strings)[0];
    if (c.scale.includes(pc(midi - c.root)) && here.s === s) out.push({ s, f, midi });
  }
  return out;
}

// The board shows seven frets from `wl`: centre the shape in them.
export const windowFor = (lo: number, hi: number): number => Math.max(1, lo - Math.floor((7 - (hi - lo + 1)) / 2));

// Note names for the board's Names mode, spelled from each chord's scale (flats for this site's altered and minor keys).
const FLAT_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
export const noteName = (midi: number): string => FLAT_NAMES[pc(midi)];

// Interval tables, one per chord sound.
export const LABELS = {
  alt: ["R", "♭9", "9", "♯9", "3", "11", "♭5", "5", "♭13", "13", "♭7", "7"],
  m7: ["R", "♭9", "9", "♭3", "3", "11", "♭5", "5", "♭13", "13", "♭7", "7"],
};
export const ALTERED = [0, 1, 3, 4, 6, 8, 10];
