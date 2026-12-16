// Guitar sound for the lessons: recorded notes, played through Web Audio.
// The shape follows how Oolimo.com does it: one recorded sample per pitch, nothing downloads or sounds until the first
// tap (browsers require a gesture), a note per tap, chords as staggered notes. The samples are the FluidR3_GM soundfont
// (Frank Wen, CC BY 3.0) as packaged by gleitz/midi-js-soundfonts, vendored in /sounds. If the sample files can't be
// fetched (for example the page was opened from file://), a synthesised pluck stands in so the page still makes sound.

type AC = AudioContext;

export type InstrumentId = "nylon" | "steel" | "jazz";
export const INSTRUMENTS: { id: InstrumentId; label: string; file: string }[] = [
  { id: "nylon", label: "Nylon acoustic", file: "acoustic_guitar_nylon" },
  { id: "steel", label: "Steel acoustic", file: "acoustic_guitar_steel" },
  { id: "jazz", label: "Jazz electric", file: "electric_guitar_jazz" },
];

let ctx: AC | null = null;
let bus: GainNode | null = null;
import { SITE_ROOT } from "./site-root";

let baseUrl = `${SITE_ROOT}sounds/`;
let instrument: InstrumentId = "nylon";
// Raw data URLs per instrument (parsed once from the soundfont file) and decoded buffers per instrument and pitch.
const fonts = new Map<InstrumentId, Promise<Map<string, string> | null>>();
const decoded = new Map<string, AudioBuffer>();
const pending = new Map<string, Promise<AudioBuffer>>();
// What is sounding or scheduled right now, so a phrase can be stopped part-way.
const active = new Set<{ src: AudioBufferSourceNode; g: GainNode }>();
let timers: number[] = [];
let resolvers: Array<() => void> = [];
let epoch = 0;

/** Where the /sounds folder is, relative to the lesson page. */
export function configureAudio(opts: { baseUrl: string }): void { baseUrl = opts.baseUrl.endsWith("/") ? opts.baseUrl : opts.baseUrl + "/"; }
export function setInstrument(id: InstrumentId): void { instrument = id; }
export function getInstrument(): InstrumentId { return instrument; }

// The context must be created or resumed inside a user gesture (iOS and Chrome both require it): every public
// function here is meant to be called from a click or tap handler.
function ensure(): AC | null {
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }
  const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return null;
  ctx = new Ctor();
  bus = ctx.createGain();
  bus.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  bus.connect(comp);
  comp.connect(ctx.destination);
  return ctx;
}

const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const noteName = (midi: number): string => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

function loadFont(id: InstrumentId): Promise<Map<string, string> | null> {
  let p = fonts.get(id);
  if (!p) {
    const file = INSTRUMENTS.find((i) => i.id === id)?.file ?? INSTRUMENTS[0].file;
    p = fetch(`${baseUrl}${file}-mp3.js`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((txt) => {
        const m = new Map<string, string>();
        const re = /"([A-G][b#]?\d)":\s*"(data:audio\/mp3;base64,[^"]+)"/g;
        let hit: RegExpExecArray | null;
        while ((hit = re.exec(txt)) !== null) m.set(hit[1], hit[2]);
        return m.size > 0 ? m : null;
      })
      .catch(() => null);
    fonts.set(id, p);
  }
  return p;
}

// --- Fallback: a synthesised pluck (Karplus-Strong), used only when the samples can't be loaded. ---
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function synth(c: AC, midi: number): AudioBuffer {
  const sr = c.sampleRate;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const N = Math.max(2, Math.round(sr / f));
  const len = Math.floor(sr * (midi < 48 ? 3.4 : midi < 64 ? 2.8 : 2.2));
  const y = new Float32Array(len);
  const rnd = mulberry32(midi * 7919);
  for (let i = 0; i < N; i++) y[i] = rnd() * 2 - 1;
  for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i > 0; i--) y[i] = 0.5 * (y[i] + y[i - 1]);
  const decay = midi < 52 ? 0.9985 : 0.997;
  for (let i = N + 1; i < len; i++) y[i] = decay * 0.5 * (y[i - N] + y[i - N - 1]);
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(y[i]));
  const g = peak > 0 ? 0.9 / peak : 1;
  const tail = Math.floor(sr * 0.25);
  for (let i = 0; i < len; i++) y[i] *= g * (i > len - tail ? (len - i) / tail : 1);
  const buf = c.createBuffer(1, len, sr);
  buf.copyToChannel(y, 0);
  return buf;
}

/** Make sure a pitch is decoded and ready (samples if available, else the synth). */
function buffer(c: AC, midi: number): Promise<AudioBuffer> {
  const key = `${instrument}:${midi}`;
  const have = decoded.get(key);
  if (have) return Promise.resolve(have);
  let p = pending.get(key);
  if (!p) {
    const inst = instrument;
    p = loadFont(inst)
      .then(async (font) => {
        const url = font?.get(noteName(midi));
        if (!url) return synth(c, midi);
        const raw = await (await fetch(url)).arrayBuffer();
        return await c.decodeAudioData(raw);
      })
      .catch(() => synth(c, midi))
      .then((b) => { decoded.set(key, b); pending.delete(key); return b; });
    pending.set(key, p);
  }
  return p;
}

function start(c: AC, b: AudioBuffer, at: number, vel: number, hold: number): void {
  if (!bus) return;
  const src = c.createBufferSource();
  src.buffer = b;
  const g = c.createGain();
  g.gain.setValueAtTime(vel, at);
  if (hold > 0) {
    g.gain.setValueAtTime(vel, at + hold);
    g.gain.exponentialRampToValueAtTime(0.001, at + hold + 0.4);
  }
  src.connect(g);
  g.connect(bus);
  src.start(at);
  const entry = { src, g };
  active.add(entry);
  src.onended = () => { active.delete(entry); };
}

// ---- Metronome ---------------------------------------------------------------------------------------------------------
// A short synthesised tick, higher on the downbeat, through its own gain so its volume can change while a line plays (0 is off).
// The volume is remembered.
const METRO_KEY = "agt-metronome-volume";
let metroVol = 0.5;
try { const saved = Number(window.localStorage.getItem(METRO_KEY)); if (window.localStorage.getItem(METRO_KEY) !== null && saved >= 0 && saved <= 1) metroVol = saved; } catch { /* private mode: the default stays */ }
let metroGain: GainNode | null = null;
const ticks = new Map<boolean, AudioBuffer>();
const metroLevel = (v: number): number => v * v * 1.2;
export function getMetronomeVolume(): number { return metroVol; }
export function setMetronomeVolume(v: number): void {
  metroVol = Math.max(0, Math.min(1, v));
  if (ctx && metroGain) metroGain.gain.setTargetAtTime(metroLevel(metroVol), ctx.currentTime, 0.02);
  try { window.localStorage.setItem(METRO_KEY, String(metroVol)); } catch { /* private mode: it lasts until the page closes */ }
}
function tick(c: AC, at: number, accent: boolean): void {
  if (!bus) return;
  if (!metroGain) { metroGain = c.createGain(); metroGain.gain.value = metroLevel(metroVol); metroGain.connect(bus); }
  let b = ticks.get(accent);
  if (!b) {
    const n = Math.floor(c.sampleRate * 0.05);
    b = c.createBuffer(1, n, c.sampleRate);
    const d = b.getChannelData(0);
    const f = accent ? 1760 : 1320;
    for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 90); }
    ticks.set(accent, b);
  }
  const src = c.createBufferSource();
  src.buffer = b;
  const g = c.createGain();
  g.gain.value = accent ? 1 : 0.6;
  src.connect(g);
  g.connect(metroGain);
  src.start(at);
  const entry = { src, g };
  active.add(entry);
  src.onended = () => { active.delete(entry); };
}

/** Stop everything that is playing or scheduled (a short fade, so there is no click) and wake anything waiting on a phrase. */
export function stopAll(): void {
  epoch++;
  timers.forEach((t: number) => window.clearTimeout(t));
  timers = [];
  if (ctx) {
    const now = ctx.currentTime;
    active.forEach(({ src, g }) => {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, 0.03);
        src.stop(now + 0.2);
      } catch { /* already stopped */ }
    });
  }
  active.clear();
  const r = resolvers;
  resolvers = [];
  r.forEach((fn: () => void) => fn());
}

/** Play one note now (the first tap on a pitch waits a moment for its sample to decode). `hold` seconds before the release; 0 lets it ring. */
export async function pluck(midi: number, vel = 0.75, hold = 0): Promise<void> {
  const c = ensure();
  if (!c) return;
  const b = await buffer(c, midi);
  start(c, b, c.currentTime + 0.01, vel, hold);
}

// How long the "Hear it" sound lasts. The label is how long one note really sounds: the hold plus the 0.4 s release (0.7 s, 0.95 s), or the whole 3.13 s recording. `hold` is how long a strummed chord (and the bass note under a phrase) rings before it is let go, then a 0.4 s
// release; 0 lets the recorded note ring out on its own. `step` is the time between the notes of an arpeggio.
export type LengthId = "short" | "medium" | "full";
export const LENGTHS: { id: LengthId; label: string; hold: number; step: number }[] = [
  { id: "short", label: "0.7 s", hold: 0.3, step: 0.13 },
  { id: "medium", label: "0.95 s", hold: 0.55, step: 0.2 },
  { id: "full", label: "3.1 s (full)", hold: 0, step: 0.26 },
];
const LENGTH_KEY = "agt-sound-length";
let length: LengthId = "medium";
try { const saved = window.localStorage.getItem(LENGTH_KEY); if (LENGTHS.some((l) => l.id === saved)) length = saved as LengthId; } catch { /* private mode: the default stays */ }
export function getLength(): LengthId { return length; }
export function setLength(id: LengthId): void {
  length = id;
  try { window.localStorage.setItem(LENGTH_KEY, id); } catch { /* private mode: it lasts until the page closes */ }
}
const lengthNow = (): { hold: number; step: number } => LENGTHS.find((l) => l.id === length) ?? LENGTHS[1];

/**
 * A phrase: an optional bass note that rings underneath, then the notes either one after another (arpeggio) or strummed
 * together low to high (`inOrder`: as given). Every sample is decoded first, so the timing between notes is exact once it starts.
 * Resolves when the phrase should have finished.
 */
export async function playPhrase(opts: { bass?: number; notes: number[]; style: "arpeggio" | "strum"; onNote?: (midi: number) => void; inOrder?: boolean }): Promise<void> {
  const c = ensure();
  if (!c) return;
  const { bass, notes, style, onNote } = opts;
  const mine = ++epoch;
  // An arpeggio goes low to high, unless `inOrder` asks for the notes as given (a line that turns around).
  const sorted = opts.inOrder ? [...notes] : [...notes].sort((a: number, b: number) => a - b);
  const all = bass === undefined ? sorted : [bass, ...sorted];
  const bufs = new Map<number, AudioBuffer>();
  await Promise.all(Array.from(new Set(all)).map(async (m: number) => { bufs.set(m, await buffer(c, m)); }));
  if (mine !== epoch) return; // stopped (or replaced) while the samples were decoding
  const t0 = c.currentTime + 0.03;
  let t = 0;
  if (bass !== undefined) { start(c, bufs.get(bass) as AudioBuffer, t0, 0.7, lengthNow().hold); t = 0.12; }
  const { hold, step } = lengthNow();
  const dur = style === "strum" ? 0.038 : step;
  sorted.forEach((m: number, i: number) => {
    const at = t + i * dur;
    start(c, bufs.get(m) as AudioBuffer, t0 + at, style === "strum" ? 0.7 : 0.8, style === "strum" ? hold : dur * 0.95);
    if (onNote) timers.push(window.setTimeout(() => onNote(m), Math.max(0, (t0 - c.currentTime + at) * 1000)));
  });
  await new Promise<void>((res: () => void) => {
    resolvers.push(res);
    timers.push(window.setTimeout(res, (t0 - c.currentTime + t + sorted.length * dur + (style === "strum" ? (hold > 0 ? hold + 0.4 : 1.4) : 0.5)) * 1000));
  });
}

// A line in rhythm: notes, bass notes and metronome clicks, timed in units (a 16th, say) from the start. `secPerUnit` is read as it plays,
// so a tempo change takes effect at once: events are scheduled a quarter second ahead, each at the tempo of the moment, and the timeline
// bends from the last scheduled event on. With `loopLen` (units) the line comes round again every that many units until stopAll(), and
// the promise resolves on stop; without it, a moment after the last note ends.
type LineEvent = { at: number; kind: "note" | "bass" | "click"; midi: number; len: number; i: number; accent: boolean };
export async function playLine(opts: { notes: { midi: number; at: number; dur: number }[]; bass?: { midi: number; at: number; dur: number }[]; clicks?: { at: number; accent: boolean }[]; secPerUnit: () => number; loopLen?: number; onNote?: (i: number) => void }): Promise<void> {
  const c = ensure();
  if (!c) return;
  const { notes, onNote } = opts;
  const bass = opts.bass ?? [];
  const mine = ++epoch;
  const bufs = new Map<number, AudioBuffer>();
  await Promise.all(Array.from(new Set([...notes, ...bass].map((n) => n.midi))).map(async (m: number) => { bufs.set(m, await buffer(c, m)); }));
  if (mine !== epoch) return;
  const evs: LineEvent[] = [
    ...bass.map((b): LineEvent => ({ at: b.at, kind: "bass", midi: b.midi, len: b.dur, i: -1, accent: false })),
    ...(opts.clicks ?? []).map((k): LineEvent => ({ at: k.at, kind: "click", midi: 0, len: 0, i: -1, accent: k.accent })),
    ...notes.map((n, i: number): LineEvent => ({ at: n.at, kind: "note", midi: n.midi, len: n.dur, i, accent: false })),
  ].sort((x: LineEvent, y: LineEvent) => x.at - y.at);
  const loopLen = opts.loopLen && opts.loopLen > 0 ? opts.loopLen : 0;
  const end = Math.max(0, ...notes.map((n) => n.at + n.dur), ...bass.map((b) => b.at + b.dur));
  // The timeline: unit position p0 sounds at audio time T0, at u seconds a unit.
  let p0 = 0;
  let T0 = c.currentTime + 0.05;
  let u = opts.secPerUnit();
  const timeOf = (p: number): number => T0 + (p - p0) * u;
  let pass = 0;
  let k = 0;
  await new Promise<void>((res: () => void) => {
    resolvers.push(res);
    const run = (): void => {
      if (mine !== epoch) return;
      const nu = opts.secPerUnit();
      if (nu !== u) {
        // Bend at the later of now and the last scheduled event, so nothing already scheduled moves.
        const pAt = Math.max(p0, p0 + (c.currentTime - T0) / u);
        T0 = timeOf(pAt);
        p0 = pAt;
        u = nu;
      }
      const horizon = c.currentTime + 0.25;
      for (;;) {
        if (k >= evs.length) {
          if (!loopLen) break;
          pass++;
          k = 0;
        }
        const e = evs[k];
        const p = e.at + pass * loopLen;
        const t = timeOf(p);
        if (t > horizon) break;
        if (e.kind === "click") tick(c, t, e.accent);
        else if (e.kind === "bass") start(c, bufs.get(e.midi) as AudioBuffer, t, 0.55, e.len * u);
        else {
          start(c, bufs.get(e.midi) as AudioBuffer, t, 0.8, e.len * u * 0.95);
          const i = e.i;
          if (onNote) timers.push(window.setTimeout(() => { if (mine === epoch) onNote(i); }, Math.max(0, (t - c.currentTime) * 1000)));
        }
        p0 = p;
        T0 = t;
        k++;
      }
      if (!loopLen && k >= evs.length && c.currentTime > timeOf(end) + 0.4) { res(); return; }
      timers.push(window.setTimeout(run, 50));
    };
    run();
  });
}
// A sustained low note under everything else. It is synthesised (the recorded notes die away) and kept out of
// `active`, so stopAll() for a phrase never silences it; only stopDrone() does.
let drone: { g: GainNode; oscs: OscillatorNode[]; freqs: number[] } | null = null;
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const DRONE_LEVEL = 0.16;

export function isDroneOn(): boolean { return drone !== null; }

/** Start the drone on a MIDI pitch, or move a running one to that pitch. */
export function startDrone(midi: number): void {
  const c = ensure();
  if (!c || !bus) return;
  const f = hz(midi);
  if (drone) {
    drone.oscs.forEach((o: OscillatorNode, i: number) => o.frequency.setTargetAtTime(f * drone!.freqs[i], c.currentTime, 0.08));
    return;
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(DRONE_LEVEL, c.currentTime + 0.6);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.connect(g);
  g.connect(bus);
  // Fundamental, a slightly detuned octave for body, and a quiet fifth above that so it reads on a phone speaker.
  const parts: Array<{ ratio: number; type: OscillatorType; level: number; detune: number }> = [
    { ratio: 1, type: "sine", level: 1, detune: 0 },
    { ratio: 2, type: "triangle", level: 0.5, detune: 4 },
    { ratio: 3, type: "sine", level: 0.12, detune: -3 },
  ];
  const oscs = parts.map((p) => {
    const o = c.createOscillator();
    o.type = p.type;
    o.frequency.value = f * p.ratio;
    o.detune.value = p.detune;
    const pg = c.createGain();
    pg.gain.value = p.level;
    o.connect(pg);
    pg.connect(lp);
    o.start();
    return o;
  });
  drone = { g, oscs, freqs: parts.map((p) => p.ratio) };
}

export function stopDrone(): void {
  if (!drone || !ctx) { drone = null; return; }
  const { g, oscs } = drone;
  drone = null;
  const now = ctx.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setTargetAtTime(0, now, 0.15);
  oscs.forEach((o: OscillatorNode) => { try { o.stop(now + 1); } catch { /* already stopped */ } });
}
