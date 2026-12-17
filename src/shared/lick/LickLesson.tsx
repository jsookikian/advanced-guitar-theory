import { useState, useEffect, useRef } from "grok/canvas";
import type { CSSProperties, ChangeEvent, MouseEvent, PointerEvent, ReactNode } from "grok/canvas";
import { pluck, playPhrase, playLine, stopAll, getMetronomeVolume, setMetronomeVolume, setInstrument, getLength, setLength, LENGTHS, INSTRUMENTS, startDrone, stopDrone } from "../audio";
import type { InstrumentId, LengthId } from "../audio";
import { SITE_ROOT } from "../site-root";
import Tutorial from "../Tutorial";
import type { TutStep } from "../Tutorial";
import { Pip } from "../pip";
import { chordify, titleNodes, asciiName } from "../notation";
import { INK, INK2, PAGE, LINE, LINE_UI, TEAL, RED, SERIF, REALBOOK, SANS, EASE, Tabs, lockPaint, fitBoard, StickyHeader, STICKY_CSS } from "../ui";
import { shareBoard } from "../share";
import Board from "../drop/Board";
import type { Voice, BackDot } from "../drop/Board";
import { OPEN_MIDI } from "../drop/theory";
import { shapesFor, scaleBox, windowFor, ivOf, noteName, pc } from "./theory";
import type { Lick, LickChord, LickNote, Shape, ShapeDef, Spot, BoxNote } from "./theory";

// The Lick lesson: one lick, taught in four steps. Scale (the scale the lick lives in, around the home shape), Lick (the whole line in the
// home shape, then piece by piece), Shapes (the same line in every hand position the lesson lists) and Explore. A lick lesson is a config: the lick,
// its shapes and pieces, and its own words; this file is the screen. Board only: the dots of the piece being learned are lit and numbered in
// playing order, the rest of the scale stays greyed behind them, and Hear it plays the line in rhythm while each dot pops as it sounds.
interface Helpful { topic: string; why: string; href: string | null }
declare const __HELPFUL__: Helpful[];

// Pips for the words: an interval (R in red), or a note name (red when it is the chord's root).
export interface Say { text: ReactNode; sub?: string }
export interface Words {
  ip: (label: string) => ReactNode;
  np: (note: string, root?: string) => ReactNode;
  list: (labels: string[]) => ReactNode;
  ch: (name: string) => ReactNode;
}
export interface LickConfig {
  id: string;
  title: string;
  lick: Lick;
  shapes: ShapeDef[];
  groups: [number, number][];
  // Beats of the Scale step: the words, and which intervals of the first chord are lit ("all", or a list; an empty list greys the whole scale).
  // `at` lights just those places instead ([string number, fret]), numbered in that order: a line walked through the scale. `frets` shows
  // the scale at other frets than the home shape's (first and last fret), say where the scale is first learned; `add` puts in a note of the
  // shape that falls just outside those frets ([string number, fret]), like the 3 a fret below on string 5.
  // Left out, the lesson has no Scale step and opens on the lick (a follow-up lesson whose scale is already taught).
  scale?: (w: Words) => (Say & { focus: "all" | string[]; at?: [number, number][]; frets?: [number, number]; add?: [number, number][] })[];
  // One sentence per piece of the lick, then one for the whole line.
  pieces: (w: Words) => Say[];
  whole: (w: Words) => Say;
  // One sentence per shape in the Shapes step.
  shapeSay: (w: Words, s: Shape, i: number) => ReactNode;
  explore: (w: Words) => ReactNode;
  // Names for the pieces ("cell 1"), when counting beats and bars does not fit the lick; and the tutorial's words for the chunk chips.
  pieceNames?: string[];
  chunkTip?: string;
  // The Lick step builds the line up: the pieces already taught stay lit at half strength behind the new one.
  buildUp?: boolean;
  // The shape the Scale and Lick steps show (and Explore opens on); Shape 1 by default.
  home?: number;
  // A second version of the line in the same hand positions (the sequence started one scale step lower): its shapes, one per shape in
  // `shapes`, and its own words. A toggle over the board switches between the two, named by `names` ("Sequence A", "Sequence B").
  // `lick` and `groups`, when given, are the second version's own notes and pieces (it may be a note shorter), for both its shapes and its sound.
  alt?: { names: [string, string]; shapes: ShapeDef[]; lick?: Lick; groups?: [number, number][]; pieces: (w: Words) => Say[]; whole: (w: Words) => Say; shapeSay: (w: Words, s: Shape, i: number) => ReactNode };
}

const CH = 36;
const RAD = 10;
const CFS = 13.5;
const BORDER = `1px solid ${INK}`;
const btn = (primary: boolean, disabled: boolean): CSSProperties => ({
  height: CH, borderRadius: RAD, padding: "0 14px", border: BORDER, backgroundColor: primary ? INK : PAGE, color: primary ? PAGE : INK,
  cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.35 : 1, fontFamily: SANS, fontSize: CFS, fontWeight: 500, lineHeight: "18px",
  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box", transition: "opacity 200ms ease",
});
const selectStyle: CSSProperties = { height: CH, width: "100%", boxSizing: "border-box", fontFamily: SANS, fontSize: CFS, fontWeight: 500, color: INK, backgroundColor: PAGE, border: BORDER, borderRadius: RAD, padding: "0 26px 0 12px", lineHeight: "18px", colorScheme: "only light", cursor: "pointer", backgroundImage: "linear-gradient(45deg, transparent 50%, #4d3533 50%), linear-gradient(135deg, #4d3533 50%, transparent 50%)", backgroundPosition: "calc(100% - 15px) 50%, calc(100% - 10px) 50%", backgroundSize: "5px 5px, 5px 5px", backgroundRepeat: "no-repeat" };

const STEP_LABEL = ["Scale", "Lick", "Shapes", "Explore"];
const STEP_TITLE = ["The scale it lives in", "The lick, a piece at a time", "The lick in every shape", "Explore the shapes"];
const SCALE = 0; const LICK = 1; const SHAPES = 2; const EXPLORE = 3;
const TOTAL = STEP_LABEL.length;
// The tempo slider: slow enough to hear each note, up to about the speed the lick is played.
const TEMPO_MIN = 20; const TEMPO_MAX = 140; const TEMPO_STEP = 5;
const TEMPO_KEY = "agt-lick-tempo";
const savedTempo = (): number => { try { const v = Number(window.localStorage.getItem(TEMPO_KEY)); return v >= TEMPO_MIN && v <= TEMPO_MAX ? v : 80; } catch { return 80; } };
const PIECE_NAMES = (groups: [number, number][], notes: LickNote[]): string[] => groups.map(([a]: [number, number]) => {
  const at = notes[a].at;
  if (at < 0) return "pickup";
  return at >= 16 ? `bar ${Math.floor(at / 16) + 1}` : `beat ${Math.floor(at / 4) + 1}`;
});

export function makeLickLesson(cfg: LickConfig): () => ReactNode {
  const LICKS: Lick[] = [cfg.lick, cfg.alt?.lick ?? cfg.lick];
  const GROUPS_OF: [number, number][][] = [cfg.groups, cfg.alt?.groups ?? cfg.groups];
  const SHS: Shape[][] = [shapesFor(cfg.lick, cfg.shapes), ...(cfg.alt ? [shapesFor(LICKS[1], cfg.alt.shapes)] : [])];
  const HOME = cfg.home ?? 0;
  const NOTES = cfg.lick.notes;
  const CHORDS = cfg.lick.chords;
  const PIECES = cfg.pieceNames ?? PIECE_NAMES(cfg.groups, NOTES);
  const TUT_SEEN = `agt-${cfg.id}-tutorial-seen`;
  // The first step shown: the Scale step, or the Lick step when there is none.
  const FIRST = cfg.scale ? SCALE : LICK;
  const STEPS_SHOWN: number[] = [SCALE, LICK, SHAPES, EXPLORE].filter((c: number) => c >= FIRST);
  const TUT_STEPS: TutStep[] = [
    { at: [FIRST, 1], live: true, sel: "#drop-board", title: "The fretboard", text: "Seven frets at a time. Each dot is a note of the scale, labelled by its interval, and the root is red. Tap a dot to hear it." },
    { at: [FIRST, 1], live: true, sel: ".drop-card p", title: "One idea at a time", text: "Read one sentence at a time. Every note and interval in the text is a circle, like the dots on the board." },
    { at: [LICK, 1], live: true, sel: "#drop-board", title: "Play in order", text: "The lit dots are this piece of the lick, numbered in playing order. Grey rings are scale notes the lick skips; dotted rings are where it lands on the next chord." },
    { at: [LICK, 1], live: true, sel: "#drop-walk", title: "One note at a time", text: "The arrows play the next or the last note and ring it on the board. Drag the slider to walk through the notes. Hear it then plays on from the ringed note." },
    { at: [LICK, 1], live: true, sel: "#drop-play", title: "Hear it", text: "Plays the piece in rhythm from the ringed note, each dot popping as it sounds. Loop keeps it going round until you stop it. Tempo sets the speed and Click the metronome's volume (0 is off). Space works too." },
    { at: [LICK, 1], live: true, settings: true, sel: 'button[aria-label="Display settings"]', also: "#drop-settings", title: "Settings", text: "Left-handed, Sound, Note length, Drone, Show tutorial and Share image live here. Tap anywhere else to close it." },
    { at: [LICK, 1], sel: 'nav[aria-label="Lesson steps"]', title: "The steps", text: "Four steps. Tap any one to jump straight to it." },
    { at: [LICK, 1], sel: "#drop-nav", title: "Back and Continue", text: "Walk through the beats with Continue and Back. The left and right arrow keys work too." },
    { at: [SHAPES, 0], live: true, sel: "#drop-chunks", title: "Chunks", text: cfg.chunkTip ?? "Over the whole lick: the pickup, the beats of the first bar, and the bar it lands in. Tap one to play just that, or drag across to take a run; the arrow keys step through them, All first. The rest dims; Hear it, Loop and the note arrows stay inside it." },
    { at: [EXPLORE, 0], live: true, sel: "#drop-ex-shapes", title: "Explore: shapes", text: "Every place the lick fits under one hand. The arrows at the board’s edges walk the neck." },
  ];

  function App(): ReactNode {
    const readSpot = (): { card: number; beat: number } => {
      const m = /^#s(\d+)(?:b(\d+))?$/.exec(window.location.hash);
      if (!m) return { card: FIRST, beat: 0 };
      const c = Number(m[1]) - 1;
      if (!(c >= FIRST && c < TOTAL)) return { card: FIRST, beat: 0 };
      const b = Number(m[2] ?? 1) - 1;
      return { card: c, beat: b >= 0 ? b : 0 };
    };
    const [card, setCard] = useState<number>(() => readSpot().card);
    const [beat, setBeat] = useState<number>(() => readSpot().beat);
    const [dir, setDir] = useState<number>(1);
    const [show, setShow] = useState<string>("intervals");
    const [lefty, setLefty] = useState<boolean>(false);
    const [open, setOpen] = useState<boolean>(false);
    const [helpOpen, setHelpOpen] = useState<boolean>(false);
    const [tut, setTut] = useState<boolean>(false);
    const [sound, setSound] = useState<InstrumentId>("nylon");
    const [soundLen, setSoundLen] = useState<LengthId>(getLength());
    const [droneOn, setDroneOn] = useState<boolean>(false);
    const [bpm, setBpmState] = useState<number>(savedTempo);
    const setBpm = (v: number): void => { setBpmState(v); try { window.localStorage.setItem(TEMPO_KEY, String(v)); } catch { /* private mode: it lasts until the page closes */ } };
    // Read by the playing line on every scheduling pass, so moving Tempo changes the speed while it plays.
    const bpmRef = useRef<number>(bpm);
    bpmRef.current = bpm;
    const [playing, setPlaying] = useState<boolean>(false);
    // The note the walk-through is on, counted in the piece shown (null: not walking).
    const [cur, setCur] = useState<number | null>(null);
    const [loop, setLoop] = useState<boolean>(false);
    // A run of the lick's pieces (first and last index into GROUPS) to play over the whole lick; null is all of it.
    const [chunk, setChunk] = useState<[number, number] | null>(null);
    const [click, setClick] = useState<number>(() => Math.round(getMetronomeVolume() * 100));
    const [exShape, setExShape] = useState<number>(HOME);
    // Which version of the line (0, or 1 for cfg.alt) is on the board, kept across the steps.
    const [ver, setVer] = useState<number>(0);
    const SH: Shape[] = SHS[ver];
    const V = ver === 1 && cfg.alt ? cfg.alt : cfg;
    // This version's notes and pieces.
    const NOTES: LickNote[] = LICKS[ver].notes;
    const GROUPS: [number, number][] = GROUPS_OF[ver];
    const tutFrom = useRef<{ card: number; beat: number }>({ card: 0, beat: 0 });
    const cardRef = useRef<number>(0);
    const beatRef = useRef<number>(0);
    const openRef = useRef<boolean>(false);
    const rootRef = useRef<HTMLDivElement>(null);
    cardRef.current = card;
    beatRef.current = beat;
    openRef.current = open;

    // ---- The words ------------------------------------------------------------------------------------------------------
    const W: Words = {
      ip: (l: string) => <Pip key={l} label={l} />,
      np: (n: string, root = CHORDS[0].rootName) => <Pip key={n} label={n} root={root} />,
      list: (ls: string[]) => ls.map((l: string, i: number) => <span key={i}>{i > 0 ? " " : ""}<Pip label={l} /></span>),
      ch: (t: string) => chordify(t),
    };
    const scaleSay = cfg.scale ? cfg.scale(W) : [];
    // The Lick step plays the whole lick first, then takes it a piece at a time.
    const pieceSay = [V.whole(W), ...V.pieces(W)];
    const COUNTS = [scaleSay.length, GROUPS.length + 1, SH.length, 1];
    const nBeats = COUNTS[card];
    const bi = Math.min(beat, nBeats - 1);
    const onExplore = card === EXPLORE;

    const go = (i: number, b = 0): void => {
      const t = Math.max(FIRST, Math.min(TOTAL - 1, i));
      setCard((c: number) => { setDir(t >= c ? 1 : -1); return t; });
      setBeat(b);
    };
    useEffect(() => {
      try { window.history.replaceState(null, "", `#s${card + 1}${bi > 0 ? `b${bi + 1}` : ""}`); } catch { /* a sandboxed frame may not allow it */ }
    }, [card, bi]);
    useEffect(() => {
      const onHash = (): void => { const sp = readSpot(); setCard(sp.card); setBeat(sp.beat); };
      window.addEventListener("hashchange", onHash);
      return () => window.removeEventListener("hashchange", onHash);
    }, []);
    useEffect(() => { if (beat > nBeats - 1) setBeat(nBeats - 1); }, [nBeats]);
    const startTutorial = (): void => { tutFrom.current = { card: cardRef.current, beat: beatRef.current }; setOpen(false); setTut(true); };
    const endTutorial = (): void => {
      setTut(false);
      setOpen(false);
      try { window.localStorage.setItem(TUT_SEEN, "1"); } catch { /* private mode: the tour just offers itself again */ }
      go(tutFrom.current.card, tutFrom.current.beat);
    };
    useEffect(() => {
      let seen = false;
      try { seen = window.localStorage.getItem(TUT_SEEN) === "1"; } catch { seen = false; }
      if (seen || navigator.webdriver) return;
      const t = window.setTimeout(() => setTut(true), 900);
      return () => window.clearTimeout(t);
    }, []);
    useEffect(() => { if (rootRef.current) { lockPaint(rootRef.current); fitBoard(rootRef.current); } });

    // ---- What is on the board -------------------------------------------------------------------------------------------
    const shapeIdx = card === SHAPES ? bi : card === EXPLORE ? exShape : HOME;
    const shape: Shape = SH[Math.min(shapeIdx, SH.length - 1)];
    const pieceIdx = card === LICK && bi >= 1 ? bi - 1 : -1;
    const group: [number, number] | null = pieceIdx >= 0 ? GROUPS[pieceIdx] : null;
    const chordIdx = group ? NOTES[group[0]].chord : 0;
    const chord: LickChord = CHORDS[chordIdx];
    // The Scale step shows the scale on all six strings (the home shape's root on string 6); behind the lick, only the strings it is played on.
    // The scale behind the line is the shape's own hand position (the first version's frets), never stretched by a note the other version
    // reaches for: that note shows as its own dot, outside the box.
    const pos: Shape = SHS[0][Math.min(shapeIdx, SH.length - 1)];
    const [blo, bhi]: [number, number] = (card === SCALE ? scaleSay[bi]?.frets : undefined) ?? [pos.lo, pos.hi];
    const added: BoxNote[] = (card === SCALE ? scaleSay[bi]?.add ?? [] : []).map(([str, f]: [number, number]): BoxNote => ({ s: 6 - str, f, midi: OPEN_MIDI[6 - str] + f }));
    const box: BoxNote[] = [...scaleBox(CHORDS[0], blo, bhi, card === SCALE ? undefined : shape.strings), ...added];
    const same = (a: Spot, b: Spot): boolean => a.s === b.s && a.f === b.f;
    // One shape at a time: the Scale step shows the scale; every other step shows the lick's own notes in the current shape (each place
    // once), with the rest of that shape's scale as grey rings behind, so nothing on the board reads as a second shape. The set is fixed per shape, so nothing slides between the beats of a step;
    // only what is lit, the labels and the order numbers change.
    const lickDots: Spot[] = shape.spots.filter((x: Spot, i: number) => shape.spots.findIndex((y: Spot) => same(x, y)) === i);
    const dots: Spot[] = card === SCALE ? box : lickDots;
    const intervals = show === "intervals";
    const scaleBeat = card === SCALE ? scaleSay[bi] : null;
    // The piece the sound controls play: a group in the Lick step; over the whole lick, the chunk picked (a run of pieces) or all of it.
    // Outside the piece the lick's dots dim, and inside it they carry their order numbers.
    const [pa, pz]: [number, number] = group ?? (chunk ? [GROUPS[chunk[0]][0], GROUPS[chunk[1]][1]] : [0, NOTES.length]);
    const pLen = pz - pa;
    const lit = (x: Spot, midi: number): boolean => {
      if (scaleBeat?.at) return scaleBeat.at.some(([str, f]: [number, number]) => same({ s: 6 - str, f }, x));
      if (scaleBeat) return scaleBeat.focus === "all" || scaleBeat.focus.includes(ivOf(CHORDS[0], midi));
      for (let i = pa; i < pz; i++) if (same(shape.spots[i], x)) return true;
      return false;
    };
    const order = (x: Spot): string | undefined => {
      if (scaleBeat?.at) { const k = scaleBeat.at.findIndex(([str, f]: [number, number]) => same({ s: 6 - str, f }, x)); return k >= 0 ? String(k + 1) : undefined; }
      if (!group && !chunk) return undefined;
      const ns: number[] = [];
      for (let i = pa; i < pz; i++) if (same(shape.spots[i], x)) ns.push(i - pa + 1);
      // A long chunk can pass a dot many times: show the first two and a +.
      return ns.length ? (ns.length > 2 ? `${ns[0]},${ns[1]}+` : ns.join(",")) : undefined;
    };
    // Built up, a dot played in an earlier piece (and not in this one) stays half lit.
    const taught = (x: Spot): boolean => { if (!cfg.buildUp || !group) return false; for (let i = 0; i < pa; i++) if (same(shape.spots[i], x)) return true; return false; };
    const curSpot: Spot | null = cur !== null && !scaleBeat && cur < pLen ? shape.spots[pa + cur] : null;
    const voices: Voice[] = dots.map((x: Spot): Voice => {
      const midi = OPEN_MIDI[x.s] + x.f;
      const on = lit(x, midi);
      // Over the whole lick the board reads in one key, the first chord's: every note played over it is named from its root, the only red
      // dot. A note played only over a later chord (the landing on D-7) is a hollow ring named over that chord, so it never reads as part
      // of the scale.
      const uses = NOTES.map((n: LickNote, i: number) => (same(shape.spots[i], x) ? n.chord : -1)).filter((ci: number) => ci >= 0);
      const landing = !group && !scaleBeat && uses.length > 0 && !uses.includes(0);
      const c: LickChord = group || scaleBeat ? chord : landing ? CHORDS[uses[0]] : CHORDS[0];
      return { s: x.s, f: x.f, fill: !landing && pc(midi - c.root) === 0 ? RED : INK, label: intervals ? ivOf(c, midi) : noteName(midi), op: on ? 1 : taught(x) ? 0.55 : 0.2, halo: false, ring: curSpot !== null && same(curSpot, x), dashed: landing, num: on ? order(x) : undefined };
    });
    // Behind the lick, the rest of the scale in this shape: grey rings named over the first chord, so the lick reads as notes picked from it.
    // A pitch the lick plays is not repeated, so each pitch still has one place.
    const played = new Set(lickDots.map((x: Spot) => OPEN_MIDI[x.s] + x.f));
    const backdrop: BackDot[] = card === SCALE ? [] : box.filter((b: BoxNote) => !played.has(OPEN_MIDI[b.s] + b.f)).map((b: BoxNote): BackDot => {
      const midi = OPEN_MIDI[b.s] + b.f;
      return { s: b.s, f: b.f, fill: INK2, label: intervals ? ivOf(CHORDS[0], midi) : noteName(midi), outline: true };
    });
    // The window holds the box and every version's notes in this shape, so switching versions never moves the board.
    const wl = card === SCALE ? windowFor(Math.min(blo, ...box.map((b: BoxNote) => b.f)), bhi) : windowFor(Math.min(blo, ...SHS.map((l: Shape[]) => l[shapeIdx].lo)), Math.max(bhi, ...SHS.map((l: Shape[]) => l[shapeIdx].hi)));
    const twoNames = !scaleBeat && !group;
    const name = scaleBeat ? CHORDS[0].scaleName : chord.name;
    const nameSub = onExplore ? "" : scaleBeat ? (scaleBeat.sub ?? "") : card === LICK ? (group ? PIECES[pieceIdx] : "the whole lick") : `Shape ${bi + 1}, frets ${shape.lo} to ${shape.hi}`;
    const fullName = twoNames ? CHORDS.map((c: LickChord) => c.name).join(" to ") : name;

    // ---- Sound ----------------------------------------------------------------------------------------------------------
    const playDot = (s: number, f: number): void => { void pluck(OPEN_MIDI[s] + f, 0.8); };
    const popAt = (x: Spot): void => {
      const el = document.querySelector(`#drop-board g[data-voice][data-s="${x.s}"][data-f="${x.f}"] circle[data-dot]`) as SVGCircleElement | null;
      if (el && el.animate) el.animate([{ transform: "scale(1)" }, { transform: "scale(1.5)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
    };
    const playShown = (): void => {
      if (playing) { stopAll(); setPlaying(false); return; }
      setPlaying(true);
      const done = (): void => setPlaying(false);
      if (scaleBeat?.at) {
        // A beat that lights a line plays just that line, in its order.
        const line: Spot[] = scaleBeat.at.map(([str, f]: [number, number]) => ({ s: 6 - str, f }));
        let k = 0;
        void playPhrase({ notes: line.map((x: Spot) => OPEN_MIDI[x.s] + x.f), style: "arpeggio", inOrder: true, onNote: () => { const x = line[k++]; if (x) popAt(x); } }).then(done);
        return;
      }
      if (scaleBeat) {
        const ms = [...new Set(box.map((b: BoxNote) => OPEN_MIDI[b.s] + b.f))].sort((a: number, b: number) => a - b);
        void playPhrase({ notes: ms, style: "arpeggio", inOrder: true, onNote: (m: number) => { const b = box.find((y: BoxNote) => OPEN_MIDI[y.s] + y.f === m); if (b) popAt(b); } }).then(done);
        return;
      }
      // From the ringed note, unless the walk-through is at the start or the end.
      // From the ringed note, unless looping (a loop is always the whole piece) or the walk-through is at the end.
      const from = !loop && cur !== null && cur < pLen - 1 ? cur : 0;
      const a = pa + from;
      // Times in 16ths from the first note played; the tempo is read live.
      const t0 = NOTES[a].at;
      const span = Math.max(...NOTES.slice(a, pz).map((n: LickNote) => n.at + n.len)) - t0;
      const notes = NOTES.slice(a, pz).map((n: LickNote, j: number) => { const x = shape.spots[a + j]; return { midi: OPEN_MIDI[x.s] + x.f, at: n.at - t0, dur: n.len }; });
      // Under the whole lick, each chord's root sounds low (between E2 and D#3) on the downbeat of its bar, or from the first note played.
      const bass = group ? [] : CHORDS.flatMap((c: LickChord, ci: number) => {
        const first = NOTES.find((n: LickNote) => n.chord === ci) as LickNote;
        const nextC = NOTES.find((n: LickNote) => n.chord === ci + 1);
        const at = Math.max(t0, Math.floor(first.at / 16) * 16);
        const end = Math.min(t0 + span, nextC ? Math.max(0, Math.floor(nextC.at / 16) * 16) : Math.max(...NOTES.map((n: LickNote) => n.at + n.len)));
        return end > at ? [{ midi: 36 + c.root + (c.root < 4 ? 12 : 0), at: at - t0, dur: end - at }] : [];
      });
      // Looping, the piece comes round again on the next beat after its last note ends (the whole lick: every two bars, pickup included).
      const loopLen = loop ? Math.ceil(span / 4) * 4 : undefined;
      // The metronome ticks every beat of the bar grid (16ths 0, 4, 8, ...) through one pass, the first beat of each bar accented.
      const clicks: { at: number; accent: boolean }[] = [];
      for (let b = Math.ceil(t0 / 4) * 4; b < t0 + (loop ? Math.ceil(span / 4) * 4 : span); b += 4) clicks.push({ at: b - t0, accent: ((b % 16) + 16) % 16 === 0 });
      void playLine({ notes, bass, clicks, loopLen, secPerUnit: () => 60 / bpmRef.current / 4, onNote: (i: number) => { setCur(from + i); popAt(shape.spots[a + i]); } }).then(done);
    };
    useEffect(() => { stopAll(); setPlaying(false); }, [card, beat, show, exShape, ver]);
    useEffect(() => { setCur(null); }, [card, beat, exShape, chunk, ver]);
    // The drone is the first chord's root low down (A for A7(alt)); it outlives phrases and stops when the page goes.
    const droneMidi = 36 + CHORDS[0].root;
    const toggleDrone = (): void => { if (droneOn) { stopDrone(); setDroneOn(false); } else { startDrone(droneMidi); setDroneOn(true); } };
    useEffect(() => () => stopDrone(), []);
    // Settings close on a tap anywhere else (not while the tutorial is showing them).
    useEffect(() => {
      if (!open || tut) return undefined;
      const onDown = (e: globalThis.PointerEvent): void => {
        const t = e.target as Element | null;
        if (!t || t.closest("#drop-settings") || t.closest('button[aria-label="Display settings"]')) return;
        setOpen(false);
      };
      document.addEventListener("pointerdown", onDown);
      return () => document.removeEventListener("pointerdown", onDown);
    }, [open, tut]);
    useEffect(() => { setChunk(null); }, [card]);
    // Tap a piece to pick just it (tap it again for all of the lick); drag across pieces to take a run of them. All clears it.
    const chunksRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ anchor: number; moved: boolean; was: [number, number] | null } | null>(null);
    const quiet = (): void => { if (playing) { stopAll(); setPlaying(false); } };
    const tapChunk = (i: number | null): void => {
      quiet();
      setChunk(i === null || (chunk && chunk[0] === i && chunk[1] === i) ? null : [i, i]);
    };
    const chunkDown = (e: PointerEvent<HTMLButtonElement>, i: number): void => {
      if (e.button !== 0) return;
      e.preventDefault();
      quiet();
      dragRef.current = { anchor: i, moved: false, was: chunk };
      setChunk([i, i]);
      try { chunksRef.current?.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: a tap */ }
    };
    const chunkMove = (e: PointerEvent<HTMLDivElement>): void => {
      const d = dragRef.current;
      if (!d) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-chunk]") as HTMLElement | null;
      if (!el) return;
      const j = Number(el.dataset.chunk);
      if (j !== d.anchor) d.moved = true;
      setChunk([Math.min(d.anchor, j), Math.max(d.anchor, j)]);
    };
    const chunkUp = (): void => {
      const d = dragRef.current;
      dragRef.current = null;
      if (d && !d.moved && d.was && d.was[0] === d.anchor && d.was[1] === d.anchor) setChunk(null);
    };
    const pieceName = (from: number, to: number): string => {
      if (from === to) return PIECES[from];
      const a = PIECES[from], b = PIECES[to];
      const word = (x: string): string | null => /^(beat|cell) \d+$/.exec(x)?.[1] ?? null;
      return word(a) && word(a) === word(b) ? `${word(a)}s ${a.slice(5)} to ${b.slice(5)}` : `${a} to ${b}`;
    };
    // A numbered piece ("beat 2", "cell 3") is its number on the chip; anything else is its name.
    const CHUNK_LABEL = PIECES.map((p: string) => (/^(beat|cell) \d+$/.test(p) ? p.slice(5) : p.charAt(0).toUpperCase() + p.slice(1)));
    const chip = (on: boolean): CSSProperties => ({ height: 32, minWidth: 32, padding: "0 9px", border: BORDER, borderRadius: 16, boxShadow: "none", cursor: "pointer", fontFamily: SANS, fontSize: 12, fontWeight: 600, lineHeight: "30px", color: on ? PAGE : INK, backgroundColor: on ? INK : PAGE, transition: "background-color 200ms ease, color 200ms ease", whiteSpace: "nowrap" });
    // The walk-through: play one note of the piece and ring it.
    const goNote = (i: number): void => {
      const k = Math.max(0, Math.min(pLen - 1, i));
      if (playing) { stopAll(); setPlaying(false); }
      setCur(k);
      const x = shape.spots[pa + k];
      void pluck(OPEN_MIDI[x.s] + x.f, 0.8);
      popAt(x);
    };
    const stepNote = (d: number): void => goNote(cur === null ? (d > 0 ? 0 : pLen - 1) : cur + d);
    // Where the chunk chips show, the arrow keys step through them: All, then each piece in turn (from a run, the piece past its end).
    const chunked = !group && !scaleBeat;
    const canChunk = (d: number): boolean => (d > 0 ? (chunk ? chunk[1] < GROUPS.length - 1 : GROUPS.length > 0) : chunk !== null);
    const stepChunk = (d: number): void => {
      if (!canChunk(d)) return;
      quiet();
      if (d > 0) setChunk(chunk ? [chunk[1] + 1, chunk[1] + 1] : [0, 0]);
      else setChunk(chunk && chunk[0] > 0 ? [chunk[0] - 1, chunk[0] - 1] : null);
    };

    const stepShape = (d: number): void => { const t = exShape + d; if (t >= 0 && t < SH.length) setExShape(t); };
    const canShape = (d: number): boolean => { const t = exShape + d; return t >= 0 && t < SH.length; };
    const next = (): void => { if (bi < nBeats - 1) { setDir(1); setBeat(bi + 1); } else go(card === TOTAL - 1 ? FIRST : card + 1); };
    const prevBeat = (): void => { if (bi > 0) { setDir(-1); setBeat(bi - 1); return; } if (card > FIRST) go(card - 1, COUNTS[card - 1] - 1); };
    const navRef = useRef<{ next: () => void; prev: () => void; chunked: boolean; chunk: (d: number) => void; play: () => void }>({ next: () => {}, prev: () => {}, chunked: false, chunk: () => {}, play: () => {} });
    navRef.current = { next, prev: prevBeat, chunked, chunk: stepChunk, play: playShown };
    useEffect(() => {
      let swallowSpace = false;
      const onKey = (e: globalThis.KeyboardEvent): void => {
        const t = e.target as HTMLElement | null;
        // Space plays from anywhere but a text field, a select or a checkbox (a tab or slider just tapped keeps focus); the arrow keys are
        // left to tabs, sliders and selects.
        const isRange = t?.tagName === "INPUT" && (t as HTMLInputElement).type === "range";
        if (t && (t.tagName === "SELECT" || (t.tagName === "INPUT" && !isRange) || t.getAttribute("role") === "checkbox")) return;
        if (e.key !== " " && t && (isRange || t.getAttribute("role") === "radio")) return;
        if (e.key === " ") {
          if ((t && (t.tagName === "TEXTAREA" || t.isContentEditable)) || document.querySelector('[role="dialog"][aria-label="Tutorial"]')) return;
          e.preventDefault();
          swallowSpace = true;
          if (!e.repeat) navRef.current.play();
          return;
        }
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        // Over the whole lick (where the chunk chips show) the arrow keys step the chunks; elsewhere they walk the beats.
        if (navRef.current.chunked) navRef.current.chunk(d);
        else if (d > 0) navRef.current.next();
        else navRef.current.prev();
      };
      window.addEventListener("keydown", onKey);
      const onKeyUp = (e: globalThis.KeyboardEvent): void => { if (e.key === " " && swallowSpace) { swallowSpace = false; e.preventDefault(); } };
      window.addEventListener("keyup", onKeyUp);
      return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); };
    }, []);

    const SCRIPT: { head: string; beats: Say[] }[] = [
      { head: `The ${CHORDS[0].scaleName.replace(/^\S+\s/, "").toLowerCase()} scale.`, beats: scaleSay },
      { head: "The lick.", beats: pieceSay },
      { head: "Every shape.", beats: SH.map((s: Shape, i: number) => ({ text: V.shapeSay(W, s, i) })) },
      { head: "Explore.", beats: [{ text: cfg.explore(W) }] },
    ];
    const sc = SCRIPT[card];
    const cb: Say = sc.beats[Math.min(bi, sc.beats.length - 1)];

    const sharePng = (): void => {
      const svg = document.getElementById("drop-board") as SVGSVGElement | null;
      if (!svg) return;
      void shareBoard({ svg, title: fullName, subtitle: nameSub || `Shape ${shapeIdx + 1}, frets ${shape.lo} to ${shape.hi}`, fileName: `${asciiName(fullName)}.png` });
    };

    const css = ":root,html,body{color-scheme:only light!important;background:#fdfcfb!important;color:#4d3533!important;margin:0}"
      + " html body #drop-root#drop-root,html body #drop-root#drop-root div,html body #drop-root#drop-root p,html body #drop-root#drop-root h1,html body #drop-root#drop-root h2{color-scheme:only light!important}"
      + " html body #drop-root#drop-root h1,html body #drop-root#drop-root h2,html body #drop-root#drop-root p,html body #drop-root#drop-root li{color:#4d3533!important}"
      + " #drop-root button,#drop-root select{-webkit-appearance:none;appearance:none;margin:0;font-family:inherit}"
      + " #drop-root button:focus-visible,#drop-root select:focus-visible{outline:2px solid #0f766e;outline-offset:2px}"
      + " #drop-root .drop-btn:hover:not(:disabled){filter:brightness(.96)} #drop-root .drop-btn-primary:hover:not(:disabled){filter:brightness(1.15)}"
      // The sound controls: Hear it and Loop, then Tempo and Click under them; on a wide screen all four in one row. Sliders with a big thumb.
      + " #drop-root .lick-play{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center} #drop-root .lick-knobs{grid-column:1/-1}"
      + " @media (min-width:600px){#drop-root .lick-play{grid-template-columns:minmax(0,1fr) auto minmax(0,2.3fr)} #drop-root .lick-knobs{grid-column:auto}}"
      + " #drop-root .lick-walkrow{display:flex;flex-direction:column;gap:8px} #drop-root .lick-walkrow>#drop-walk{min-width:0}"
      + " @media (min-width:600px){#drop-root .lick-walkrow{flex-direction:row;align-items:center;gap:14px} #drop-root .lick-walkrow>#drop-chunks{flex:0 0 auto} #drop-root .lick-walkrow>#drop-walk{flex:1 1 auto}}"
      + " #drop-root .lick-tabrow{display:flex;flex-direction:column;gap:8px;flex-shrink:0} #drop-root .lick-tabrow>*{flex-shrink:0}"
      + " @media (min-width:600px){#drop-root .lick-tabrow{flex-direction:row;align-items:center;gap:14px} #drop-root .lick-tabrow>#drop-version{flex:0 0 250px} #drop-root .lick-tabrow>#drop-shapes,#drop-root .lick-tabrow>#drop-ex-shapes{flex:1 1 auto;min-width:0}}"
      + " #drop-root .lick-chunk-label{display:none} @media (min-width:420px){#drop-root .lick-chunk-label{display:inline}}"
      + " #drop-root input.lick-range{-webkit-appearance:none;appearance:none;height:32px;margin:0;background:transparent;cursor:pointer;touch-action:none}"
      + " #drop-root input.lick-range::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:#dcd5d4}"
      + " #drop-root input.lick-range::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;margin-top:-9px;border-radius:50%;background:#4d3533;border:3px solid #fdfcfb;box-shadow:0 0 0 1px #4d3533}"
      + " #drop-root input.lick-range::-moz-range-track{height:4px;border-radius:2px;background:#dcd5d4}"
      + " #drop-root input.lick-range::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#4d3533;border:3px solid #fdfcfb;box-shadow:0 0 0 1px #4d3533}"
      + " #drop-root input.lick-range:focus-visible{outline:2px solid #0f766e;outline-offset:2px}"
      + " @font-face{font-family:'MuseJazz Text';src:url('" + SITE_ROOT + "fonts/MuseJazzText.otf') format('opentype');font-display:swap}"
      + " @font-face{font-family:'MuseJazz Text';src:url('" + SITE_ROOT + "fonts/MuseJazz.otf') format('opentype');unicode-range:U+266D,U+266F;font-display:swap}"
      + " @keyframes drop-lbl{from{opacity:0}to{opacity:1}}"
      + " @keyframes drop-r{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}} @keyframes drop-l{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}"
      + " @media (hover:hover){#drop-root .drop-arrow:hover:not(:disabled) svg{opacity:.6} #drop-root .drop-icon:hover svg{opacity:.6}} #drop-root .drop-icon svg{transition:opacity 150ms ease}"
      + " html,body{max-width:100%} #drop-root{overflow-x:clip;max-width:100vw} #drop-root svg{max-width:100%}" + STICKY_CSS;

    const head = (t: string): ReactNode => <h2 style={{ fontFamily: SERIF, fontSize: 21, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.4px", color: INK, backgroundColor: PAGE, margin: 0 }}>{chordify(t)}</h2>;
    const line = (t: ReactNode): ReactNode => <p style={{ fontFamily: SANS, fontSize: 14, fontWeight: 350, lineHeight: "20px", letterSpacing: "-0.14px", color: INK, backgroundColor: PAGE, margin: 0 }}>{t}</p>;
    const beatDots: ReactNode = nBeats > 1 ? (
      <div role="img" aria-label={`Part ${bi + 1} of ${nBeats}`} style={{ display: "flex", gap: 5, height: 8, alignItems: "center", backgroundColor: PAGE }}>
        {Array.from({ length: nBeats }, (_: unknown, i: number) => <span key={i} style={{ width: i === bi ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i <= bi ? TEAL : LINE, transition: "width 220ms ease, background-color 220ms ease" }} />)}
      </div>
    ) : <div style={{ height: 8 }} />;
    const iconBtn = (id: string, label: string, onClick: () => void, children: ReactNode, extra2?: CSSProperties): ReactNode => (
      <button type="button" className="drop-icon" id={id} aria-label={label} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 32, minWidth: 32, padding: 0, margin: 0, flex: "0 0 auto", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", color: INK, backgroundColor: PAGE, ...extra2 }}>{children}</button>
    );
    const settingsToggle = (
      <button type="button" className="drop-icon" aria-label="Display settings" aria-controls="drop-settings" aria-expanded={open} onClick={() => setOpen(!open)} style={{ display: "inline-flex", alignItems: "center", justifyContent: "flex-end", gap: 3, height: 32, minWidth: 32, padding: 0, margin: 0, flex: "0 0 auto", border: 0, borderRadius: 0, boxShadow: "none", outlineOffset: 2, cursor: "pointer", color: INK, backgroundColor: PAGE }}>
        <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" style={{ display: "block" }}>
          {[[4, 6], [9, 12], [14, 8]].map((yx: number[]) => (
            <g key={yx[0]}>
              <line x1={2} x2={16} y1={yx[0]} y2={yx[0]} strokeWidth={1.4} strokeLinecap="round" style={{ stroke: INK }} />
              <circle cx={yx[1]} cy={yx[0]} r={2.1} strokeWidth={1.4} style={{ fill: PAGE, stroke: INK }} />
            </g>
          ))}
        </svg>
        <svg width={10} height={10} viewBox="0 0 10 10" aria-hidden="true" style={{ display: "block", transform: open ? "rotate(180deg)" : "none", transition: `transform 200ms ${EASE}` }}>
          <path d="M2 3.5 L5 6.5 L8 3.5" fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
        </svg>
      </button>
    );
    const textLink: CSSProperties = { padding: 0, border: 0, boxShadow: "none", cursor: "pointer", font: "inherit", color: INK2, backgroundColor: PAGE, textDecoration: "underline", textUnderlineOffset: 2 };
    const pill = (
      <div role="radiogroup" id="drop-show" aria-label="Label the dots" style={{ display: "inline-flex", flexDirection: "column", flex: "0 0 auto", border: `1px solid ${LINE_UI}`, borderRadius: 9, overflow: "hidden", boxSizing: "border-box", backgroundColor: PAGE }}>
        {[["notes", "Names"], ["intervals", "Intervals"]].map(([v, lb]: string[]) => (
          <button key={v} type="button" role="radio" aria-checked={show === v} onClick={() => setShow(v)} style={{ height: 14, padding: "0 10px", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", fontFamily: SANS, fontSize: 9.5, fontWeight: 600, lineHeight: "14px", color: show === v ? PAGE : INK, backgroundColor: show === v ? INK : PAGE, transition: "background-color 200ms ease, color 200ms ease" }}>{lb}</button>
        ))}
      </div>
    );
    // The two versions of the line, as quiet tabs like the shape tabs.
    const versionTabs: ReactNode = cfg.alt ? (
            <div id="drop-version" role="radiogroup" aria-label="Which sequence" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: 36, minWidth: 0, borderBottom: `1px solid ${LINE}`, boxSizing: "border-box", backgroundColor: PAGE }}>
              {cfg.alt.names.map((nm: string, v: number) => {
                const x = SHS[v][shapeIdx].spots[0];
                const on = v === ver;
                return <button key={v} type="button" role="radio" aria-checked={on} data-version={v} aria-label={`${nm}, starting on the ${ivOf(CHORDS[0], OPEN_MIDI[x.s] + x.f)}`} onClick={() => setVer(v)} style={{ minWidth: 0, padding: 0, border: 0, borderRadius: 0, cursor: "pointer", fontFamily: SANS, fontSize: 11.5, fontWeight: on ? 700 : 400, lineHeight: "20px", whiteSpace: "nowrap", color: on ? INK : INK2, backgroundColor: PAGE, boxShadow: on ? `inset 0 -2px 0 ${INK}` : "none", transition: "color 200ms ease, box-shadow 200ms ease" }}>{nm}</button>;
              })}
            </div>
    ) : null;
    const HELPFUL: Helpful[] = __HELPFUL__;

    return (
      <div ref={rootRef} id="drop-root" style={{ backgroundColor: PAGE, color: INK, colorScheme: "only light", minHeight: "100vh", width: "100%", padding: "12px 16px 16px", fontFamily: SANS, boxSizing: "border-box" }}>
        <style>{css}</style>
        <div style={{ maxWidth: 640, margin: "0 auto", backgroundColor: PAGE, color: INK, display: "flex", flexDirection: "column", gap: 8 }}>
          <StickyHeader>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, backgroundColor: PAGE }}>
              <h1 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.5px", color: INK, backgroundColor: PAGE, margin: 0 }}>{cfg.title}</h1>
              <a href={SITE_ROOT} style={{ flex: "0 0 auto", fontFamily: SANS, fontSize: 12.5, lineHeight: "16px", color: INK2, backgroundColor: PAGE, textDecoration: "none" }}>{"← All lessons"}</a>
            </div>
            <nav aria-label="Lesson steps" style={{ display: "grid", gridTemplateColumns: STEPS_SHOWN.map((i: number) => `minmax(28px,${STEP_LABEL[i].length + 2}fr)`).join(" "), gap: 3, backgroundColor: PAGE }}>
              {STEPS_SHOWN.map((i: number, n: number) => (
                <button key={i} type="button" className="drop-step" aria-label={`Step ${n + 1} of ${STEPS_SHOWN.length}: ${STEP_TITLE[i]}`} aria-current={i === card ? "step" : undefined} onClick={() => go(i)} style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 5, height: 32, minWidth: 0, padding: "2px 0", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", color: INK, backgroundColor: PAGE }}>
                  <span style={{ display: "block", height: 4, borderRadius: 2, backgroundColor: i <= card ? TEAL : LINE, transition: "background-color 300ms ease" }} />
                  <span style={{ display: "block", fontFamily: SANS, fontSize: 11, lineHeight: "14px", fontWeight: i === card ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textAlign: "center", color: i === card ? INK : INK2, backgroundColor: PAGE }}>{STEP_LABEL[i]}</span>
                </button>
              ))}
            </nav>
          </StickyHeader>
          {/* Every beat of the current step is laid out invisibly in the same cell, so the card is as tall as the step's longest beat and the board never moves between its beats. */}
          <div className="drop-card" style={{ position: "relative", overflow: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", backgroundColor: PAGE }}>
            <div key={`card${card}-${bi}`} style={{ gridArea: "1 / 1", alignSelf: "start", display: "flex", flexDirection: "column", gap: 4, animation: `${dir > 0 ? "drop-r" : "drop-l"} 340ms ${EASE} both`, backgroundColor: PAGE }}>
              {beatDots}{head(sc.head)}{line(cb.text)}
            </div>
            {onExplore ? null : sc.beats.map((b: Say, i: number) => <div key={`h${card}-${i}`} aria-hidden="true" style={{ gridArea: "1 / 1", alignSelf: "start", visibility: "hidden", display: "flex", flexDirection: "column", gap: 4 }}>{beatDots}{head(sc.head)}{line(b.text)}</div>)}
          </div>

          {/* The set toggle and the shape tabs: two rows on a phone, one row on a wide screen. */}
          {(cfg.alt && card !== SCALE) || card === SHAPES || onExplore ? (
            <div className="lick-tabrow" style={{ backgroundColor: PAGE }}>
              {cfg.alt && card !== SCALE && !onExplore ? versionTabs : null}
            {card === SHAPES || onExplore ? (
              <div id={onExplore ? "drop-ex-shapes" : "drop-shapes"} style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
                <div style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
                  <Tabs label="Shape" options={SH.map((_: Shape, i: number) => ({ value: String(i), label: `Shape ${i + 1}` }))} value={String(shapeIdx)} onChange={(x: string) => { if (onExplore) setExShape(Number(x)); else { setDir(Number(x) >= bi ? 1 : -1); setBeat(Number(x)); } }} size={11.5} height={36} />
                </div>
              </div>
            ) : null}
            </div>
          ) : null}
          {onExplore ? (
            <div style={{ height: 36, display: "flex", alignItems: "center", gap: 10, backgroundColor: PAGE }}>
              {cfg.alt ? <div style={{ flex: 1, minWidth: 0 }}>{versionTabs}</div> : <div style={{ flex: 1 }} />}
              {pill}
              {settingsToggle}
            </div>
          ) : null}
          {/* Settings float over the page from here (a zero-height anchor), so opening them never pushes the board or the sound controls down. */}
          <div style={{ position: "relative", height: 0, marginTop: -8, zIndex: 30 }}>
            <div id="drop-settings" aria-hidden={!open} style={{ position: "absolute", left: 0, right: 0, top: onExplore ? 0 : 44, zIndex: 30, display: "grid", gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0, visibility: open ? "visible" : "hidden", transition: `grid-template-rows 280ms ${EASE}, opacity 220ms ease, visibility 0s linear ${open ? 0 : 280}ms`, backgroundColor: "transparent" }}>
              <div style={{ minHeight: 0, overflow: "hidden", backgroundColor: PAGE }}>
                <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 8, backgroundColor: PAGE, color: INK, border: `1px solid ${LINE}`, borderRadius: 12, boxShadow: "0 8px 24px rgba(77,53,51,0.14)" }}>
                  <div style={{ display: "flex", alignItems: "center", backgroundColor: PAGE }}>
                    <button type="button" role="checkbox" aria-checked={lefty} onClick={() => setLefty(!lefty)} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: CH, backgroundColor: PAGE, border: 0, padding: 0, cursor: "pointer", fontFamily: SANS, fontSize: CFS, lineHeight: "18px", color: INK, whiteSpace: "nowrap" }}>
                      <span style={{ width: 18, height: 18, borderRadius: 5, border: BORDER, backgroundColor: lefty ? INK : PAGE, color: PAGE, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, lineHeight: "12px", boxSizing: "border-box" }}>{lefty ? "✓" : ""}</span>
                      <span style={{ color: INK, backgroundColor: PAGE }}>Left-handed</span>
                    </button>
                  </div>
                  <select id="drop-sound" aria-label="Sound" value={sound} onChange={(e: ChangeEvent<HTMLSelectElement>) => { const id = e.target.value as InstrumentId; setSound(id); setInstrument(id); }} style={selectStyle}>
                    {INSTRUMENTS.map((i: { id: InstrumentId; label: string }) => <option key={i.id} value={i.id} style={{ color: INK, backgroundColor: PAGE }}>{i.label}</option>)}
                  </select>
                  <select id="drop-length" aria-label="Sound length" value={soundLen} onChange={(e: ChangeEvent<HTMLSelectElement>) => { const id = e.target.value as LengthId; setSoundLen(id); setLength(id); }} style={selectStyle}>
                    {LENGTHS.map((l: { id: LengthId; label: string }) => <option key={l.id} value={l.id} style={{ color: INK, backgroundColor: PAGE }}>{`Note length: ${l.label}`}</option>)}
                  </select>
                  <button type="button" className="drop-btn" id="drop-drone" aria-pressed={droneOn} style={btn(droneOn, false)} onClick={toggleDrone}>{droneOn ? `\u25a0 Drone on ${CHORDS[0].rootName}` : `\u25b6 Drone on ${CHORDS[0].rootName}`}</button>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, backgroundColor: PAGE }}>
                    <button type="button" className="drop-btn" id="drop-settings-tutorial" style={btn(false, false)} onClick={startTutorial}>Show tutorial</button>
                    <button type="button" className="drop-btn" id="drop-share" aria-label="Share this diagram as an image" style={btn(false, false)} onClick={sharePng}>Share image</button>
                  </div>
                  {HELPFUL.length > 0 ? (
                    <div style={{ backgroundColor: PAGE, fontFamily: SANS, fontSize: 12.5, lineHeight: "18px", color: INK2 }}>
                      <button type="button" aria-expanded={helpOpen} onClick={() => setHelpOpen(!helpOpen)} style={textLink}>{helpOpen ? "Helps to know ▴" : "Helps to know ▾"}</button>
                      {helpOpen ? <ul style={{ margin: "4px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3, backgroundColor: PAGE }}>
                        {HELPFUL.map((h: Helpful) => <li key={h.topic} style={{ backgroundColor: PAGE }}>{h.href ? <a href={SITE_ROOT + h.href} style={{ color: INK, backgroundColor: PAGE }}>{chordify(h.topic)}</a> : <span style={{ color: INK, backgroundColor: PAGE }}>{chordify(h.topic)}</span>}: {chordify(h.why)}</li>)}
                      </ul> : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div id="drop-name" aria-live="polite" style={{ position: "relative", display: "flex", justifyContent: "center", minHeight: onExplore ? 48 : 61, padding: "14px 36px 0", boxSizing: "border-box", backgroundColor: PAGE, textAlign: "center" }}>
            <div style={{ minWidth: 0, backgroundColor: PAGE }}>
              <div id="drop-name-title" style={{ fontFamily: REALBOOK, fontSize: twoNames ? 26 : 32, fontWeight: 400, lineHeight: "34px", letterSpacing: 0, color: INK, backgroundColor: PAGE, minHeight: 34, whiteSpace: "nowrap" }}>
                {twoNames ? CHORDS.map((c: LickChord, i: number) => <span key={c.name}>{i > 0 ? <span style={{ fontFamily: SANS, fontSize: 18, color: INK2, margin: "0 10px", verticalAlign: "0.15em" }}>{"→"}</span> : null}{titleNodes(c.name, 1)}</span>) : titleNodes(name, 1)}
              </div>
              {onExplore ? null : <div id="drop-name-sub" style={{ marginTop: 2, fontFamily: SANS, fontSize: 13, fontWeight: 400, lineHeight: "16px", minHeight: 16, color: INK2, backgroundColor: PAGE }}>{nameSub}</div>}
            </div>
            {onExplore ? null : <div style={{ position: "absolute", left: 0, top: 9, backgroundColor: PAGE }}>{settingsToggle}</div>}
            {iconBtn("drop-share-quick", "Share this diagram as an image", sharePng, (
              <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" style={{ display: "block" }}>
                <path d="M9 11.5 V2.5 M5.8 5.5 L9 2.3 L12.2 5.5 M3.5 9 V14.5 H14.5 V9" fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
              </svg>
            ), { position: "absolute", right: 0, top: 9, width: 32 })}
          </div>

          <div style={{ position: "relative", backgroundColor: PAGE }}>
            <Board voices={voices} wl={wl} lefty={lefty} onPlay={playDot} backdrop={backdrop} />
            {(onExplore ? [-1, 1] : []).map((d: number) => {
              const ok = canShape(d);
              const onLeft = lefty ? d > 0 : d < 0;
              return (
                <button key={d} type="button" className="drop-arrow" aria-label={d < 0 ? "Previous shape, down the neck" : "Next shape, up the neck"} disabled={!ok} onClick={() => stepShape(d)} style={{ position: "absolute", top: "calc(45.5% - 28px)", height: 48, width: 30, borderRadius: 15, [onLeft ? "left" : "right"]: -10, display: "flex", alignItems: "center", justifyContent: "center", padding: 0, border: `1px solid ${LINE_UI}`, boxShadow: "0 1px 4px rgba(77,53,51,0.14)", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.3, transition: "opacity 200ms ease", color: INK, backgroundColor: PAGE }}>
                  <svg width={12} height={22} viewBox="0 0 12 22" aria-hidden="true" style={{ display: "block" }}>
                    <path d={onLeft ? "M9 3 L3 11 L9 19" : "M3 3 L9 11 L3 19"} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
                  </svg>
                </button>
              );
            })}
          </div>
          {scaleBeat
            ? <button type="button" className="drop-btn" id="drop-hear" aria-pressed={playing} onClick={playShown} style={{ ...btn(false, false), width: "100%", height: 36 }}>{playing ? "■ Stop" : scaleBeat.at ? "▶ Hear these notes" : "▶ Hear the scale"}</button>
            : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, backgroundColor: PAGE }}>
                <div className="lick-walkrow" style={{ backgroundColor: PAGE }}>
                {group ? null : (
                  <div id="drop-chunks" ref={chunksRef} role="group" aria-label="Play a chunk of the lick: tap a piece, or drag across pieces" onPointerMove={chunkMove} onPointerUp={chunkUp} onPointerCancel={chunkUp} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", backgroundColor: PAGE }}>
                    <span className="lick-chunk-label" style={{ fontFamily: SANS, fontSize: 13, color: INK2, marginRight: 2 }}>Chunk</span>
                    <button type="button" aria-pressed={chunk === null} onClick={() => tapChunk(null)} style={chip(chunk === null)}>All</button>
                    {CHUNK_LABEL.map((l: string, i: number) => {
                      const on = chunk !== null && i >= chunk[0] && i <= chunk[1];
                      // Pointer taps and drags are handled on press; a click with no pointer (Enter or Space) picks the piece alone.
                      return <button key={l} type="button" data-chunk={i} aria-pressed={on} aria-label={PIECES[i]} onPointerDown={(e: PointerEvent<HTMLButtonElement>) => chunkDown(e, i)} onClick={(e: MouseEvent<HTMLButtonElement>) => { if (e.detail === 0) tapChunk(i); }} style={chip(on)}>{l}</button>;
                    })}
                  </div>
                )}
                <div id="drop-walk" style={{ display: "grid", gridTemplateColumns: "36px minmax(0,1fr) 36px 52px", gap: 8, alignItems: "center", backgroundColor: PAGE }}>
                  <button type="button" className="drop-btn" aria-label="Previous note" disabled={cur === 0} onClick={() => stepNote(-1)} style={{ ...btn(false, cur === 0), height: 36, padding: 0 }}>{"‹"}</button>
                  <input type="range" className="lick-range" aria-label="Note" min={0} max={pLen - 1} step={1} value={cur ?? 0} onChange={(e: ChangeEvent<HTMLInputElement>) => goNote(Number(e.target.value))} style={{ width: "100%", margin: 0, accentColor: INK, opacity: cur === null ? 0.45 : 1 }} />
                  <button type="button" className="drop-btn" aria-label="Next note" disabled={cur === pLen - 1} onClick={() => stepNote(1)} style={{ ...btn(false, cur === pLen - 1), height: 36, padding: 0 }}>{"›"}</button>
                  <span aria-live="polite" style={{ fontFamily: SANS, fontSize: 13, color: INK2, textAlign: "right", whiteSpace: "nowrap", backgroundColor: PAGE }}>{cur === null ? `${pLen} notes` : `${cur + 1} of ${pLen}`}</span>
                </div>
                </div>
                <div id="drop-play" className="lick-play" style={{ backgroundColor: PAGE }}>
                  <button type="button" className="drop-btn" id="drop-hear" aria-pressed={playing} onClick={playShown} style={{ ...btn(false, false), width: "100%", height: 36 }}>{playing ? "■ Stop" : loop ? `▶ Loop ${group ? PIECES[pieceIdx] : chunk ? pieceName(chunk[0], chunk[1]) : "the whole lick"}` : cur !== null && cur > 0 && cur < pLen - 1 ? `▶ From note ${cur + 1}` : "▶ Hear it"}</button>
                  <button type="button" className="drop-btn" id="drop-loop" aria-pressed={loop} onClick={() => { if (playing) { stopAll(); setPlaying(false); } setLoop(!loop); }} style={{ ...btn(loop, false), height: 36, padding: "0 12px" }}>{"⟳ Loop"}</button>
                  <div id="drop-knobs" className="lick-knobs" style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,2fr)", gap: 14, alignItems: "center", backgroundColor: PAGE }}>
                  <label style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr) auto", gap: 8, alignItems: "center", fontFamily: SANS, fontSize: 13, color: INK2, backgroundColor: PAGE }}>
                    <span>Tempo</span>
                    <input type="range" className="lick-range" id="drop-tempo" aria-label="Tempo" aria-valuetext={`${bpm} beats a minute`} min={TEMPO_MIN} max={TEMPO_MAX} step={TEMPO_STEP} value={bpm} onChange={(e: ChangeEvent<HTMLInputElement>) => setBpm(Number(e.target.value))} style={{ width: "100%", margin: 0, accentColor: INK }} />
                    <span style={{ color: INK, textAlign: "right", whiteSpace: "nowrap", minWidth: 50 }}>{bpm} bpm</span>
                  </label>
                  <label style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr) auto", gap: 8, alignItems: "center", fontFamily: SANS, fontSize: 13, color: INK2, backgroundColor: PAGE }}>
                    <span>Click</span>
                    <input type="range" className="lick-range" id="drop-click" aria-label="Metronome volume" min={0} max={100} step={5} value={click} onChange={(e: ChangeEvent<HTMLInputElement>) => { const v = Number(e.target.value); setClick(v); setMetronomeVolume(v / 100); }} style={{ width: "100%", margin: 0, accentColor: INK }} />
                    <span style={{ color: INK, textAlign: "right", whiteSpace: "nowrap" }}>{click === 0 ? "off" : `${click}%`}</span>
                  </label>
                  </div>
                </div>
              </div>
            )}
          <div id="drop-nav" className="agt-bottombar" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, backgroundColor: PAGE }}>
            <button type="button" className="drop-btn" style={{ ...btn(false, card === 0 && bi === 0), height: 44, fontSize: 15 }} disabled={card === 0 && bi === 0} onClick={prevBeat}>{"← Back"}</button>
            <button type="button" className="drop-btn drop-btn-primary" style={{ ...btn(true, false), height: 44, fontSize: 15 }} onClick={next}>{card === TOTAL - 1 ? "Start over" : "Continue →"}</button>
          </div>
        </div>
        {tut ? <Tutorial steps={TUT_STEPS} onStep={(st: TutStep): boolean => { const at = st.at ?? [0, 0]; const wantOpen = st.settings === true; const moved = at[0] !== cardRef.current || at[1] !== beatRef.current || wantOpen !== openRef.current; go(at[0], at[1]); setOpen(wantOpen); return moved; }} onClose={endTutorial} /> : null}
      </div>
    );
  }
  return App;
}
