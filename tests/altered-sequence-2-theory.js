// Altered sequence 2 theory (no browser): the cell is notes 8 to 13 of the first altered lick (♯9 ♭7 ♯9 R ♭13 ♭5, counted in A altered:
// down a 4th, back up, down a 3rd, a 3rd and a step), each cell starting a 4th below the last; in root position the first cell is the first
// lick's own frets; every shape starts one scale note higher, sits in one hand position with each pitch in one place, and Sequence B (one
// step lower) fits each position as it is.
const esbuild = require('esbuild'), path = require('path');
const load = (f) => {
  const out = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, f)], bundle: true, format: 'cjs', write: false });
  const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
  return m.exports;
};
const T = load('../src/shared/lick/theory.ts');
const L = load('../src/lessons/altered-sequence-2/lick.ts');
const FIRST = load('../src/lessons/altered-lick/lick.ts');
const S0 = [40, 45, 50, 55, 59, 64];
let fails = 0; const F = s => { fails++; if (fails < 40) console.log('FAIL', s); };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) F(w + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const notes = L.LICK.notes, chord = L.LICK.chords[0];
const sc = [...T.ALTERED].sort((a, b) => a - b);
const deg = m => { const r = m - 69, o = Math.floor(r / 12), d = sc.indexOf(T.pc(r)); if (d < 0) F(`${m} is outside A altered`); return o * 7 + d; };
const iv = m => T.ivOf(chord, m);
const where = sp => sp.map(x => `${6 - x.s}:${x.f}`);

// 1. The cell is notes 8 to 13 of the first lick, pitch for pitch.
const first = FIRST.LICK.notes.slice(7, 13).map(n => n.midi);
eq(notes.slice(0, 6).map(n => n.midi), first, 'cell 1 is notes 8 to 13 of the first altered lick');
eq(first.map(iv).join(' '), '♯9 ♭7 ♯9 R ♭13 ♭5', 'which are ♯9 ♭7 ♯9 R ♭13 ♭5');

// 2. Every cell is the same moves in scale steps, and each starts a 4th (three steps) below the last, on the note the last one leapt to.
eq(notes.length, 24, 'four cells of six');
for (let k = 0; k < 4; k++) {
  const d = notes.slice(6 * k, 6 * k + 6).map(n => deg(n.midi));
  eq(d.map(x => x - d[0]), L.CELL, `cell ${k + 1} is the cell`);
  if (k > 0) eq(d[0] - deg(notes[6 * k - 6].midi), -3, `cell ${k + 1} starts a 4th below cell ${k}`);
  if (k > 0) eq(notes[6 * k].midi, notes[6 * k - 5].midi, `cell ${k + 1} starts on the note cell ${k} leapt to`);
}
eq(notes.filter((_, i) => i % 6 === 0).map(n => iv(n.midi)).join(' '), '♯9 ♭7 3 R', 'the starts');
// Notes 3 to 5 of each cell are a triad of the scale, from the top.
const TRI = ['F', 'C-', 'G°', 'D♭+'];
const NM = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
for (let k = 0; k < 4; k++) {
  const [a, b, c] = notes.slice(6 * k + 2, 6 * k + 5).map(n => n.midi);
  const kind = { '4,3': '', '3,4': '-', '3,3': '°', '4,4': '+' }[`${b - c},${a - b}`] ?? '?';
  eq(NM[T.pc(c)] + kind, TRI[k], `cell ${k + 1}'s triad`);
}

// 3. Rhythm: each of the four ways keeps the notes in order with no overlap, the cells in step, and ends at bar 2's end.
for (const r of L.RHYTHMS) {
  const ns = L.lickFor(r.id).notes;
  eq(ns.map(n => n.midi), notes.map(n => n.midi), `rhythm ${r.id}: same notes`);
  ns.forEach((n, i) => { if (i > 0 && ns[i - 1].at + ns[i - 1].len > n.at + 1e-9) F(`rhythm ${r.id}: note ${i} overlaps`); });
  eq(ns[0].at, 0, `rhythm ${r.id}: starts on the downbeat`);
  eq(Math.round((ns[23].at + ns[23].len) * 1000) / 1000, 32, `rhythm ${r.id}: two bars`);
}
eq(L.lickFor('q').notes.filter((_, i) => i % 6 === 0).map(n => n.at), [0, 8, 16, 24], 'quarter + 5: a cell every half bar');
eq(L.lickFor('f').notes.filter((_, i) => i % 6 === 0).map(n => n.at), [0, 8, 16, 24], '16th, rest, five, rest: a cell every half bar');
eq(L.GROUPS, [[0, 6], [6, 12], [12, 18], [18, 24]], 'one piece per cell');

// 4. The shapes: root position first, each a scale note higher, all six strings, one place per pitch, at most three notes a string.
const shapes = T.shapesFor(L.LICK, L.SHAPES);
const lower = T.shapesFor(L.LICK, L.LOWER);
eq(L.HOME, 0, 'the lesson teaches Shape 1, root position');
eq(where(shapes[0].spots).slice(0, 6), FIRST.SOURCE.slice(7, 13).map(([s, f]) => `${s}:${f}`), 'root position plays cell 1 on the first lick\'s frets');
eq(`${6 - shapes[0].spots[23].s}:${shapes[0].spots[23].f}`, '6:8', 'and ends on the ♯9 at string 6 fret 8');
eq(shapes.map(s => `${s.lo}-${s.hi}`).join(' '), '4-8 6-10 8-12 9-13 11-15 13-17 14-18', 'frets of the shapes');
eq(shapes.map(s => iv(S0[s.spots[0].s] + s.spots[0].f)).join(' '), '♯9 3 ♭5 ♭13 ♭7 R ♭9', 'each shape starts a scale note higher');
const per = sp => Math.max(...[0, 1, 2, 3, 4, 5].map(st => new Set(sp.filter(x => x.s === st).map(x => x.f)).size));
const one = (sp, w) => { const mp = new Map(); sp.forEach(x => { const m = S0[x.s] + x.f, k = x.s + ':' + x.f; if (mp.has(m) && mp.get(m) !== k) F(`${w} plays ${m} in two places`); mp.set(m, k); }); };
shapes.forEach((sh, k) => {
  const want = T.transposeIn(L.LICK, sh.steps).map(m => m + sh.shift);
  sh.spots.forEach((x, i) => { if (S0[x.s] + x.f !== want[i]) F(`shape ${k + 1} note ${i + 1} moved`); });
  if (new Set(sh.spots.map(x => x.s)).size !== 6) F(`shape ${k + 1} is not on all six strings`);
  if (sh.hi - sh.lo + 1 > 5) F(`shape ${k + 1} spans ${sh.hi - sh.lo + 1} frets`);
  one(sh.spots, `shape ${k + 1}`);
  if (per(sh.spots) > 3) F(`shape ${k + 1} has four notes on a string`);
  if (k > 0 && per(T.scaleBox(chord, sh.lo, sh.hi)) > 3) F(`shape ${k + 1} scale box has four notes on a string`);
  // Sequence B: one step lower, inside the same frets.
  const lw = lower[k], wantB = T.transposeIn(L.LICK, sh.steps - 1).map(m => m + sh.shift);
  lw.spots.forEach((x, i) => { if (S0[x.s] + x.f !== wantB[i]) F(`Sequence B, shape ${k + 1} note ${i + 1} is not one step below`); });
  lw.spots.forEach((x, i) => { if (x.f < sh.lo || x.f > sh.hi) F(`Sequence B, shape ${k + 1} note ${i + 1} at fret ${x.f} is outside ${sh.lo}-${sh.hi}`); });
  one(lw.spots, `Sequence B, shape ${k + 1}`);
  if (per(lw.spots) > 3) F(`Sequence B, shape ${k + 1} has four notes on a string`);
});
// Root position: the ♭5 on string 3 fret 8, in both sequences.
for (const [nm, sp] of [['A', shapes[0].spots], ['B', lower[0].spots]]) eq(sp.filter(x => S0[x.s] + x.f === 63).map(x => `${6 - x.s}:${x.f}`).every(k => k === '3:8') && sp.some(x => S0[x.s] + x.f === 63), true, `root position, Sequence ${nm}: the ♭5 on string 3 fret 8`);
eq(lower[0].spots.filter((_, i) => i % 6 === 0).map(x => iv(S0[x.s] + x.f)).join(' '), '♭9 ♭13 ♯9 ♭7', 'Sequence B starts');
// Each Sequence B cell starts one scale step below Sequence A's.
lower[0].spots.filter((_, i) => i % 6 === 0).forEach((x, k) => eq(deg(S0[x.s] + x.f) - deg(notes[6 * k].midi), -1, `Sequence B cell ${k + 1} starts a step below A's`));

console.log(fails ? `${fails} failures` : 'altered sequence 2 theory: all checks pass');
process.exit(fails ? 1 : 0);
