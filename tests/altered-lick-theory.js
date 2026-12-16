// Altered lick theory (no browser): the transcription reads as the source tab says (pitches, intervals, rhythm, ending on D); moving it
// through the scale keeps every note in A altered and reproduces the written-out transposition; every shape starts one scale note higher on
// string 3, stays on strings 4 to 1 in one hand position with no note moved an octave, and gives each pitch one place.
const esbuild = require('esbuild'), path = require('path');
const load = (f) => {
  const out = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, f)], bundle: true, format: 'cjs', write: false });
  const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
  return m.exports;
};
const T = load('../src/shared/lick/theory.ts');
const L = load('../src/lessons/altered-lick/lick.ts');
const S0 = [40, 45, 50, 55, 59, 64];
let fails = 0; const F = s => { fails++; if (fails < 40) console.log('FAIL', s); };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) F(w + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

// 1. What the line is, read off the source tab by hand.
const notes = L.LICK.notes;
eq(notes.map(n => NAMES[n.midi % 12] + (Math.floor(n.midi / 12) - 1)).join(' '),
  'C4 A3 B♭3 C4 D♭4 F4 A4 C5 G4 C5 A4 F4 E♭4 G4 F4 D♭4 C4 B♭3 A♭3 A3 E4 A3 D4', 'pitches');
eq(notes.map(n => T.ivOf(L.LICK.chords[n.chord], n.midi)).join(' '),
  '♯9 R ♭9 ♯9 3 ♭13 R ♯9 ♭7 ♯9 R ♭13 ♭5 ♭7 ♭13 3 ♯9 ♭9 ♭5 5 9 5 R', 'intervals over A7(alt), then D-7');
notes.forEach((n, i) => { if (i > 0 && notes[i - 1].at + notes[i - 1].len !== n.at) F(`note ${i} starts at ${n.at}, previous ends at ${notes[i - 1].at + notes[i - 1].len}`); });
eq(notes[notes.length - 1].at + notes[notes.length - 1].len, 28, 'the line ends on beat 4 of bar 2 (a quarter rest after)');
eq(notes.filter(n => n.chord === 0).length, 18, 'notes over A7(alt)');
notes.filter(n => n.chord === 0).forEach((n, i) => { if (!T.ALTERED.includes(T.pc(n.midi - 9))) F(`note ${i} is outside A altered`); });
eq(T.pc(notes[notes.length - 1].midi), 2, 'it ends on D, the root of D-7');

// 2. Moving through the scale: two notes down and an octave up gives the written-out transposition's A7(alt) bar, note for note.
const W = L.WRITTEN_UP.map(([s, f]) => S0[6 - s] + f);
eq(T.transposeIn(L.LICK, -2).slice(0, 18).map(m => m + 12), W.slice(0, 18), 'two notes down the scale is the written transposition');
// Every step keeps every A7(alt) note in the altered scale and every D-7 note in D minor, except the D-7 bar's first note, which stays a
// half step below the next.
const DMIN = [0, 2, 3, 5, 7, 8, 10];
for (let k = -7; k <= 7; k++) {
  const t = T.transposeIn(L.LICK, k);
  t.slice(0, 18).forEach((m, i) => { if (!T.ALTERED.includes(T.pc(m - 9))) F(`steps ${k} note ${i + 1} leaves the scale`); });
  t.slice(19).forEach((m, i) => { if (!DMIN.includes(T.pc(m - 2))) F(`steps ${k} note ${i + 20} leaves D minor`); });
  eq(t[19] - t[18], 1, `steps ${k} keeps the half-step approach into the D-7 bar`);
}
eq(T.transposeIn(L.LICK, 7), notes.map(n => n.midi + 12), 'seven steps is an octave');

// 3. The shapes.
const shapes = T.shapesFor(L.LICK, L.SHAPES);
eq(shapes.length, 7, 'seven shapes, one per scale note');
eq(shapes.map(s => s.steps), [0, 1, 2, 3, 4, 5, 6], 'shape n moves n - 1 notes');
eq(shapes[0].spots.map(x => `${6 - x.s}:${x.f}`), L.SOURCE.map(([s, f]) => `${s}:${f}`), 'shape 1 is fingered exactly as the tab');
// Shape 6's A7(alt) bar is the written transposition, except that its ♯9 (C) has one place, string 2 fret 13 (the tab also uses string 3
// fret 17).
eq(shapes[5].spots.slice(0, 18).map(x => `${6 - x.s}:${x.f}`), L.WRITTEN_UP.slice(0, 18).map(([s, f], i) => i === 12 ? '2:13' : `${s}:${f}`), 'shape 6 plays the written transposition');
eq(shapes.map(s => s.spots[0].s === 3 ? s.spots[0].f : -1), [5, 6, 8, 10, 12, 14, 15], 'each shape starts one scale note higher on string 3');
eq(shapes.map(s => `${s.lo}-${s.hi}`).join(' '), '5-8 5-9 8-11 9-13 11-15 13-17 14-18', 'frets of the shapes');
eq(shapes.map(s => T.ivOf(L.LICK.chords[1], S0[s.spots[22].s] + s.spots[22].f)).join(' '), 'R 9 ♭3 11 5 ♭13 ♭7', 'where each shape lands on D-7');
shapes.forEach((sh, k) => {
  const base = sh.pitches ?? T.transposeIn(L.LICK, sh.steps).map((m, i) => m + (notes[i].chord === 1 ? sh.endShift ?? 0 : 0));
  sh.spots.forEach((x, i) => {
    if (S0[x.s] + x.f !== base[i] + sh.shift + sh.moved[i]) F(`shape ${k + 1} note ${i + 1} is not at its pitch`);
    if (sh.moved[i]) F(`shape ${k + 1} note ${i + 1} had to move an octave`);
  });
  if (sh.spots.some(x => x.s < 2)) F(`shape ${k + 1} uses string 5 or 6`);
  if (sh.hi - sh.lo + 1 > 5) F(`shape ${k + 1} spans ${sh.hi - sh.lo + 1} frets`);
  // One place per pitch, in the lick and in the scale behind it, and the lick sits on the box.
  const placed = new Map();
  sh.spots.forEach(x => { const m = S0[x.s] + x.f, w = x.s + ':' + x.f; if (placed.has(m) && placed.get(m) !== w) F(`shape ${k + 1} plays ${m} in two places`); placed.set(m, w); });
  const box = T.scaleBox(L.LICK.chords[0], sh.lo, sh.hi, sh.strings);
  if (new Set(box.map(b => b.midi)).size !== box.length) F(`shape ${k + 1} scale box shows a pitch twice`);
});
if (!T.scaleBox(L.LICK.chords[0], shapes[0].lo, shapes[0].hi).some(b => b.s === 0 && b.f === 5)) F('shape 1 box has no A on string 6 fret 5');

console.log(fails ? `${fails} failures` : 'altered lick theory: all checks pass');
process.exit(fails ? 1 : 0);
