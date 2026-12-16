import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import Board from "../shared/drop/Board";
import type { Voice } from "../shared/drop/Board";
import { DROP2, DROP3, instances, homeFor, viewVoices, windowFor, Q, chordName, toneIv, rootName } from "../shared/drop/theory";
import type { DropType, VV } from "../shared/drop/theory";
import { KEYS, titleNodes } from "../shared/notation";
import { SUS7, leadPair, susName, windowFor as susWindow, frets as susFrets, strings as susStrings, tones as susTones } from "../lessons/sus-chords/theory";
import { walk as quartalWalk, title as quartalTitle, ivLabel, windowFor as quartalWindow } from "../lessons/quartal-chords/theory";
import { INK, INK2, PAGE, RED, SERIF, SANS, REALBOOK } from "../shared/ui";
import { OPEN_MIDI } from "../shared/drop/theory";
import { shapesFor, ivOf, pc, windowFor as lickWindow } from "../shared/lick/theory";
import type { Spot } from "../shared/lick/theory";
import { LICK, SHAPES as LICK_SHAPES } from "../lessons/altered-lick/lick";
import { LICK as SEQ, SHAPES as SEQ_SHAPES, HOME as SEQ_HOME } from "../lessons/altered-sequence/lick";
import { LICK as SEQ2, SHAPES as SEQ2_SHAPES, HOME as SEQ2_HOME } from "../lessons/altered-sequence-2/lick";
import type { Lick, ShapeDef } from "../shared/lick/theory";
import { pairUse, partOf, spots as pairSpots, scaleBox, ivOver, windowFor as pairWindow, triadName, HOME_SET, BLUE, ORANGE } from "../lessons/triad-pairs/theory";
import type { BoxNote } from "../lessons/triad-pairs/theory";

// The 1200x630 link-preview cards (Open Graph / Twitter). Drawn by the same Board and chord-name code as the lessons, and captured by
// tests/make-share-cards.js; nothing here is a picture of its own.
export interface CardSpec { kind: "catalog" | "lesson"; title: string; subtitle: string; chord: { drop?: "drop2" | "drop3"; set: number; inv: number; rootless?: boolean; sus?: boolean; quartal?: boolean; lick?: boolean | string; triadPairs?: boolean; part?: number } }

// The 7sus4 card: D7sus4 over its 4th (G) on the highest four strings, in the key of A, the first chord of the lesson's pair.
function buildSus() {
  const A = KEYS.find((x) => x.id === "A") ?? KEYS[0];
  const p = leadPair(A);
  const fr = susFrets(p.a);
  const st = susStrings(p.a);
  const tn = susTones(p.a);
  const voices: Voice[] = fr.map((f: number, j: number): Voice => ({ s: st[j], f, fill: tn[j] === 0 ? RED : INK, label: toneIv(SUS7, tn[j]), op: 1, halo: false }));
  return { name: susName(A, 5, p.a.inv), voices, wl: susWindow([...fr, ...susFrets(p.b)]), root: "A" };
}

// The quartal card: the first chord of the lesson (G C F♯ B, xx5577) in the key of A.
function buildQuartal() {
  const A = KEYS.find((x) => x.id === "A") ?? KEYS[0];
  const g = quartalWalk(A)[0];
  const voices: Voice[] = g.frets.map((f: number, j: number): Voice => ({ s: g.strings[j], f, fill: (g.pitches[j] - A.pc) % 12 === 0 ? RED : INK, label: ivLabel(A, g.pitches[j]), op: 1, halo: false }));
  return { name: quartalTitle(g), voices, wl: quartalWindow(g.frets), root: "A" };
}

// A lick card: the lick's home shape (the one its Lick step shows), read as the lesson reads the whole lick: every note over A7(alt) named from A (the root red),
// the notes it lands on over a later chord (D-7) as dotted rings named over that chord. `lick: true` is the altered lick; a string names
// another lick lesson.
const LICKS: Record<string, [Lick, ShapeDef[], number]> = { "altered-lick": [LICK, LICK_SHAPES, 0], "altered-sequence": [SEQ, SEQ_SHAPES, SEQ_HOME], "altered-sequence-2": [SEQ2, SEQ2_SHAPES, SEQ2_HOME] };
function buildLick(id: string) {
  const [LICK, LICK_SHAPES, home] = LICKS[id];
  const sh = shapesFor(LICK, LICK_SHAPES)[home];
  const same = (a: Spot, b: Spot): boolean => a.s === b.s && a.f === b.f;
  const spots = sh.spots.filter((x: Spot, i: number) => sh.spots.findIndex((y: Spot) => same(x, y)) === i);
  const voices: Voice[] = spots.map((x: Spot): Voice => {
    const midi = OPEN_MIDI[x.s] + x.f;
    const uses = LICK.notes.map((n, i: number) => (same(sh.spots[i], x) ? n.chord : -1)).filter((c: number) => c >= 0);
    const landing = !uses.includes(0);
    const c = LICK.chords[landing ? uses[0] : 0];
    return { s: x.s, f: x.f, fill: !landing && pc(midi - c.root) === 0 ? RED : INK, label: ivOf(c, midi), op: 1, halo: false, dashed: landing };
  });
  return { name: LICK.chords[0].name, voices, wl: lickWindow(sh.lo, sh.hi), root: "A" };
}

// A triad pairs card: the part's pair in A, in its first position on the top strings, the six notes around it on every string,
// each dot in its triad's colour and named from A the way the part names them; the name is the pair, each triad in its colour.
function buildTriadPairs(n?: number): { name: string; nameNode: ReactNode; voices: Voice[]; wl: number; root: string } {
  const A = KEYS.find((x) => x.id === "A") ?? KEYS[0];
  const part = partOf(n);
  const p = pairUse(A, part.use);
  const box = scaleBox(p, pairSpots(p, HOME_SET)[0]);
  const voices: Voice[] = box.map((b: BoxNote): Voice => ({ s: b.s, f: b.f, fill: b.which ? ORANGE : BLUE, label: ivOver(part.labels, A.pc, b.pitch), op: 1, halo: false }));
  const nameNode = <><span style={{ color: BLUE }}>{titleNodes(triadName(p, 0), 1)}</span><span style={{ fontFamily: SANS, fontSize: 48, color: INK2, margin: "0 0.2em" }}>+</span><span style={{ color: ORANGE }}>{titleNodes(triadName(p, 1), 1)}</span></>;
  return { name: `${triadName(p, 0)} + ${triadName(p, 1)}`, nameNode, voices, wl: pairWindow(box.map((b: BoxNote) => b.f)), root: "A" };
}

function build(spec: CardSpec): { name: string; nameNode?: ReactNode; voices: Voice[]; wl: number; root: string } {
  if (spec.chord.triadPairs) return buildTriadPairs(spec.chord.part);
  if (spec.chord.lick) return buildLick(typeof spec.chord.lick === "string" ? spec.chord.lick : "altered-lick");
  if (spec.chord.quartal) return buildQuartal();
  if (spec.chord.sus) return buildSus();
  const k = KEYS[0];
  const dt: DropType = spec.chord.drop === "drop3" ? DROP3 : DROP2;
  const q = Q(spec.chord.rootless ? "dom7" : "maj7");
  const list = instances(k, spec.chord.set, spec.chord.inv, dt);
  const inst = list[homeFor(list, [q], ["drop"])];
  const vv = viewVoices(inst, q, "drop") as VV[];
  const wl = windowFor(inst, [q], ["drop"]) ?? 0;
  let name = chordName(k, q, spec.chord.inv);
  const voices: Voice[] = vv.map((v: VV): Voice => ({ s: v.s, f: v.f, fill: v.tone === 0 ? RED : INK, label: toneIv(q, v.tone), op: 1, halo: false }));
  if (spec.chord.rootless) {
    // The dominant 9 without its root: E G B-flat D (3 5 b7 9), the missing root a dashed red ring on the A string.
    const D9 = [[2, 14, "3"], [3, 15, "♭7"], [4, 15, "9"], [5, 15, "5"]] as [number, number, string][];
    voices.length = 0;
    D9.forEach(([s, f, l]) => voices.push({ s, f, fill: INK, label: l, op: 1, halo: false }));
    voices.push({ s: 1, f: 15, fill: RED, label: "R", op: 1, halo: false, dashed: true });
    name = "C9";
  }
  return { name, voices, wl: spec.chord.rootless ? 13 : wl, root: rootName(k) };
}

function Card(props: { spec: CardSpec }) {
  const { spec } = props;
  const b = build(spec);
  const lesson = spec.kind === "lesson";
  return (
    <div id="card" style={{ width: 1200, height: 630, boxSizing: "border-box", padding: "56px 64px", backgroundColor: PAGE, color: INK, display: "grid", gridTemplateColumns: "470px 1fr", columnGap: 48, alignItems: "center", fontFamily: SANS, position: "relative" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontFamily: SANS, fontSize: 24, fontWeight: 600, letterSpacing: "0.03em", color: INK2 }}>{lesson ? "Advanced Guitar Theory" : "Interactive fretboard lessons"}</div>
        <div style={{ fontFamily: SERIF, fontSize: lesson ? 62 : 74, lineHeight: 1.04, letterSpacing: "-1.5px", fontWeight: 400 }}>{spec.title}</div>
        {lesson ? <div style={{ fontFamily: REALBOOK, fontSize: 84, lineHeight: 1.1, marginTop: 6 }}>{b.nameNode ?? titleNodes(b.name, 1)}</div> : null}
        <div style={{ fontFamily: SANS, fontSize: 26, lineHeight: 1.35, fontWeight: 350, color: INK2 }}>{spec.subtitle}</div>
      </div>
      <div style={{ backgroundColor: PAGE }}><Board voices={b.voices} wl={b.wl} lefty={false} onPlay={() => {}} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, backgroundColor: INK }} />
    </div>
  );
}

(window as unknown as { renderCard: (s: CardSpec) => void }).renderCard = (spec: CardSpec) => {
  const el = document.getElementById("root") as HTMLElement;
  createRoot(el).render(<Card spec={spec} />);
};
