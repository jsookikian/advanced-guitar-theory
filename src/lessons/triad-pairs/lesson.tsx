import { useState, useEffect, useRef } from "grok/canvas";
import type { CSSProperties, ChangeEvent, ReactNode } from "grok/canvas";
import { playPhrase, stopAll, pluck, setInstrument, getLength, setLength, LENGTHS, startDrone, stopDrone, INSTRUMENTS } from "../../shared/audio";
import type { InstrumentId, LengthId } from "../../shared/audio";
import { SITE_ROOT } from "../../shared/site-root";
import Tutorial from "../../shared/Tutorial";
import type { TutStep } from "../../shared/Tutorial";
import { Pip } from "../../shared/pip";
import { KEYS, flat, chordify, titleNodes, chordSymbol, asciiName, spokenName } from "../../shared/notation";
import type { KeyDef, ChordKind } from "../../shared/notation";
import { INK, INK2, PAGE, LINE, LINE_UI, TEAL, SERIF, REALBOOK, SANS, EASE, Tabs, lockPaint, fitBoard, StickyHeader, STICKY_CSS } from "../../shared/ui";
import { shareBoard } from "../../shared/share";
import Board from "../../shared/drop/Board";
import type { Voice } from "../../shared/drop/Board";
import { OPEN_MIDI, spellAt } from "../../shared/drop/theory";
import { HOME_SET, SET_COUNT, INV_NAMES, QNAME, spots, allSpots, windowFor, scaleBox, hexScale, nameIn, ivOver, pairUse, overChord, mixedSpot, triadName, partOf, BLUE, ORANGE } from "./theory";
import type { Pair, Spot, TGrip, BoxNote, Over, PairUse, PartDef } from "./theory";

// Triad pairs: two triads with no note in common make a six-note (hexatonic) scale you build yourself. Every part of the series is this one
// page with the same six steps, set up by its PartDef (theory.ts) and its words (WORDS below): Why runs a scale and then the same notes, less
// one or two, as two chords; Build makes the scale from the two triads; Shapes moves the pair up the neck and across the string sets; Patterns
// plays lines over the root; Chords puts pairs over chords; Explore walks each pair's whole scale over each chord on the neck.
// Part 1 (the basics) is C + D in A Dorian; part 2 puts pairs over ♯11 chords, part 3 over altered dominants, part 4 over diminished 7(♭9)
// chords, part 5 over whole tone 7(♯5) chords. The last step links to the next part when there is one.
// Every note is coloured by its triad: blue for the first, orange for the second; this lesson does not use the red root dot.
interface Helpful { topic: string; why: string; href: string | null }
declare const __HELPFUL__: Helpful[];
const HELPFUL: Helpful[] = __HELPFUL__;
// The series this lesson belongs to and the next part, from lesson.json (see build.mjs).
declare const __SERIES__: { id: string; title: string; part: number; name: string } | null;
declare const __NEXT__: { href: string; title: string; part: number } | null;
const SERIES = __SERIES__;
const NEXT = __NEXT__;
// This page's part, and Explore's pairs (each with the chords it is shown over). A part with more than one pair shows a row to pick one.
const PART: PartDef = partOf(SERIES?.part);
const EX_USES: PairUse[] = PART.explore;
const EX_ROWS = Math.ceil(Math.max(...EX_USES.map((u: PairUse) => u.over.length)) / 4);
// The words that do not need the key: each step's heading and title, and the name block's subtitle on Why's two beats.
const PART_TEXT: Record<string, { why: string; whyTitle: string; chords: string; chordsTitle: string; whySubs: [string, string] }> = {
  basics: { why: "Why triad pairs?", whyTitle: "Why play triad pairs", chords: "One pair, many chords.", chordsTitle: "One pair, many chords", whySubs: ["seven notes, one step at a time", "a triad pair"] },
  sharp11: { why: "The \u266f11 sound.", whyTitle: "Why play this pair over \u266f11 chords", chords: "Major or dominant.", chordsTitle: "Pairs for major and dominant \u266f11 chords", whySubs: ["seven notes, one step at a time", "the chord and the triad a step above"] },
  altered: { why: "The altered sound.", whyTitle: "Why play this pair over altered chords", chords: "Why it works.", chordsTitle: "The tritone substitute, and two more altered pairs", whySubs: ["the root, 3, \u266d7 and every tension", "every note but the root is tension"] },
  diminished: { why: "The diminished sound.", whyTitle: "Why play this pair over 7(\u266d9) chords", chords: "Every minor 3rd.", chordsTitle: "One pair on four dominant chords", whySubs: ["eight notes: half step, whole step", "two major triads a tritone apart"] },
  "whole-tone": { why: "The whole tone sound.", whyTitle: "Why play this pair over 7(\u266f5) chords", chords: "Every whole step.", chordsTitle: "One pair on six dominant chords", whySubs: ["six notes, whole steps only", "two augmented triads"] },
};
const PT = PART_TEXT[PART.id];

const COLOR = [BLUE, ORANGE];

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

const STEP_LABEL = ["Why", "Build", "Shapes", "Patterns", "Chords", "Explore"];
const STEP_TITLE = [PT.whyTitle, "Build your own six-note scale", "Move the pair up the neck", "Patterns over the root", PT.chordsTitle, "The whole scale over each chord"];
const WHY = 0; const BUILD = 1; const SHAPES = 2; const PATTERNS = 3; const CHORDS = 4; const EXPLORE = 5;
const TOTAL = STEP_LABEL.length;


// The Patterns step's lines: the order of the six notes of the spot (0 to 2 the first triad bottom up, 3 to 5 the second). A last beat climbs
// through three grips in one position (see `climb`).
const LINE_ORDERS = [[0, 1, 2, 3, 4, 5], [0, 1, 2, 5, 4, 3], [2, 1, 0, 3, 4, 5], [0, 3, 1, 4, 2, 5], [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5]];
const CLIMB = LINE_ORDERS.length; // the Patterns beat that climbs
// Explore's string-set tabs, named by their strings, and a last tab for the whole six-note scale in one position.
const SET_TABS = ["E\u2009A\u2009D", "A\u2009D\u2009G", "D\u2009G\u2009B", "G\u2009B\u2009E"]; // thin spaces: five tabs fit at 320 wide
const SCALE_TAB = "Scale";

const TUT_SEEN = "agt-triad-pairs-tutorial-seen";
const TUT_STEPS: TutStep[] = [
  { at: [WHY, 1], live: true, sel: "#drop-board", title: "The fretboard", text: "Six strings and seven frets at a time. Blue dots are the first triad, orange the second. Tap a dot to hear it." },
  { at: [WHY, 1], live: true, sel: ".drop-card p", title: "One idea at a time", text: "Read one sentence at a time. Every note and interval in the text is a circle, coloured like its dot." },
  { at: [WHY, 1], live: true, sel: "#drop-hear", title: "Hear it", text: "Plays what is on the board: a chord, a scale or a line." },
  { at: [WHY, 1], live: true, settings: true, sel: 'button[aria-label="Display settings"]', also: "#drop-settings", title: "Settings", text: "Key, Left-handed, Sound, Drone, Show tutorial and Share image live here." },
  { at: [WHY, 1], sel: 'nav[aria-label="Lesson steps"]', title: "The steps", text: "Six steps. Tap any one to jump straight to it." },
  { at: [WHY, 1], sel: "#drop-nav", title: "Back and Continue", text: "Walk through the beats with Continue and Back. The left and right arrow keys work too." },
  EX_USES.length > 1
    ? { at: [EXPLORE, 0], live: true, sel: "#drop-uses", title: "Pick a pair", text: "The pairs, and under each the chords it works over. Tap a chord to see the pair\u2019s whole scale as that chord\u2019s tensions and hear it over the bass." }
    : { at: [EXPLORE, 0], live: true, sel: "#drop-uses", title: "Pick a chord", text: "The chords this pair works over. Tap one to see the pair\u2019s whole scale as that chord\u2019s tensions and hear it over the bass." },
  { at: [EXPLORE, 0], live: true, sel: "#drop-board", title: "Walk the neck", text: "The arrows at the board’s edges move both triads to their next shapes up or down the neck." },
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
  const [exPairI, setExPairI] = useState<number>(0);
  const [exOver, setExOver] = useState<number>(0);
  const [exSet, setExSet] = useState<number>(HOME_SET);
  const [exScale, setExScale] = useState<boolean>(true); // Explore opens on the whole scale; the string sets show the two triads
  const [exPos, setExPos] = useState<number>(0);
  const tutFrom = useRef<{ card: number; beat: number }>({ card: 0, beat: 0 });
  const cardRef = useRef<number>(0);
  const beatRef = useRef<number>(0);
  const openRef = useRef<boolean>(false);
  const rootRef = useRef<HTMLDivElement>(null);
  cardRef.current = card;
  beatRef.current = beat;
  openRef.current = open;

  const k: KeyDef = KEYS.find((x: KeyDef) => x.id === keyId) ?? KEYS[0];
  const P: Pair = pairUse(k, PART.use);
  const HS: Spot[] = spots(P, HOME_SET);
  const home: Spot = HS[0];
  const mean = (fr: number[]): number => fr.reduce((s: number, f: number) => s + f, 0) / fr.length;
  const nearestSpot = (list: Spot[], fr: number[]): number => {
    let best = 0;
    let bd = Infinity;
    list.forEach((s: Spot, i: number) => { const d = Math.abs(mean([...s.a.frets, ...s.b.frets]) - mean(fr)); if (d < bd - 1e-9) { bd = d; best = i; } });
    return best;
  };
  const CHS: [PairUse, Over][] = PART.chords;
  const COUNTS = [2, 3, 4 + (SET_COUNT - 1), LINE_ORDERS.length + 1, CHS.length, 1];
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
  // ---- What is on the board --------------------------------------------------------------------------------------------------
  const I = spellAt(k, 0, 0);
  // The notes of the part's scale the pair leaves out (Dorian's 2, B in A, in part 1), shown in ink on Why's first beat.
  const gaps = PART.gaps.map(([sm, ls]: [number, number]) => ({ pc: (k.pc + sm) % 12, name: spellAt(k, ls, sm) }));
  // Shapes, after the three positions: one of them with the second triad's other shape beside it (C xxx553 with D xxx232 in A).
  const [mixAt, mixed]: [Spot, Spot] = mixedSpot(P);
  // Explore: a pair and one of the chords it works over.
  const EU: PairUse = EX_USES[exPairI];
  const exP: Pair = pairUse(k, EU);
  const eo: Over = EU.over[Math.min(exOver, EU.over.length - 1)];
  const ec = overChord(k, eo, exP);
  const exList: Spot[] = allSpots(exP, exSet);
  useEffect(() => { setExPos(nearestSpot(allSpots(pairUse(k, EX_USES[exPairI]), exSet), [...home.a.frets, ...home.b.frets])); }, [keyId, card === EXPLORE]);
  const exPi = Math.min(exPos, exList.length - 1);
  // The Chords step: a pair over a chord each beat. The part's own pair stays where it is; another pair sits in the position nearest it.
  const CHP: Pair[] = CHS.map(([u]: [PairUse, Over]) => pairUse(k, u));
  const chordSpot = (i: number): Spot => { if (CHS[i][0].id === PART.use.id) return home; const list = allSpots(CHP[i], HOME_SET); return list[nearestSpot(list, [...home.a.frets, ...home.b.frets])]; };
  const ci = Math.min(bi, CHS.length - 1);
  const ov: Over = CHS[ci][1];
  const bass = overChord(k, ov, CHP[ci]);
  const pair: Pair = onExplore ? exP : card === CHORDS ? CHP[ci] : P;
  // Shapes, after the mixed position: the pair on each lower string set (D G B, then A D G, then E A D), in the same area of the neck.
  const setSpot = (set: number): Spot => { const list = spots(P, set); return list[nearestSpot(list, [...home.a.frets, ...home.b.frets])]; };
  const shapeAt = (i: number): Spot => (i < 3 ? HS[Math.min(i, HS.length - 1)] : i === 3 ? mixed : setSpot(HOME_SET - (i - 3)));
  const spot: Spot = card === SHAPES ? shapeAt(bi) : onExplore ? exList[exPi] : card === CHORDS ? chordSpot(ci) : home;
  // Patterns, last beat: climb through one position, the second triad's lower shape, the first triad, then its upper shape, each bottom up.
  const climb: TGrip[] = [mixed.b, mixAt.a, mixAt.b].sort((x: TGrip, y: TGrip) => x.pitches[0] - y.pitches[0]);
  const climbing = card === PATTERNS && bi === CLIMB;
  const intervals = show === "intervals";
  // Intervals are counted from the bass: the key's root, or the chord's bass note in Chords and Explore, named as tensions of that chord.
  const label = (pitch: number, nm: string): string => (!intervals ? nm : card === CHORDS ? ivOver(ov.labels, bass.pc, pitch) : onExplore ? ivOver(eo.labels, ec.pc, pitch) : ivOver(PART.labels, k.pc, pitch));

  // Build brings the triads in one at a time: the first, then the second (the other faint), then the scale they make.
  const lit = (which: number): boolean => card !== BUILD || bi >= 2 || which === bi;
  const fresh = (which: number): boolean => card === BUILD && bi < 2 && which === bi;
  const grips: TGrip[] = climbing ? climb : [spot.a, spot.b];
  const spotVoices: Voice[] = grips.flatMap((g: TGrip) => g.frets.map((f: number, j: number): Voice => ({ s: g.strings[j], f, fill: COLOR[g.which], label: label(g.pitches[j], g.names[j]), op: lit(g.which) ? 1 : 0.22, halo: fresh(g.which) })));
  // The whole position on all six strings: Why's first beat (the key's Dorian, all seven notes, in ink: just a scale) and Build's last (the six).
  const plain = card === WHY && bi === 0;
  // Explore's Scale tab: the pair's six notes in the position of the current spot.
  const onBox = plain || (card === BUILD && bi === 2) || card === CHORDS || (onExplore && exScale);
  const box: BoxNote[] = !onBox ? [] : onExplore || card === CHORDS ? scaleBox(pair, spot) : scaleBox(P, home, plain ? gaps : []);
  const boxVoices: Voice[] = box.map((b: BoxNote): Voice => ({ s: b.s, f: b.f, fill: plain || b.which < 0 ? INK : COLOR[b.which], label: label(b.pitch, b.name), op: 1, halo: false }));
  const voices: Voice[] = onBox ? boxVoices : spotVoices;
  const allFrets = onBox ? box.map((b: BoxNote) => b.f) : grips.flatMap((g: TGrip) => g.frets);
  const wl = windowFor(allFrets);
  const lineOrder = LINE_ORDERS[card === PATTERNS && bi < CLIMB ? bi : 0];
  const spotPitches = [...spot.a.pitches, ...spot.b.pitches];

  // ---- The name above the board: both triads, each in its colour --------------------------------------------------------------
  const nameA = triadName(pair, 0);
  const nameB = triadName(pair, 1);
  const showA = !plain && (card !== BUILD || bi !== 1);
  const showB = !plain && (card !== BUILD || bi !== 0);
  const plainName = `${I} ${PART.parent}`;
  const name = plain ? plainName : showA && showB ? `${nameA} + ${nameB}` : showA ? nameA : nameB;
  const SUBS: string[][] = [
    PT.whySubs,
    ["the first triad", "the second triad", "six notes, one scale"],
    [...HS.slice(0, 3).map((s: Spot) => INV_NAMES[s.a.inv].toLowerCase()), `${INV_NAMES[mixed.a.inv]} + ${INV_NAMES[mixed.b.inv]}`.toLowerCase(), ...[2, 1, 0].map((st: number) => `on the ${SET_TABS[st]} strings`)],
    ["up, then up", "up, then down", "down, then up", "one from each in turn", "in fours", "climbing one position"],
    CHS.map(([, o]: [PairUse, Over], i: number) => { const b = overChord(k, o, CHP[i]); return `over ${b.name}: ${b.chord}`; }),
    [""],
  ];
  const nameSub = SUBS[card][Math.min(bi, SUBS[card].length - 1)] ?? "";

  // ---- Sound ------------------------------------------------------------------------------------------------------------------
  const playDot = (s: number, f: number): void => { void pluck(OPEN_MIDI[s] + f, 0.8); };
  // A bass note low down, from the open E up: the pedal under lines.
  const low = (pc: number): number => 40 + ((pc - 4 + 12) % 12);
  const pedal = (): number => low(k.pc);
  // Hear it: each dot pops as its note sounds (the same pop as tapping it, a little bigger). Faint dots stay still.
  const pop = (midi: number): void => {
    document.querySelectorAll("#drop-board g[data-voice]").forEach((el: Element) => {
      if (OPEN_MIDI[Number(el.getAttribute("data-s"))] + Number(el.getAttribute("data-f")) !== midi) return;
      const c = el.querySelector("circle[data-dot]") as SVGCircleElement | null;
      if (c && c.animate && parseFloat(c.style.opacity || "1") >= 0.5) c.animate([{ transform: "scale(1)" }, { transform: "scale(1.5)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
    });
  };
  // What Hear it plays on each beat: the scale run in one position, a triad strummed, or a line (over the root, or the chord's bass note).
  const phrase = (): { notes: number[]; style: "arpeggio" | "strum"; inOrder: boolean; bass?: number } => {
    const both = [...spot.a.pitches, ...spot.b.pitches];
    // The whole position, every note from the lowest to the highest.
    if (onBox) return { notes: box.map((b: BoxNote) => b.pitch), style: "arpeggio", inOrder: false, bass: card === CHORDS ? low(bass.pc) : onExplore ? low(ec.pc) : undefined };
    if (climbing) return { notes: climb.flatMap((g: TGrip) => g.pitches), style: "arpeggio", inOrder: true, bass: pedal() };
    if (card === BUILD) return { notes: bi ? spot.b.pitches : spot.a.pitches, style: "strum", inOrder: false };
    if (card === WHY || card === PATTERNS) return { notes: lineOrder.map((j: number) => spotPitches[j]), style: "arpeggio", inOrder: true, bass: pedal() };
    if (card === CHORDS) return { notes: both, style: "arpeggio", inOrder: true, bass: low(bass.pc) };
    if (onExplore) return { notes: both, style: "arpeggio", inOrder: true, bass: low(ec.pc) };
    return { notes: both, style: "arpeggio", inOrder: true };
  };
  const playShown = (): void => {
    if (playing) { stopAll(); setPlaying(false); return; }
    setPlaying(true);
    const ph = phrase();
    void playPhrase({ ...ph, onNote: pop }).then(() => setPlaying(false));
  };
  useEffect(() => { stopAll(); setPlaying(false); }, [card, beat, keyId, show, exSet, exScale, exPairI, exOver]);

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

  // ---- The words ---------------------------------------------------------------------------------------------------------------
  const keyPip = (): ReactNode => <Pip label={I} fill={INK} />;
  // A note or interval of the pair, as a circle in its triad's colour.
  const cp = (p: Pair, pitch: number, lb?: string): ReactNode => { const w = p.a.pcs.includes(pitch % 12) ? 0 : 1; return <Pip label={lb ?? nameIn(p, pitch)} fill={COLOR[w]} />; };
  const join = (ns: ReactNode[], sep = " "): ReactNode => ns.map((n: ReactNode, i: number) => <span key={i}>{i > 0 ? sep : ""}{n}</span>);
  const notesOf = (p: Pair, g: TGrip): ReactNode => join(g.pitches.map((x: number) => cp(p, x)));
  const triadNotes = (p: Pair, which: number): ReactNode => { const t = which ? p.b : p.a; return join(t.pcs.map((pc: number, j: number) => <Pip key={j} label={t.notes[j]} fill={COLOR[which]} />)); };
  const nameNode = (p: Pair, which: number): ReactNode => <span style={{ color: COLOR[which], whiteSpace: "nowrap" }}>{chordify(triadName(p, which))}</span>;
  const tName = (p: Pair, which: number): ReactNode => { const t = which ? p.b : p.a; return <><Pip label={t.name} fill={COLOR[which]} /> {QNAME[t.q]}</>; };
  // A triad's notes as intervals over a bass, named as tensions of the chord (`table`), each in its triad's colour.
  const ivRow = (p: Pair, which: number, table: string, bpc: number): ReactNode => { const t = which ? p.b : p.a; return join(t.pcs.map((pc: number, j: number) => <Pip key={j} label={ivOver(table, bpc, pc)} fill={COLOR[which]} />)); };
  const inkIv = (lb: string): ReactNode => <Pip label={lb} fill={INK} />;
  const scaleNotes = (p: Pair, from: number): ReactNode => join(hexScale(p, from).pcs.map((pc: number) => cp(p, pc)));
  // A pair over a chord's bass note: the six notes as its tensions, and the scale they come from with the notes they leave out.
  const overText = (p: Pair, o: Over): ReactNode => {
    const c = overChord(k, o, p);
    return <><span style={{ whiteSpace: "nowrap" }}>Over {inkIv(c.name)}:</span> {ivRow(p, 0, o.labels, c.pc)} and {ivRow(p, 1, o.labels, c.pc)}. Play it over {overScale(p, o)}.</>;
  };
  // A chord and the scale the pair makes over it, with the notes it leaves out.
  const overScale = (p: Pair, o: Over): ReactNode => {
    const c = overChord(k, o, p);
    const miss = c.missing.length ? <>{o.scaleName} without the {join(c.missing.map((m: string) => inkIv(m)), " or ")}</> : <>the {o.scaleName} scale, all six notes</>;
    return <><span style={{ whiteSpace: "nowrap" }}>{chordify(c.chord)}:</span> {miss}</>;
  };

  type Say = { text: ReactNode };
  // A triad of the part's pair as intervals over the key's root, in its colour; the notes of the scale it leaves out, in ink.
  const homeIv = (which: number): ReactNode => ivRow(P, which, PART.labels, k.pc);
  const inks = (lbs: string[], sep = " "): ReactNode => join(lbs.map((lb: string) => inkIv(lb)), sep);
  // The part's own words. Why and Build are written for each part; Shapes may replace its first three beats; Chords may lead into a beat
  // (`intro`) or close it (`outro`) around the generic sentence (the pair over the bass, and the scale it makes there).
  interface Words { why: ReactNode[]; build: ReactNode[]; shapes?: (i: number, both: ReactNode) => ReactNode | null; intro: (i: number) => ReactNode; outro: (i: number) => ReactNode }
  const WORDS: Record<string, () => Words> = {
    basics: () => ({
      why: [
        <>Run {keyPip()} Dorian up the neck and it sounds like what it is: a scale, seven notes, one step after another.</>,
        <>Now leave out its {inkIv("2")} and play the rest as two chords, {nameNode(P, 0)} then {nameNode(P, 1)}. The line leaps instead of stepping and every note belongs to a chord, so it sounds like a melody. That is a triad pair.</>,
      ],
      build: [
        <>Start with {tName(P, 0)} on the top three strings: {triadNotes(P, 0)}.</>,
        <>The same shape two frets up is {tName(P, 1)}: {triadNotes(P, 1)}. Not one note in common with {nameNode(P, 0)}.</>,
        <>Together they make a six-note scale, {scaleNotes(P, k.pc)}: {keyPip()} Dorian without its {inkIv("2")}. You built it from two chords, so every note belongs to one of them.</>,
      ],
      intro: (i: number) => (i === 0 ? <>Keep the shapes and change the bass. </> : CHS[i - 1][1].semis === CHS[i][1].semis ? <>Same bass, another chord. </> : null),
      outro: (i: number) => (i === CHS.length - 1 ? <> Same six notes, {CHS.length} chords.</> : null),
    }),
    sharp11: () => ({
      why: [
        <>Run {keyPip()} Lydian up the neck: a major scale with its 4th raised, the {inkIv("\u266f11")}. Seven notes, one step after another, and it sounds like a scale.</>,
        <>Now leave out its {inkIv("7")} and play the rest as two chords, {nameNode(P, 0)} then {nameNode(P, 1)}: the chord itself, then the major triad a whole step above it, {homeIv(1)}. Those three are the bright sound of a {"\u266f"}11 chord.</>,
      ],
      build: [
        <>Start with {tName(P, 0)} on the top three strings: {triadNotes(P, 0)}. It is the chord: {homeIv(0)}.</>,
        <>The same shape two frets up is {tName(P, 1)}: {triadNotes(P, 1)}. Over {keyPip()} it is {homeIv(1)}, with not one note in common with {nameNode(P, 0)}.</>,
        <>Together they make {scaleNotes(P, k.pc)}: {keyPip()} Lydian without its {inkIv("7")}. With no 7 in it, the pair fits a major 7 chord and a dominant 7 alike.</>,
      ],
      intro: (i: number) => [<>The pair you built, over a major 7 chord. </>, <>The major 7 has a second pair, {nameNode(CHP[1], 0)} + {nameNode(CHP[1], 1)}: the minor triads on its 13 and 7, so the line has the 7 in it. </>, <>Back to the pair you built, now over a dominant chord: it has no 7 in it, so nothing clashes with the {"\u266d"}7. </>, <>To put the {"\u266d"}7 in the line, keep {nameNode(CHP[3], 0)} and swap the upper triad for {nameNode(CHP[3], 1)}, the augmented triad on the {"\u266d"}7. </>][i] ?? null,
      outro: () => null,
    }),
    altered: () => ({
      why: [
        <>Run {keyPip()} altered up the neck: the root, the {inks(["3", "\u266d7"], " and ")}, and every tension a dominant can bend, {inks(["\u266d9", "\u266f9", "\u266d5", "\u266d13"])}. Seven notes, one step after another.</>,
        <>Now leave out its {inkIv("3")} and play the rest as two chords, {nameNode(P, 0)} then {nameNode(P, 1)}: two major triads a whole step apart, the same shape as part 2{"\u2019"}s pair. Over {keyPip()} every note but the root is tension.</>,
      ],
      build: [
        <>Start with {tName(P, 0)} on the top three strings: {triadNotes(P, 0)}. Over {keyPip()}: {homeIv(0)}.</>,
        <>The same shape two frets up is {tName(P, 1)}: {triadNotes(P, 1)}. Over {keyPip()}: {homeIv(1)}.</>,
        <>Together they make {scaleNotes(P, k.pc)}: {keyPip()} altered without its {inkIv("3")}. Leave the 3 to the chord and let the line play the tension.</>,
      ],
      intro: (i: number) => [<>The pair you built, over the altered chord. </>, <>Move the bass a tritone, to the tritone substitute: it shares the 3 and 7, and the same six notes are part 2{"\u2019"}s {"\u266f"}11 sound. </>, <>To keep the 3 in the line, keep {nameNode(CHP[2], 1)} and swap the other triad for {nameNode(CHP[2], 0)}, the augmented triad on the 3. </>, <>Or two minor triads, {nameNode(CHP[3], 0)} + {nameNode(CHP[3], 1)}, on the {"\u266d"}9 and the {"\u266f"}9: every note is tension and the bass keeps the root. </>][i] ?? null,
      outro: () => null,
    }),
    diminished: () => ({
      why: [
        <>Run {keyPip()} half-whole diminished up the neck: a half step, then a whole step, over and over. Eight notes, and it still sounds like a scale.</>,
        <>Now leave out its {inks(["\u266f9", "13"], " and ")} and play the rest as two chords, {nameNode(P, 0)} then {nameNode(P, 1)}: two major triads a tritone apart, the chord and {homeIv(1)} above it.</>,
      ],
      build: [
        <>Start with {tName(P, 0)} on the top three strings: {triadNotes(P, 0)}, the chord: {homeIv(0)}.</>,
        <>A tritone up is {tName(P, 1)}: {triadNotes(P, 1)}. Over {keyPip()} it is {homeIv(1)}, the sound of a 7({"\u266d"}9) chord.</>,
        <>Together they make {scaleNotes(P, k.pc)}: {keyPip()} half-whole diminished without its {inks(["\u266f9", "13"], " or ")}.</>,
      ],
      intro: (i: number) => [<>The pair you built, over its dominant chord. </>, <>The scale repeats every minor 3rd, so move the bass up three frets and the same pair fits again. </>, <>Another minor 3rd: now the two triads have swapped jobs. </>, <>And once more. </>, <>The scale has a second pair a minor 3rd up, {nameNode(CHP[4], 0)} + {nameNode(CHP[4], 1)}: with the first it covers all eight notes. </>][i] ?? null,
      outro: (i: number) => (i === 3 ? <> Four chords, one pair.</> : null),
    }),
    "whole-tone": () => ({
      why: [
        <>Run {keyPip()} whole tone up the neck: whole steps only. Six notes, each the same distance from the next.</>,
        <>Take every other note and you have two augmented triads, {nameNode(P, 0)} and {nameNode(P, 1)}: {homeIv(0)} and {homeIv(1)}. This pair is the whole scale; nothing is left out.</>,
      ],
      build: [
        <>Start with {tName(P, 0)} on the top three strings: {triadNotes(P, 0)}. Its notes are a major 3rd apart all the way round.</>,
        <>A whole step away is {tName(P, 1)}: {triadNotes(P, 1)}. Over {keyPip()}: {homeIv(1)}.</>,
        <>Together they make {scaleNotes(P, k.pc)}: all of {keyPip()} whole tone.</>,
      ],
      shapes: (i: number, both: ReactNode) => [<>An augmented triad has one shape in every inversion: {both}.</>, <>Four frets up, the same shapes again, each note moved up to the next in its triad: {both}.</>, <>And four more: {both}. Learn one shape and you know them all.</>][i] ?? null,
      intro: (i: number) => [<>The pair you built, over its dominant chord. </>, <>The scale repeats every whole step, so every note of it can be the root. </>][i] ?? null,
      outro: (i: number) => (i === CHS.length - 1 ? <> Six chords, one pair.</> : null),
    }),
  };
  const W: Words = WORDS[PART.id]();
  const whySay: Say[] = W.why.map((t: ReactNode) => ({ text: t }));
  const buildSay: Say[] = W.build.map((t: ReactNode) => ({ text: t }));
  // Two grips are one shape when they are the same inversion with every note the same number of frets away.
  const FRETS = ["", "one fret", "two frets", "three frets", "four frets", "five frets", "six frets", "seven frets", "eight frets", "nine frets", "ten frets", "eleven frets"];
  const apart = (s: Spot): string | null => { const d = s.b.frets[0] - s.a.frets[0]; return s.a.inv === s.b.inv && s.b.frets.every((f: number, j: number) => f - s.a.frets[j] === d) && d !== 0 ? FRETS[Math.abs(d)] : null; };
  const shapesSay = (i: number): Say => {
    const s = shapeAt(i);
    const both = <>{notesOf(P, s.a)} and {notesOf(P, s.b)}</>;
    const own = W.shapes ? W.shapes(i, both) : null;
    const gap = apart(s);
    const lead = own ? own
      : i === 0 ? (gap ? <>Both triads in {INV_NAMES[s.a.inv].toLowerCase()}: {both}, one shape {gap} apart.</> : <>{nameNode(P, 0)} in {INV_NAMES[s.a.inv].toLowerCase()} and the {nameNode(P, 1)} shape nearest it: {both}.</>)
      : i === 1 ? (gap ? <>Up the neck, the next inversion of each: {both}. Still one shape, {gap} apart.</> : <>Up the neck, the next shape of each: {both}.</>)
      : i === 2 ? <>And the next: {both}. Three shapes, then they repeat an octave up.</>
      : i === 3 ? <>They don’t have to move together. Keep {nameNode(P, 0)} as {notesOf(P, s.a)} and take the other {nameNode(P, 1)} shape beside it, {notesOf(P, s.b)}: all six notes in one hand position.</>
      : i === 4 ? <>Now down a string set, in the same part of the neck: on the D, G and B strings the pair is {both}. The B string changes the shapes.</>
      : i === 5 ? <>On the A, D and G strings: {both}. From here down the strings are all a 4th apart, so the shapes stay the same.</>
      : <>And on the low E, A and D strings: {both}. Every string set has all three inversions; Explore walks them all.</>;
    return { text: lead };
  };
  const lineNotes = (o: number[]): ReactNode => join(o.map((j: number) => cp(P, spotPitches[j])));
  const climbNotes: ReactNode = join(climb.flatMap((g: TGrip) => g.pitches).map((x: number) => cp(P, x)));
  const linesSay: Say[] = [
    { text: <>Over an {keyPip()} pedal: up one triad, then up the other, {lineNotes(LINE_ORDERS[0])}.</> },
    { text: <>Up one, then down the other, {lineNotes(LINE_ORDERS[1])}: the line turns at the top instead of jumping back.</> },
    { text: <>Down one, then up the other, {lineNotes(LINE_ORDERS[2])}: the turn comes at the bottom.</> },
    { text: <>One note from each in turn, {lineNotes(LINE_ORDERS[3])}: the six as a scale, every step changing chord.</> },
    { text: <>In fours: play four notes, then start again one note higher, {lineNotes(LINE_ORDERS[4])}.</> },
    { text: <>Climb one position, a triad at a time: {climbNotes}. Run every pattern through every shape on the neck.</> },
  ];
  // Chords: a pair over a chord each beat, with the part's words leading in or closing.
  const chordsSay = (i: number): Say => ({ text: <>{W.intro(i)}{overText(CHP[i], CHS[i][1])}{W.outro(i)}</> });
  // Explore: a pair, what kind it is, and one of the chords it works over. The pair is named on its chip and the intervals are on the board.
  const exploreSay = (u: PairUse, j: number): Say => { const p = pairUse(k, u); return { text: <>{u.say[0].toUpperCase() + u.say.slice(1)}. Over {overScale(p, u.over[j])}.</> }; };
  const SCRIPT: { head: string; beats: Say[] }[] = [
    { head: PT.why, beats: whySay },
    { head: "Build a scale.", beats: buildSay },
    { head: "Up the neck.", beats: Array.from({ length: COUNTS[SHAPES] }, (_: unknown, i: number) => shapesSay(i)) },
    { head: `Patterns over ${flat(keyId)}.`, beats: linesSay },
    { head: PT.chords, beats: CHS.map((_: [PairUse, Over], i: number) => chordsSay(i)) },
    { head: EX_USES.length > 1 ? "Pick a pair." : "Over each chord.", beats: [exploreSay(EU, Math.min(exOver, EU.over.length - 1))] },
  ];
  const sc = SCRIPT[card];
  const cb: Say = sc.beats[Math.min(bi, sc.beats.length - 1)];

  const sharePng = (): void => {
    const svg = document.getElementById("drop-board") as SVGSVGElement | null;
    if (!svg) return;
    void shareBoard({ svg, title: name, subtitle: onExplore ? ec.chord : nameSub, fileName: `${asciiName(name.replace(" + ", "-and-"))}.png` });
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
    <div role="img" aria-label={`Part ${bi + 1} of ${nBeats}`} style={{ display: "flex", gap: 5, height: 8, alignItems: "center", backgroundColor: PAGE }}>
      {Array.from({ length: nBeats }, (_: unknown, i: number) => <span key={i} style={{ width: i === bi ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i <= bi ? TEAL : LINE, transition: "width 220ms ease, background-color 220ms ease" }} />)}
    </div>
  ) : <div style={{ height: 8 }} />;
  const iconBtn = (id: string, lb: string, onClick: () => void, children: ReactNode, extra?: CSSProperties): ReactNode => (
    <button type="button" className="drop-icon" id={id} aria-label={lb} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 32, minWidth: 32, padding: 0, margin: 0, flex: "0 0 auto", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", color: INK, backgroundColor: PAGE, ...extra }}>{children}</button>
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
        <button key={v} type="button" role="radio" aria-checked={show === v} onClick={() => setShow(v)} style={{ height: 14, padding: "0 7px", border: 0, borderRadius: 0, boxShadow: "none", cursor: "pointer", fontFamily: SANS, fontSize: 9.5, fontWeight: 600, lineHeight: "14px", color: show === v ? PAGE : INK, backgroundColor: show === v ? INK : PAGE, transition: "background-color 200ms ease, color 200ms ease" }}>{lb}</button>
      ))}
    </div>
  );
  // A new pair or string set keeps the place on the neck: the spot nearest to where the board was. A new chord keeps the board as it is.
  const pickPair = (i: number): void => {
    setExPos(nearestSpot(allSpots(pairUse(k, EX_USES[i]), exSet), [...spot.a.frets, ...spot.b.frets]));
    setExPairI(i);
    setExOver(0);
  };
  const pickSet = (s: number): void => {
    setExScale(false);
    // Stay where you are: the same string set keeps its spot, another goes to the one nearest it.
    setExPos(s === exSet ? exPi : nearestSpot(allSpots(exP, s), [...spot.a.frets, ...spot.b.frets]));
    setExSet(s);
  };
  return (
    <div ref={rootRef} id="drop-root" style={{ backgroundColor: PAGE, color: INK, colorScheme: "only light", minHeight: "100vh", width: "100%", padding: "12px 16px 16px", fontFamily: SANS, boxSizing: "border-box" }}>
      <style>{css}</style>
      <div style={{ maxWidth: 640, margin: "0 auto", backgroundColor: PAGE, color: INK, display: "flex", flexDirection: "column", gap: 8 }}>
        <StickyHeader>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, backgroundColor: PAGE }}>
          <h1 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.5px", color: INK, backgroundColor: PAGE, margin: 0 }}>{SERIES ? SERIES.title : "Triad Pairs"}{SERIES ? " " : null}{SERIES ? <span style={{ fontFamily: SANS, fontSize: 12.5, letterSpacing: 0, color: INK2, marginLeft: 3 }}>{`Part ${SERIES.part}`}</span> : null}</h1>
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
        {/* Every beat of the current step is laid out invisibly in the same cell, so the card is as tall as the step's longest beat and the board never moves between beats. */}
        <div className="drop-card" style={{ position: "relative", overflow: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", backgroundColor: PAGE }}>
          <div key={`card${card}-${bi}`} style={{ gridArea: "1 / 1", alignSelf: "start", display: "flex", flexDirection: "column", gap: 4, animation: `${dir > 0 ? "drop-r" : "drop-l"} 340ms ${EASE} both`, backgroundColor: PAGE }}>
            {beatDots}{head(sc.head)}{line(cb.text)}
          </div>
          {(onExplore ? EX_USES.flatMap((u: PairUse) => u.over.map((_: Over, j: number) => exploreSay(u, j))) : sc.beats).map((b: Say, i: number) => <div key={`h${card}-${i}`} aria-hidden="true" style={{ gridArea: "1 / 1", alignSelf: "start", visibility: "hidden", display: "flex", flexDirection: "column", gap: 4 }}>{beatDots}{head(sc.head)}{line(b.text)}</div>)}
        </div>

        {onExplore ? (
          <div id="drop-uses" style={{ display: "flex", flexDirection: "column", gap: 5, backgroundColor: PAGE }}>
            {EX_USES.length > 1 ? (
            <div role="radiogroup" aria-label="Pair" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5, backgroundColor: PAGE }}>
              {EX_USES.map((u: PairUse, i: number) => {
                const p = pairUse(k, u);
                const on = i === exPairI;
                return (
                  <button key={u.id} type="button" role="radio" data-pair={u.id} aria-checked={on} aria-label={`${spokenName(triadName(p, 0))} and ${spokenName(triadName(p, 1))}`} onClick={() => pickPair(i)}
                    style={{ minWidth: 0, height: 32, padding: "0 4px", border: `1px solid ${on ? INK : LINE_UI}`, borderRadius: 9, cursor: "pointer", fontFamily: REALBOOK, fontSize: 17, lineHeight: "30px", whiteSpace: "nowrap", overflow: "hidden", color: INK, backgroundColor: on ? "#f3ecea" : PAGE, boxShadow: on ? `inset 0 0 0 1px ${INK}` : "none", boxSizing: "border-box", transition: "background-color 200ms ease" }}>
                    <span style={{ color: BLUE }}>{titleNodes(triadName(p, 0), 1)}</span><span style={{ fontFamily: SANS, fontSize: 13, color: INK2, margin: "0 0.15em" }}>+</span><span style={{ color: ORANGE }}>{titleNodes(triadName(p, 1), 1)}</span>
                  </button>
                );
              })}
            </div>
            ) : null}
            <div role="radiogroup" aria-label="Chord" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: `repeat(${EX_ROWS}, 32px)`, gap: 5, backgroundColor: PAGE }}>
              {EU.over.map((o: Over, j: number) => {
                const on = j === Math.min(exOver, EU.over.length - 1);
                const ch = overChord(k, o, exP).chord;
                return (
                  <button key={j} type="button" role="radio" data-over={j} aria-checked={on} aria-label={spokenName(ch)} onClick={() => setExOver(j)}
                    style={{ minWidth: 0, height: 32, padding: "0 2px", border: `1px solid ${on ? INK : LINE_UI}`, borderRadius: 9, cursor: "pointer", fontFamily: REALBOOK, fontSize: 17, lineHeight: "30px", whiteSpace: "nowrap", overflow: "hidden", color: on ? PAGE : INK, backgroundColor: on ? INK : PAGE, boxSizing: "border-box", transition: "background-color 200ms ease, color 200ms ease" }}>
                    {titleNodes(ch, 1)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
        <div style={{ height: 36, display: "flex", alignItems: "center", gap: 6, backgroundColor: PAGE }}>
          {onExplore ? (
            <div id="drop-sets" style={{ minWidth: 0, flex: 1, backgroundColor: PAGE }}>
              <Tabs label="Strings" options={[{ value: "scale", label: SCALE_TAB }, ...SET_TABS.map((lb: string, i: number) => ({ value: String(i), label: lb }))]} value={exScale ? "scale" : String(exSet)} onChange={(x: string) => { if (x === "scale") setExScale(true); else pickSet(Number(x)); }} size={12} height={36} />
            </div>
          ) : <div style={{ flex: 1 }} />}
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

        {onExplore ? null : <div id="drop-name" aria-live="polite" style={{ position: "relative", display: "flex", justifyContent: "center", minHeight: 61, padding: "14px 36px 0", boxSizing: "border-box", backgroundColor: PAGE, textAlign: "center" }}>
          <div style={{ minWidth: 0, backgroundColor: PAGE }}>
            <div id="drop-name-title" aria-label={spokenName(name)} style={{ fontFamily: REALBOOK, fontSize: 32, fontWeight: 400, lineHeight: "34px", letterSpacing: 0, color: INK, backgroundColor: PAGE, height: 34, whiteSpace: "nowrap" }}>
              {plain ? <span>{plainName}</span> : null}
              {showA ? <span data-triad="0" style={{ color: BLUE }}>{titleNodes(nameA, 1)}</span> : null}
              {showA && showB ? <span style={{ fontFamily: SANS, fontSize: 24, color: INK2, margin: "0 0.35em", position: "relative", top: -2 }}>+</span> : null}
              {showB ? <span data-triad="1" style={{ color: ORANGE }}>{titleNodes(nameB, 1)}</span> : null}
            </div>
            {<div id="drop-name-sub" style={{ marginTop: 2, fontFamily: SANS, fontSize: 13, fontWeight: 400, lineHeight: "16px", minHeight: 16, color: INK2, backgroundColor: PAGE }}>{chordify(nameSub)}</div>}
          </div>
          {iconBtn("drop-share-quick", "Share this diagram as an image", sharePng, (
            <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" style={{ display: "block" }}>
              <path d="M9 11.5 V2.5 M5.8 5.5 L9 2.3 L12.2 5.5 M3.5 9 V14.5 H14.5 V9" fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: INK }} />
            </svg>
          ), { position: "absolute", right: 0, top: 9, width: 32 })}
        </div>}

        <div style={{ position: "relative", backgroundColor: PAGE }}>
          <Board voices={voices} wl={wl} lefty={lefty} onPlay={playDot} />
          {(onExplore ? [-1, 1] : []).map((d: number) => {
            const ok = canPos(d);
            const onLeft = lefty ? d > 0 : d < 0;
            return (
              <button key={d} type="button" className="drop-arrow" aria-label={d < 0 ? "Previous shapes, down the neck" : "Next shapes, up the neck"} disabled={!ok} onClick={() => stepPos(d)} style={{ position: "absolute", top: "calc(45.5% - 28px)", height: 56, width: 36, borderRadius: 8, [onLeft ? "left" : "right"]: -16, display: "flex", alignItems: "center", justifyContent: onLeft ? "flex-start" : "flex-end", padding: "0 3px", border: 0, boxShadow: "none", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.22, transition: "opacity 200ms ease", color: INK, backgroundColor: "transparent" }}>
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
          {card === TOTAL - 1 && bi === nBeats - 1 && NEXT ? (
            <a id="drop-next-part" className="drop-btn drop-btn-primary" href={SITE_ROOT + NEXT.href} aria-label={`Next lesson: part ${NEXT.part}, ${NEXT.title}`} style={{ ...btn(true, false), height: 44, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", boxSizing: "border-box" }}>{"Next lesson →"}</a>
          ) : (
            <button type="button" className="drop-btn drop-btn-primary" style={{ ...btn(true, false), height: 44, fontSize: 15 }} onClick={next}>{card === TOTAL - 1 ? "Start over" : "Continue →"}</button>
          )}
        </div>
      </div>
      {tut ? <Tutorial steps={TUT_STEPS} onStep={(st: TutStep): boolean => { const at = st.at ?? [0, 0]; const wantOpen = st.settings === true; const moved = at[0] !== cardRef.current || at[1] !== beatRef.current || wantOpen !== openRef.current; go(at[0], at[1]); setOpen(wantOpen); return moved; }} onClose={endTutorial} /> : null}
    </div>
  );
}
export default App;
