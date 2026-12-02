import { useState, useEffect, useRef } from "grok/canvas";
import type { CSSProperties, ChangeEvent, ReactNode } from "grok/canvas";
import { pluck, playPhrase, stopAll, setInstrument, getLength, setLength, LENGTHS, startDrone, stopDrone, INSTRUMENTS } from "../../shared/audio";
import type { InstrumentId, LengthId } from "../../shared/audio";
import { SITE_ROOT } from "../../shared/site-root";
import Tutorial from "../../shared/Tutorial";
import type { TutStep } from "../../shared/Tutorial";
import { Pip } from "../../shared/pip";
import { KEYS, flat, chordify, titleNodes, chordSymbol, asciiName } from "../../shared/notation";
import type { KeyDef } from "../../shared/notation";
import { INK, INK2, PAGE, LINE, LINE_UI, TEAL, RED, SERIF, REALBOOK, SANS, EASE, Tabs, lockPaint, fitBoard, StickyHeader, STICKY_CSS } from "../../shared/ui";
import { shareBoard } from "../../shared/share";
import Board from "../../shared/drop/Board";
import type { Voice, BackDot } from "../../shared/drop/Board";
import { OPEN_MIDI, BASS_LABELS, spellAt } from "../../shared/drop/theory";
import { HOME_SET, HOME_DEG, SET_COUNT, grips, walk, chromatic, homeGrip, ivLabel, noteOfStep, tritoneAt, chordSuffix, windowFor, title, scaleBox, scalePitch, cagedWindow, shapeNo } from "./theory";
import type { Grip, BoxNote } from "./theory";

// Quartal chords in A Dorian: four notes of the mode, each a scale 4th above the one below. The lesson builds the first chord note by note (G C F♯ B,
// xx5577), walks the same idea up the top four strings (with a chromatic step between the second and third shapes), plays the shapes over an A
// pedal, and ends in Explore on every string set. The theory (grips, walk) is computed in theory.ts; this file is the screen.
interface Helpful { topic: string; why: string; href: string | null }
declare const __HELPFUL__: Helpful[];
const HELPFUL: Helpful[] = __HELPFUL__;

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

const STEP_LABEL = ["Stack", "Walk", "Vamp", "Naming", "Explore"];
const STEP_TITLE = ["Stack 4ths on the notes of the mode", "Walk the shapes up the neck", "Play them over the A pedal", "One shape, four names", "Explore every string set"];
const INTRO = 2; // beats of the Stack step that are only words (why quartal chords), with the scale on the board
const STACK = 0; const WALK = 1; const VAMP = 2; const NAMING = 3; const EXPLORE = 4;
const TOTAL = STEP_LABEL.length;

const TUT_SEEN = "agt-quartal-chords-tutorial-seen";
const TUT_STEPS: TutStep[] = [
  { at: [STACK, 0], live: true, sel: "#drop-board", title: "The fretboard", text: "Six strings and seven frets at a time. Each dot is a note of the chord, and the root is red. Tap a dot to hear it." },
  { at: [STACK, 0], live: true, sel: ".drop-card p", title: "One idea at a time", text: "Read one sentence at a time. Every note and interval in the text is a circle, like the dots on the board." },
  { at: [STACK, 0], live: true, sel: "#drop-hear", title: "Hear it", text: "Strums the chord that is on the board." },
  { at: [STACK, 0], live: true, settings: true, sel: 'button[aria-label="Display settings"]', also: "#drop-settings", title: "Settings", text: "Key, Left-handed, Sound, Drone, Show tutorial and Share image live here." },
  { at: [STACK, 0], sel: 'nav[aria-label="Lesson steps"]', title: "The steps", text: "Five steps. Tap any one to jump straight to it." },
  { at: [STACK, 0], sel: "#drop-nav", title: "Back and Continue", text: "Walk through the beats with Continue and Back. The left and right arrow keys work too." },
  { at: [WALK, 0], live: true, sel: "#drop-board", title: "Four dots move", text: "Every note steps to the next note of the scale. The rings and the dashed ghosts show where they came from." },
  { at: [EXPLORE, 0], live: true, sel: "#drop-sets", title: "Explore: string set", text: "Which string the lowest note is on." },
  { at: [EXPLORE, 0], live: true, sel: "#drop-board", title: "Walk the neck", text: "The arrows at the board’s edges move to the next chord up or down the neck." },
];

function App() {
  const readSpot = (): { card: number; beat: number } => {
    const m = /^#s(\d+)(?:b(\d+))?$/.exec(window.location.hash);
    if (!m) return { card: 0, beat: 0 };
    const c = Number(m[1]) - 1;
    if (!(c >= 0 && c < TOTAL)) return { card: 0, beat: 0 };
    const b = Number(m[2] ?? 1) - 1;
    return { card: c, beat: b >= 0 ? b : 0 };
  };
  const [card, setCard] = useState<number>(() => readSpot().card);
  const [beat, setBeat] = useState<number>(() => readSpot().beat);
  const [dir, setDir] = useState<number>(1);
  const [keyId, setKeyId] = useState<string>("A");
  const [show, setShow] = useState<string>("intervals");
  const [lefty, setLefty] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [tut, setTut] = useState<boolean>(false);
  const [sound, setSound] = useState<InstrumentId>("nylon");
  const [soundLen, setSoundLen] = useState<LengthId>(getLength());
  const [playing, setPlaying] = useState<boolean>(false);
  const [droneOn, setDroneOn] = useState<boolean>(false);
  const [exSet, setExSet] = useState<number>(HOME_SET);
  const [exPos, setExPos] = useState<number>(0);
  const [exBass, setExBass] = useState<number>(-1);
  const [nmShape, setNmShape] = useState<number>(0);
  const [landedKey, setLandedKey] = useState<string>("");
  const tutFrom = useRef<{ card: number; beat: number }>({ card: 0, beat: 0 });
  const cardRef = useRef<number>(0);
  const beatRef = useRef<number>(0);
  const openRef = useRef<boolean>(false);
  const rootRef = useRef<HTMLDivElement>(null);
  cardRef.current = card;
  beatRef.current = beat;
  openRef.current = open;

  const k: KeyDef = KEYS.find((x: KeyDef) => x.id === keyId) ?? KEYS[0];
  const W: Grip[] = walk(k);
  const home: Grip = homeGrip(k);
  const CHR = chromatic(k);
  // The vamp beats: G C F♯ B, A D G C, then the chromatic idea (A D G C slid up a fret, then B E A D), then E A D G in A Dorian. `box` is the shape
  // whose scale position is greyed in behind the beat.
  const vampAt = (at: number): Grip => grips(k, HOME_SET).find((x: Grip) => x.n === home.n + at) ?? home;
  const VS: { g: Grip; prev: Grip | null; box: Grip; kind: "chord" | "pass" | "land" }[] = [
    { g: vampAt(0), prev: null, box: vampAt(0), kind: "chord" },
    { g: CHR.from, prev: null, box: CHR.from, kind: "chord" },
    { g: CHR.pass, prev: CHR.from, box: CHR.from, kind: "pass" },
    { g: CHR.to, prev: CHR.pass, box: CHR.to, kind: "land" },
    { g: vampAt(5), prev: null, box: vampAt(5), kind: "chord" },
  ];
  const COUNTS = [INTRO + 5, W.length - 1, VS.length, 8, 1];
  const nBeats = COUNTS[card];
  const bi = Math.min(beat, nBeats - 1);
  const onExplore = card === EXPLORE;

  const go = (i: number, b = 0): void => {
    const t = Math.max(0, Math.min(TOTAL - 1, i));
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

  // The drone is the key's root low down; it follows the Key setting and outlives phrases.
  const droneMidi = 36 + k.pc;
  const toggleDrone = (): void => { if (droneOn) { stopDrone(); setDroneOn(false); } else { startDrone(droneMidi); setDroneOn(true); } };
  useEffect(() => { if (droneOn) startDrone(droneMidi); }, [droneMidi]);
  useEffect(() => () => stopDrone(), []);

  // ---- The chord on the board -------------------------------------------------------------------------------------------
  const exList: Grip[] = grips(k, exSet);
  const homeIdx = (list: Grip[]): number => Math.max(0, list.findIndex((g: Grip) => g.deg === HOME_DEG));
  useEffect(() => { setExPos(homeIdx(grips(k, exSet))); }, [keyId, card === EXPLORE]);
  const exPi = Math.min(exPos, exList.length - 1);
  // Moving to another string set keeps the chord: the same degree, nearest in pitch to where it was.
  const nearestIn = (list: Grip[], from: Grip): number => {
    let best = 0;
    let bd = Infinity;
    list.forEach((g: Grip, i: number) => { const dd = (g.deg === from.deg ? 0 : 1000) + Math.abs(g.pitches[0] - from.pitches[0]); if (dd < bd) { bd = dd; best = i; } });
    return best;
  };

  const g: Grip = card === STACK ? home : card === WALK ? W[Math.min(bi + 1, W.length - 1)] : card === VAMP ? VS[Math.min(bi, VS.length - 1)].g : card === NAMING ? W[Math.min(nmShape, W.length - 1)] : exList[exPi];
  const prev: Grip | null = card === WALK ? W[Math.min(bi, W.length - 2)] : card === VAMP ? VS[Math.min(bi, VS.length - 1)].prev : null;
  // The Stack step opens on the whole scale position (no chord notes yet), then adds the chord one note per beat.
  // The Stack step opens with INTRO beats of words over the whole scale; sbi counts the beats after them.
  const sbi = Math.max(0, bi - INTRO);
  const shown = card === STACK ? sbi : 4;
  const intervals = show === "intervals";
  // The bass note picked (a degree of the mode, 0 to 6) in the Naming step and in Explore, or -1: then intervals count from the key.
  const bassD = card === NAMING ? bi - 1 : card === EXPLORE ? exBass : -1;

  // The voices on the board, kept by voice, so a changed fret slides along its string and the rest stay.
  // In the Naming step the intervals (and the red root) are counted from the bass note picked, not from the key.
  const rootPc = bassD >= 0 ? scalePitch(k, bassD) % 12 : k.pc;
  const isRoot = (p: number): boolean => (((p - rootPc) % 12) + 12) % 12 === 0;
  const label = (p: number, nm: string): string => (intervals ? ivLabel({ ...k, pc: rootPc }, p) : nm);
  const chordVoices: Voice[] = g.frets.slice(0, shown).map((f: number, j: number): Voice => {
    const p = g.pitches[j];
    const moved = prev !== null && prev.frets[j] !== f;
    const fresh = card === STACK && shown > 1 && j === shown - 1;
    return { s: g.strings[j], f, fill: isRoot(p) ? RED : INK, label: label(p, g.names[j]), op: 1, halo: moved || fresh || (bassD >= 0 && p % 12 === scalePitch(k, bassD) % 12), ghost: moved && prev ? { s: g.strings[j], f: prev.frets[j] } : undefined };
  });
  // On the beats that count up to a new chord note, that note is a dashed target ring until the count lands on it (the last bounce), then it fills in.
  const reduced = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const beatKey = `${card}:${sbi}:${keyId}`;
  const counting = card === STACK && sbi >= 2 && !reduced;
  const landed = !counting || landedKey === beatKey;
  // In the Stack step the scale position is always on the board, so the dots never move: whole first, then everything but the chord greyed out.
  const box: BoxNote[] = card === STACK ? scaleBox(k, home) : [];
  const boxVoices: Voice[] = box.map((b: BoxNote): Voice => {
    const jj = home.strings.findIndex((st: number, j: number) => j < shown && st === b.s && home.frets[j] === b.f);
    return { s: b.s, f: b.f, fill: (b.pitch - k.pc) % 12 === 0 ? RED : INK, label: label(b.pitch, b.name), op: jj >= 0 && jj === shown - 1 && !landed ? 0.3 : bi < INTRO ? 0.2 : sbi === 0 || jj >= 0 ? 1 : 0.2, halo: card === STACK && shown > 1 && jj === shown - 1 && landed, dashed: jj >= 0 && jj === shown - 1 && !landed, ghost: undefined };
  });
  const voices: Voice[] = card === STACK ? boxVoices : chordVoices;
  // Every chord shape has the scale behind it, greyed, so you can see where it came from (the Stack step does that with its own dots).
  const boxGrip: Grip = card === VAMP ? VS[Math.min(bi, VS.length - 1)].box : g;
  const chordBox: BoxNote[] = card === STACK ? [] : scaleBox(k, boxGrip);
  const lowRoot = Math.min(...chordBox.filter((b: BoxNote) => isRoot(b.pitch)).map((b: BoxNote) => b.pitch)); // the one dashed in the Naming step: the lowest root in the shape
  const backdrop: BackDot[] = chordBox.filter((b: BoxNote) => !g.strings.some((st: number, j: number) => st === b.s && g.frets[j] === b.f)).map((b: BoxNote): BackDot => ({ s: b.s, f: b.f, fill: isRoot(b.pitch) ? RED : INK, label: label(b.pitch, b.name), dashed: bassD >= 0 && b.pitch === lowRoot }));
  // The Stack step frames the whole scale position (so there is an empty fret before its lowest note); the other steps frame the chord.
  const cw = cagedWindow(k, card === STACK ? home : boxGrip);
  const winFrets = card === STACK ? [cw[0], cw[1]] : [cw[0], cw[1], ...g.frets, ...(prev ? prev.frets : [])];
  const wl = windowFor(winFrets);
  const scaleBeat = card === STACK && sbi === 0;
  const nameAt = (d: number): string => `${noteOfStep(k, d)}${chordSuffix(g.pitches.map((p: number) => (((p - scalePitch(k, d)) % 12) + 12) % 12))}`;
  const name = scaleBeat ? `${flat(keyId)} Dorian` : bassD >= 0 ? nameAt(bassD) : title(g);

  // ---- Sound ------------------------------------------------------------------------------------------------------------
  const playDot = (s: number, f: number): void => { void pluck(OPEN_MIDI[s] + f, 0.8); };
  const pedal = (): number => 40 + ((k.pc - 4 + 12) % 12);
  // Hear it: each dot pops as its note sounds (the same pop as tapping it, a little bigger). Dots that are greyed out stay still.
  const pop = (midi: number): void => {
    document.querySelectorAll("#drop-board g[data-voice]").forEach((el: Element) => {
      if (OPEN_MIDI[Number(el.getAttribute("data-s"))] + Number(el.getAttribute("data-f")) !== midi) return;
      const c = el.querySelector("circle[data-dot]") as SVGCircleElement | null;
      if (c && c.animate && parseFloat(c.style.opacity || "1") >= 0.5) c.animate([{ transform: "scale(1)" }, { transform: "scale(1.5)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
    });
  };
  // Counting the 4th: on the beats that add a chord note, the dots bounce in turn from the note you start on up the scale to the new one (four bounces,
  // so the 4th is counted as 1 2 3 4). Greyed dots light up for their bounce. Nothing runs for reduced motion.
  useEffect(() => {
    if (card !== STACK || sbi < 2 || reduced) return;
    const j = sbi - 1;
    const timers = [0, 1, 2, 3].map((d: number) => window.setTimeout(() => {
      if (d === 3) setLandedKey(`${card}:${sbi}:${keyId}`);
      const midi = scalePitch(k, home.n + 3 * (j - 1) + d);
      document.querySelectorAll("#drop-board g[data-voice]").forEach((el: Element) => {
        if (OPEN_MIDI[Number(el.getAttribute("data-s"))] + Number(el.getAttribute("data-f")) !== midi) return;
        // The dot and its label bounce together (a greyed dot lights up for its bounce), so no faded copy is left behind.
        const parts = Array.from(el.querySelectorAll("circle[data-dot], text:not([data-alt])")) as SVGElement[];
        parts.forEach((c: SVGElement) => {
          if (!c.animate) return;
          const o = parseFloat(c.style.opacity || "1");
          c.animate([
            { transform: "translateY(0) scale(1)", opacity: o },
            { transform: "translateY(-9px) scale(1.3)", opacity: 1, offset: 0.35 },
            { transform: "translateY(0) scale(0.94)", opacity: 1, offset: 0.7 },
            { transform: "translateY(0) scale(1)", opacity: o },
          ], { duration: 520, easing: "ease-out" });
        });
      });
    }, 500 + d * 420));
    return () => timers.forEach((t: number) => window.clearTimeout(t));
  }, [card, sbi, keyId]);
  const playShown = (): void => {
    if (playing) { stopAll(); setPlaying(false); return; }
    setPlaying(true);
    const notes = scaleBeat ? [...new Set(box.map((b: BoxNote) => b.pitch))].sort((a: number, b: number) => a - b) : g.pitches.slice(0, shown);
    void playPhrase({ notes, style: scaleBeat ? "arpeggio" : "strum", bass: card === VAMP ? pedal() : bassD >= 0 ? 40 + ((scalePitch(k, bassD) - 4 + 120) % 12) : undefined, onNote: pop }).then(() => setPlaying(false));
  };
  useEffect(() => { stopAll(); setPlaying(false); }, [card, beat, keyId, show, exSet, exPos]);

  const stepPos = (d: number): void => { const t = exPi + d; if (t >= 0 && t < exList.length) setExPos(t); };
  const canPos = (d: number): boolean => { const t = exPi + d; return t >= 0 && t < exList.length; };
  const next = (): void => { if (bi < nBeats - 1) { setDir(1); setBeat(bi + 1); } else go(card === TOTAL - 1 ? 0 : card + 1); };
  const prevBeat = (): void => { if (bi > 0) { setDir(-1); setBeat(bi - 1); return; } if (card > 0) go(card - 1, COUNTS[card - 1] - 1); };
  const navRef = useRef<{ next: () => void; prev: () => void; step: (d: number) => void; play: () => void }>({ next: () => {}, prev: () => {}, step: () => {}, play: () => {} });
  navRef.current = { next, prev: prevBeat, step: (d: number) => stepPos(lefty ? -d : d), play: playShown };
  useEffect(() => {
    let swallowSpace = false;
    const onKey = (e: globalThis.KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.getAttribute("role") === "radio" || t.getAttribute("role") === "checkbox")) return;
      if (e.key === " ") {
        if ((t && (t.tagName === "TEXTAREA" || t.isContentEditable)) || document.querySelector('[role="dialog"][aria-label="Tutorial"]')) return;
        e.preventDefault();
        swallowSpace = true;
        if (!e.repeat) navRef.current.play();
        return;
      }
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      if (cardRef.current === EXPLORE) navRef.current.step(d);
      else if (d > 0) navRef.current.next();
      else navRef.current.prev();
    };
    window.addEventListener("keydown", onKey);
    const onKeyUp = (e: globalThis.KeyboardEvent): void => { if (e.key === " " && swallowSpace) { swallowSpace = false; e.preventDefault(); } };
    window.addEventListener("keyup", onKeyUp);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); };
  }, []);

  // ---- The words ---------------------------------------------------------------------------------------------------------
  const I = spellAt(k, 0, 0);
  const np = (n: string): ReactNode => <Pip key={n} label={n} root={I} />;
  const ip = (l: string): ReactNode => <Pip key={l} label={l} root={I} />;
  const list = (ns: string[]): ReactNode => ns.map((n: string, i: number) => <span key={i}>{i > 0 ? " " : ""}<Pip label={n} root={I} /></span>);
  const ivsOf = (x: Grip): string[] => x.pitches.map((p: number) => ivLabel(k, p));
  const scaleNames = [0, 1, 2, 3, 4, 5, 6].map((n: number) => noteOfStep(k, n));
  const am7 = chordSymbol(I, "m7");
  const TRI = ["at the bottom", "in the middle", "at the top"];

  // The three notes counted up the scale from the note of the chord at voice j (the stack is every fourth scale note): their intervals from the key.
  const counted = (j: number): string[] => [1, 2, 3].map((d: number) => ivLabel(k, scalePitch(k, home.n + 3 * j + d)));

  type Say = { text: ReactNode; sub: string };
  const stackSay: Say[] = [
    { text: <>Most chords stack 3rds. Quartal chords stack 4ths, and that makes them ambiguous: with no 3rd, they are neither major nor minor. They are the open, modal sound of jazz like Bill Evans on So What, and they work well as chord stabs in a vamp.</>, sub: "" },
    { text: <>Because they are ambiguous, one shape fits over many bass notes, and the same four notes can take many names. Here we play them in {I} Dorian, but any shape can sit over any note of the scale. We will see that in Naming.</>, sub: "" },
    { text: <>To build them, start with the scale, {I} Dorian: {list(scaleNames)}, in one position with the root in red. Every chord is stacked from inside it.</>, sub: "one shape of the scale" },
    { text: <>Now pick the chord out of it, with the rest greyed out. Start on the {ip("♭7")}, {np(home.names[0])}.</>, sub: "the 7th degree" },
    { text: <>Stack a 4th within the scale: from the {ip(ivLabel(k, home.pitches[0]))} count up three more notes, {list(counted(0))}. That lands on {np(home.names[1])}.</>, sub: "count up three notes" },
    { text: <>Again from the {ip(ivLabel(k, home.pitches[1]))}: {list(counted(1))}, so {np(home.names[2])}. Counted this way it is a 4th again, but here it is a tritone, the one in the mode.</>, sub: "a tritone" },
    { text: <>And again from the {ip(ivLabel(k, home.pitches[2]))}: {list(counted(2))}, so {np(home.names[3])}. Four notes, three 4ths, all from the scale.</>, sub: "" },
  ];
  const walkSay = (n: number): Say => {
    const to = W[n + 1];
    const tri = tritoneAt(to);
    const lead = n === 0 ? <>Move every note up to the next note of the scale: {list(to.names)}. The scale stays behind each shape, in grey.</> : <>Every note steps up the scale: {list(to.names)}.</>;
    return { text: <>{lead}{tri >= 0 ? <> The tritone is {TRI[tri]}.</> : n === 0 ? <> Perfect 4ths all the way.</> : null}</>, sub: "" };
  };
  const vampSay = (i: number): Say => {
    const x = VS[i].g;
    const iv = ivsOf(x);
    const lines: ReactNode[] = [
      <>Now over an {np(I)} in the bass: {list(x.names)} is {list(iv)}. No root and no 5th, so every note is colour. This is the Dorian sound.</>,
      <>{list(x.names)} is {list(iv)}: {chordify(am7)} with an added 11 and no 5th.</>,
      <>An idea for the vamp: slide that shape up one fret, a chromatic step, {list(x.names)}. These notes are outside the scale, so it only passes through.</>,
      <>One more fret and you land on {list(x.names)}, {list(iv)}: back inside the scale. It has no {ip("♭3")}, so it hangs between minor and major over the {np(I)}.</>,
      <>{list(x.names)} is {list(iv)}: the root, 4th and ♭7 with the 5th underneath. The open, stable end of the mode.</>,
    ];
    return { text: lines[i], sub: VS[i].kind === "pass" ? `between shapes ${shapeNo(CHR.from)} and ${shapeNo(CHR.to)}` : "" };
  };
  const namingSay = (i: number): Say => {
    if (i === 0) return { text: <>The names barely matter when you play these as chord stabs in a vamp: you play the shape. But if you need one, {list(g.names)} has no single name. A chord is named from its lowest note, so the note under it decides it. Put each note of the mode in the bass and the same shape changes name. That is the ambiguity: nothing says which of them is the root.</>, sub: "" };
    const d = i - 1;
    const bassPc = scalePitch(k, d) % 12;
    const rels = g.pitches.filter((p: number) => p % 12 !== bassPc).map((p: number) => ivLabel({ ...k, pc: bassPc }, p));
    const inShape = g.pitches.some((p: number) => p % 12 === bassPc);
    return { text: <>With {np(noteOfStep(k, d))} in the bass{inShape ? " the others are " : " the shape is "}{list(rels)} above it. That is {chordify(nameAt(d))}.</>, sub: "" };
  };
  const SCRIPT: { head: string; beats: Say[] }[] = [
    { head: "Stack 4ths.", beats: stackSay },
    { head: "Walk the neck.", beats: W.slice(1).map((_: Grip, n: number) => walkSay(n)) },
    { head: `Over ${I}.`, beats: VS.map((_: unknown, i: number) => vampSay(i)) },
    { head: "Naming.", beats: [0, 1, 2, 3, 4, 5, 6, 7].map((i: number) => namingSay(i)) },
    { head: "Explore.", beats: [{ text: <>Pick the strings, then walk the chords up the neck with the arrows.</>, sub: "" }] },
  ];
  const sc = SCRIPT[card];
  const cb: Say = sc.beats[Math.min(bi, sc.beats.length - 1)];
  const nameSub = onExplore ? "" : cb.sub;

  const sharePng = (): void => {
    const svg = document.getElementById("drop-board") as SVGSVGElement | null;
    if (!svg) return;
    void shareBoard({ svg, title: name, subtitle: nameSub, fileName: `${asciiName(name)}.png` });
  };

  const css = ":root,html,body{color-scheme:only light!important;background:#fdfcfb!important;color:#4d3533!important;margin:0}"
    + " html body #drop-root#drop-root,html body #drop-root#drop-root div,html body #drop-root#drop-root p,html body #drop-root#drop-root h1,html body #drop-root#drop-root h2{color-scheme:only light!important}"
    + " html body #drop-root#drop-root h1,html body #drop-root#drop-root h2,html body #drop-root#drop-root p,html body #drop-root#drop-root li{color:#4d3533!important}"
    + " #drop-root button,#drop-root select{-webkit-appearance:none;appearance:none;margin:0;font-family:inherit}"
    + " #drop-root button:focus-visible,#drop-root select:focus-visible{outline:2px solid #0f766e;outline-offset:2px}"
    + " #drop-root .drop-btn:hover:not(:disabled){filter:brightness(.96)} #drop-root .drop-btn-primary:hover:not(:disabled){filter:brightness(1.15)}"
    + " @media (max-width:340px){#drop-root .drop-step span:last-child{font-size:9px!important;letter-spacing:-.1px} #drop-root nav[aria-label='Lesson steps']{gap:1px!important}}"
    + " @media (max-width:380px){#drop-root .drop-step span:last-child{font-size:10px!important}}"
    + " @font-face{font-family:'MuseJazz Text';src:url('" + SITE_ROOT + "fonts/MuseJazzText.otf') format('opentype');font-display:swap}"
    + " @font-face{font-family:'MuseJazz Text';src:url('" + SITE_ROOT + "fonts/MuseJazz.otf') format('opentype');unicode-range:U+266D,U+266F;font-display:swap}"
    + " @keyframes drop-lbl{from{opacity:0}to{opacity:1}}"
    + " @keyframes drop-r{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}} @keyframes drop-l{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}"
    + " @keyframes drop-halo{0%{opacity:0;transform:scale(.7)}30%{opacity:1;transform:scale(1)}100%{opacity:.35;transform:scale(1.12)}}"
    + " #drop-root .drop-halo{transform-box:fill-box;transform-origin:center;animation:drop-halo 900ms ease-out 2 both}"
    + " @media (prefers-reduced-motion:reduce){#drop-root .drop-halo{animation:none}}"
    + " @media (hover:hover){#drop-root .drop-arrow:hover:not(:disabled) svg{opacity:.6} #drop-root .drop-icon:hover svg{opacity:.6}} #drop-root .drop-icon svg{transition:opacity 150ms ease}"
    + " html,body{max-width:100%} #drop-root{overflow-x:clip;max-width:100vw} #drop-root svg{max-width:100%}" + STICKY_CSS;

  const head = (t: string): ReactNode => <h2 style={{ fontFamily: SERIF, fontSize: 21, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.4px", color: INK, backgroundColor: PAGE, margin: 0 }}>{chordify(t)}</h2>;
  const line = (t: ReactNode): ReactNode => <p style={{ fontFamily: SANS, fontSize: 14, fontWeight: 350, lineHeight: "20px", letterSpacing: "-0.14px", color: INK, backgroundColor: PAGE, margin: 0 }}>{t}</p>;
  const beatDots: ReactNode = nBeats > 1 ? (
    <div role="img" aria-label={`Part ${bi + 1} of ${nBeats}`} style={{ display: "flex", gap: nBeats > 12 ? 3 : 5, height: 8, alignItems: "center", backgroundColor: PAGE }}>
      {Array.from({ length: nBeats }, (_: unknown, i: number) => <span key={i} style={{ width: i === bi ? 16 : nBeats > 12 ? 5 : 6, height: 6, borderRadius: 3, backgroundColor: i <= bi ? TEAL : LINE, transition: "width 220ms ease, background-color 220ms ease" }} />)}
    </div>
  ) : <div style={{ height: 8 }} />;
  const iconBtn = (id: string, label: string, onClick: () => void, children: ReactNode, extra?: CSSProperties): ReactNode => (
    <button type="button" className="drop-icon" id={id} aria-label={label} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 32, minWidth: 32, padding: 0, margin: 0, flex: "0 0 auto", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", color: INK, backgroundColor: PAGE, ...extra }}>{children}</button>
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
  const setTabs = (v: number, on: (n: number) => void, id: string): ReactNode => (
    <div id={id} style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
      <Tabs label="String set" options={Array.from({ length: SET_COUNT }, (_: unknown, i: number) => ({ value: String(i), label: BASS_LABELS[i] }))} value={String(v)} onChange={(x: string) => on(Number(x))} size={12} height={36} />
    </div>
  );

  return (
    <div ref={rootRef} id="drop-root" style={{ backgroundColor: PAGE, color: INK, colorScheme: "only light", minHeight: "100vh", width: "100%", padding: "12px 16px 16px", fontFamily: SANS, boxSizing: "border-box" }}>
      <style>{css}</style>
      <div style={{ maxWidth: 640, margin: "0 auto", backgroundColor: PAGE, color: INK, display: "flex", flexDirection: "column", gap: 8 }}>
        <StickyHeader>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, backgroundColor: PAGE }}>
          <h1 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.5px", color: INK, backgroundColor: PAGE, margin: 0 }}>Chord Study: Quartal Voicings</h1>
          <a href={SITE_ROOT} style={{ flex: "0 0 auto", fontFamily: SANS, fontSize: 12.5, lineHeight: "16px", color: INK2, backgroundColor: PAGE, textDecoration: "none" }}>{"← All lessons"}</a>
        </div>
        <nav aria-label="Lesson steps" style={{ display: "grid", gridTemplateColumns: STEP_LABEL.map((lb: string) => `minmax(28px,${lb.length + 2}fr)`).join(" "), gap: 3, backgroundColor: PAGE }}>
          {STEP_LABEL.map((lb: string, i: number) => (
            <button key={lb} type="button" className="drop-step" aria-label={`Step ${i + 1} of ${TOTAL}: ${STEP_TITLE[i]}`} aria-current={i === card ? "step" : undefined} onClick={() => go(i)} style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 5, height: 32, minWidth: 0, padding: "2px 0", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", color: INK, backgroundColor: PAGE }}>
              <span style={{ display: "block", height: 4, borderRadius: 2, backgroundColor: i <= card ? TEAL : LINE, transition: "background-color 300ms ease" }} />
              <span style={{ display: "block", fontFamily: SANS, fontSize: 11, lineHeight: "14px", fontWeight: i === card ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textAlign: "center", color: i === card ? INK : INK2, backgroundColor: PAGE }}>{lb}</span>
            </button>
          ))}
        </nav>
        </StickyHeader>
        {/* Every beat of every guided step is laid out invisibly in the same cell, so the card is as tall as the longest text in the lesson and the heading and board never move between guided steps. */}
        <div className="drop-card" style={{ position: "relative", overflow: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", backgroundColor: PAGE }}>
          <div key={`card${card}-${bi}`} style={{ gridArea: "1 / 1", alignSelf: "start", display: "flex", flexDirection: "column", gap: 4, animation: `${dir > 0 ? "drop-r" : "drop-l"} 340ms ${EASE} both`, backgroundColor: PAGE }}>
            {beatDots}{head(sc.head)}{line(cb.text)}
          </div>
          {onExplore ? null : SCRIPT.flatMap((st, ci: number) => st.head === "Explore." ? [] : st.beats.map((b, i: number) => <div key={`${ci}-${i}`} aria-hidden="true" style={{ gridArea: "1 / 1", alignSelf: "start", visibility: "hidden", display: "flex", flexDirection: "column", gap: 4 }}>{beatDots}{head(st.head)}{line(b.text)}</div>))}
        </div>

        {card === NAMING ? (
          <div id="drop-shapes" style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
            <div style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
              <Tabs label="Shape" options={W.slice(0, 7).map((_: Grip, i: number) => ({ value: String(i), label: `Shape ${i + 1}` }))} value={String(Math.min(nmShape, W.length - 1))} onChange={(x: string) => setNmShape(Number(x))} size={11} height={36} />
            </div>
          </div>
        ) : null}
        {card === NAMING ? (
          <div id="drop-bass" style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
            <div style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
              <Tabs muse label="Bass note" options={[0, 1, 2, 3, 4, 5, 6].map((d: number) => ({ value: String(d), label: noteOfStep(k, d) }))} value={bi > 0 ? String(bi - 1) : ""} onChange={(x: string) => { setDir(Number(x) + 1 >= bi ? 1 : -1); setBeat(Number(x) + 1); }} size={12} height={36} />
            </div>
          </div>
        ) : null}
        {onExplore ? (
          <div id="drop-ex-shapes" style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
            <div style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
              <Tabs label="Shape" options={[0, 1, 2, 3, 4, 5, 6].map((i: number) => ({ value: String(i), label: `Shape ${i + 1}` }))} value={String(shapeNo(g) - 1)} onChange={(x: string) => { const want = Number(x) + 1; let best = exPi; let bd = Infinity; exList.forEach((c: Grip, i: number) => { if (shapeNo(c) !== want) return; const dd = Math.abs(c.pitches[0] - g.pitches[0]); if (dd < bd) { bd = dd; best = i; } }); setExPos(best); }} size={11} height={36} />
            </div>
          </div>
        ) : null}
        {onExplore ? (
          <div id="drop-ex-bass" style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
            <div style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
              <Tabs muse label="Bass note" options={[{ value: "-1", label: "Key" }, ...[0, 1, 2, 3, 4, 5, 6].map((d: number) => ({ value: String(d), label: noteOfStep(k, d) }))]} value={String(exBass)} onChange={(x: string) => setExBass(Number(x))} size={12} height={36} />
            </div>
          </div>
        ) : null}
        {onExplore ? (
          <div style={{ height: 36, display: "flex", alignItems: "center", gap: 8, backgroundColor: PAGE }}>
            {setTabs(exSet, (n: number) => { setExPos(nearestIn(grips(k, n), exList[exPi])); setExSet(n); }, "drop-sets")}
          </div>
        ) : null}
        <div style={{ height: 36, display: "flex", alignItems: "center", gap: 10, backgroundColor: PAGE }}>
          <div style={{ flex: 1 }} />
          {onExplore ? pill : null}
          {settingsToggle}
        </div>

        <div id="drop-settings" aria-hidden={!open} style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0, marginTop: open ? 0 : -8, visibility: open ? "visible" : "hidden", transition: `grid-template-rows 280ms ${EASE}, margin-top 280ms ${EASE}, opacity 220ms ease, visibility 0s linear ${open ? 0 : 280}ms`, backgroundColor: PAGE }}>
          <div style={{ minHeight: 0, overflow: "hidden", backgroundColor: PAGE }}>
            <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 8, backgroundColor: PAGE, color: INK, border: `1px solid ${LINE}`, borderRadius: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 16, alignItems: "center", backgroundColor: PAGE }}>
                <select id="drop-key" aria-label="Key" value={keyId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setKeyId(e.target.value)} style={selectStyle}>
                  {KEYS.map((x: KeyDef) => <option key={x.id} value={x.id} style={{ color: INK, backgroundColor: PAGE }}>{`Key of ${flat(x.id)}`}</option>)}
                </select>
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
              <button type="button" className="drop-btn" id="drop-drone" aria-pressed={droneOn} style={btn(droneOn, false)} onClick={toggleDrone}>{droneOn ? `■ Drone on ${flat(keyId)}` : `▶ Drone on ${flat(keyId)}`}</button>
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

        <div id="drop-name" aria-live="polite" style={{ position: "relative", display: "flex", justifyContent: "center", minHeight: onExplore ? 48 : 61, padding: "14px 36px 0", boxSizing: "border-box", backgroundColor: PAGE, textAlign: "center" }}>
          <div style={{ minWidth: 0, backgroundColor: PAGE }}>
            <div id="drop-name-title" style={{ fontFamily: REALBOOK, fontSize: name.length > 12 ? 26 : 32, fontWeight: 400, lineHeight: "34px", letterSpacing: 0, color: INK, backgroundColor: PAGE, minHeight: 34 }}>{titleNodes(name, 1)}</div>
            {onExplore ? null : <div id="drop-name-sub" style={{ marginTop: 2, fontFamily: SANS, fontSize: 13, fontWeight: 400, lineHeight: "16px", minHeight: 16, color: INK2, backgroundColor: PAGE }}>{nameSub}</div>}
          </div>
          {iconBtn("drop-share-quick", "Share this diagram as an image", sharePng, (
            <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" style={{ display: "block" }}>
              <path d="M9 11.5 V2.5 M5.8 5.5 L9 2.3 L12.2 5.5 M3.5 9 V14.5 H14.5 V9" fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
            </svg>
          ), { position: "absolute", right: 0, top: 9, width: 32 })}
        </div>

        <div style={{ position: "relative", backgroundColor: PAGE }}>
          <Board voices={voices} wl={wl} lefty={lefty} onPlay={playDot} backdrop={backdrop} />
          {(onExplore ? [-1, 1] : []).map((d: number) => {
            const ok = canPos(d);
            const onLeft = lefty ? d > 0 : d < 0;
            return (
              <button key={d} type="button" className="drop-arrow" aria-label={d < 0 ? "Previous chord, down the neck" : "Next chord, up the neck"} disabled={!ok} onClick={() => stepPos(d)} style={{ position: "absolute", top: "calc(45.5% - 28px)", height: 56, width: 36, borderRadius: 8, [onLeft ? "left" : "right"]: -16, display: "flex", alignItems: "center", justifyContent: onLeft ? "flex-start" : "flex-end", padding: "0 3px", border: 0, boxShadow: "none", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.22, transition: "opacity 200ms ease", color: INK, backgroundColor: "transparent" }}>
                <svg width={12} height={22} viewBox="0 0 12 22" aria-hidden="true" style={{ display: "block" }}>
                  <path d={onLeft ? "M9 3 L3 11 L9 19" : "M3 3 L9 11 L3 19"} fill="none" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
                </svg>
              </button>
            );
          })}
        </div>
        <button type="button" className="drop-btn" id="drop-hear" aria-pressed={playing} onClick={playShown} style={{ ...btn(false, false), width: "100%", height: 36 }}>{playing ? "■ Stop" : "▶ Hear it"}</button>
        <div id="drop-nav" className="agt-bottombar" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, backgroundColor: PAGE }}>
          <button type="button" className="drop-btn" style={{ ...btn(false, card === 0 && bi === 0), height: 44, fontSize: 15 }} disabled={card === 0 && bi === 0} onClick={prevBeat}>{"← Back"}</button>
          <button type="button" className="drop-btn drop-btn-primary" style={{ ...btn(true, false), height: 44, fontSize: 15 }} onClick={next}>{card === TOTAL - 1 ? "Start over" : "Continue →"}</button>
        </div>
      </div>
      {tut ? <Tutorial steps={TUT_STEPS} onStep={(st: TutStep): boolean => { const at = st.at ?? [0, 0]; const wantOpen = st.settings === true; const moved = at[0] !== cardRef.current || at[1] !== beatRef.current || wantOpen !== openRef.current; go(at[0], at[1]); setOpen(wantOpen); return moved; }} onClose={endTutorial} /> : null}
    </div>
  );
}
export default App;
