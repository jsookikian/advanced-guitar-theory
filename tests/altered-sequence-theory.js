// Altered sequence theory (no browser): the line is the cell (start, up a 4th, down a 3rd, down a 3rd, all counted in A altered) repeated
// one scale step lower each time, at the frets it was given; the falling 3rds are the scale's triads; every shape starts one scale note
// higher, sits in one hand position with each pitch in one place, and moves no note an octave.
const esbuild = require('esbuild'), path = require('path');
const load = (f) => {
  const out = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, f)], bundle: true, format: 'cjs', write: false });
  const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
  return m.exports;
};
const T = load('../src/shared/lick/theory.ts');
const L = load('../src/lessons/altered-sequence/lick.ts');
const S0 = [40, 45, 50, 55, 59, 64];
let fails = 0; const F = s => { fails++; if (fails < 40) console.log('FAIL', s); };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) F(w + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const notes = L.LICK.notes, chord = L.LICK.chords[0];
const sc = [...T.ALTERED].sort((a, b) => a - b);
// Scale degree of a pitch, counted from A4 (0) up and down through the octaves.
const deg = m => { const r = m - 69, o = Math.floor(r / 12), d = sc.indexOf(T.pc(r)); if (d < 0) F(`${m} is outside A altered`); return o * 7 + d; };

// 1. The notes as given: cell 1 C (string 2 fret 13), F (string 1 fret 13), D♭ (string 1 fret 9), B♭ (string 2 fret 11); cell 2 from A (string 2
// fret 10) to D♭, B♭ and G (string 3 fret 12).
eq(L.SOURCE.slice(0, 8).map(([s, f]) => `${s}:${f}`).join(' '), '2:13 1:13 1:9 2:11 2:10 1:9 2:11 3:12', 'the first two cells as given');
eq(notes.map(n => NAMES[n.midi % 12] + (Math.floor(n.midi / 12) - 1)).join(' '),
  'C5 F5 D♭5 B♭4 A4 D♭5 B♭4 G4 F4 B♭4 G4 E♭4 D♭4 G4 E♭4 C4 B♭3 E♭4 C4 A3 G3 C4 A3 F3 E♭3 A3 F3 D♭3', 'pitches');
eq(notes.map(n => T.ivOf(chord, n.midi)).join(' '),
  '♯9 ♭13 3 ♭9 R 3 ♭9 ♭7 ♭13 ♭9 ♭7 ♭5 3 ♭7 ♭5 ♯9 ♭9 ♭5 ♯9 R ♭7 ♯9 R ♭13 ♭5 R ♭13 3', 'intervals over A7(alt)');

// 2. The sequence, in scale steps: each cell is start, +3, +1, -1 from its start; each start is one step below the last note before it.
for (let k = 0; k < L.CELLS; k++) {
  const d = notes.slice(4 * k, 4 * k + 4).map(n => deg(n.midi));
  eq(d.map(x => x - d[0]), L.CELL, `cell ${k + 1} is up a 4th, down a 3rd, down a 3rd`);
  if (k > 0) eq(d[0] - deg(notes[4 * k - 1].midi), -1, `cell ${k + 1} starts one scale step below cell ${k}'s last note`);
  if (k > 0) eq(d[0] - deg(notes[4 * k - 4].midi), L.NEXT, `cell ${k + 1} starts a 3rd below cell ${k}`);
}
eq(new Set(notes.filter((_, i) => i % 4 === 0).map(n => T.pc(n.midi))).size, 7, 'the seven cells start on all seven notes');
// The three falling notes of each cell are a triad of the scale (root, 3rd, 5th from the bottom), its quality from the semitones.
const triad = ns => { const [r, t, f] = ns.map(n => n.midi).reverse(); return NAMES[T.pc(r)] + ({ '4,7': '', '3,7': '-', '3,6': '°', '4,8': '+' })[`${t - r},${f - r}`]; };
eq(Array.from({ length: L.CELLS }, (_, k) => triad(notes.slice(4 * k + 1, 4 * k + 4))).join(' '), 'B♭- G° E♭ C- A° F D♭+', 'the triads');

// 3. Rhythm: straight 16ths, a cell a beat, the last note held to the end of bar 2.
notes.forEach((n, i) => { if (i > 0 && notes[i - 1].at + notes[i - 1].len !== n.at) F(`note ${i} starts at ${n.at}`); });
eq(notes[0].at, 0, 'starts on the downbeat, no pickup');
eq(notes[notes.length - 1].at + notes[notes.length - 1].len, 32, 'two bars');
eq(L.GROUPS, Array.from({ length: 7 }, (_, k) => [4 * k, 4 * k + 4]), 'one piece per cell');

// 4. The shapes.
const shapes = T.shapesFor(L.LICK, L.SHAPES);
eq(shapes.length, 7, 'seven shapes, one per scale note');
eq(shapes[3].spots.map(x => `${6 - x.s}:${x.f}`), L.SOURCE.map(([s, f]) => `${s}:${f}`), 'Shape 4 is fingered exactly as given');
eq(L.HOME, 0, 'the lesson teaches Shape 1, root position');
eq(shapes[0].spots.filter(x => x.s === 0).map(x => x.f).includes(5), true, 'root position: the R on string 6 at fret 5');
eq(`${6 - shapes[0].spots[27].s}:${shapes[0].spots[27].f}`, '6:5', 'root position ends on the R at string 6 fret 5');
for (const [nm, sp] of [['A', shapes[0].spots], ['B', T.shapesFor(L.LICK_B, L.LOWER)[0].spots]]) eq(sp.filter(x => S0[x.s] + x.f === 63).map(x => `${6 - x.s}:${x.f}`).every(k => k === '3:8') && sp.some(x => S0[x.s] + x.f === 63), true, `root position, Sequence ${nm}: the ♭5 on string 3 fret 8`);
eq(shapes[0].spots.filter((_, i) => i % 4 === 0).map(x => T.ivOf(chord, S0[x.s] + x.f)).join(' '), '♭7 ♭5 ♯9 R ♭13 3 ♭9', 'root position starts');
eq(shapes[6].spots.map(x => `${6 - x.s}:${x.f - 12}`), T.shapesFor(L.LICK, [{ shift: -12, p: 2, stretch: true, steps: 3 }])[0].spots.map(x => `${6 - x.s}:${x.f}`), 'Shape 7 is the F shape at frets 2-6, an octave up');
eq(shapes.map(s => NAMES[T.pc(S0[s.spots[0].s] + s.spots[0].f)]).join(' '), 'G A B♭ C D♭ E♭ F', 'shapes climb the neck, each starting one scale note higher');
eq(shapes.map(s => `${s.lo}-${s.hi}`).join(' '), '4-8 6-10 8-12 9-13 11-15 13-17 14-18', 'frets of the shapes');
shapes.forEach((sh, k) => {
  const base = T.transposeIn(L.LICK, sh.steps);
  sh.spots.forEach((x, i) => {
    if (S0[x.s] + x.f !== base[i] + sh.shift + sh.moved[i]) F(`shape ${k + 1} note ${i + 1} is not at its pitch`);
    if (sh.moved[i]) F(`shape ${k + 1} note ${i + 1} had to move an octave`);
    if (!T.ALTERED.includes(T.pc(base[i] - 9))) F(`shape ${k + 1} note ${i + 1} leaves the scale`);
  });
  if (sh.hi - sh.lo + 1 > 5) F(`shape ${k + 1} spans ${sh.hi - sh.lo + 1} frets`);
  if (sh.spots[sh.spots.length - 1].s !== 0) F(`shape ${k + 1} does not reach string 6`);
  const placed = new Map();
  sh.spots.forEach(x => { const m = S0[x.s] + x.f, w = x.s + ':' + x.f; if (placed.has(m) && placed.get(m) !== w) F(`shape ${k + 1} plays ${m} in two places`); placed.set(m, w); });
  const box = T.scaleBox(chord, sh.lo, sh.hi, sh.strings);
  if (new Set(box.map(b => b.midi)).size !== box.length) F(`shape ${k + 1} scale box shows a pitch twice`);
});

// 5. The other set: in every shape's position, the sequence one scale step lower, stopping a note early so nothing falls outside the
// position. 27 notes, the last held to the end of bar 2. In Shape 1 it starts on the ♭13 (string 2 fret 6) and ends on the ♭9 at fret 6.
const lb = L.LICK_B.notes;
eq(lb.length, 27, 'the other set is a note shorter');
eq(lb.map(n => n.midi), notes.slice(0, 27).map(n => n.midi), 'the other set is the line without its last note (before moving a step)');
eq(lb[26].at + lb[26].len, 32, 'and its last note is held to the end of bar 2');
eq(L.GROUPS_B[6], [24, 27], 'its last cell is three notes');
const lower = T.shapesFor(L.LICK_B, L.LOWER);
lower.forEach((lw, k) => {
  const up = shapes[k], want = T.transposeIn(L.LICK_B, up.steps - 1).map(m => m + up.shift);
  lw.spots.forEach((x, i) => { if (S0[x.s] + x.f !== want[i]) F(`lower set, shape ${k + 1} note ${i + 1} is not one step below`); });
  lw.spots.forEach((x, i) => { if (x.f < up.lo || x.f > up.hi) F(`lower set, shape ${k + 1} note ${i + 1} at fret ${x.f} is outside ${up.lo}-${up.hi}`); });
  const placed = new Map();
  lw.spots.forEach(x => { const m = S0[x.s] + x.f, w = x.s + ':' + x.f; if (placed.has(m) && placed.get(m) !== w) F(`lower set, shape ${k + 1} plays ${m} in two places`); placed.set(m, w); });
});
// Three notes per string at most: in each shape's scale box, and in each set's line.
const perString = spots => Math.max(...[0, 1, 2, 3, 4, 5].map(st => new Set(spots.filter(x => x.s === st).map(x => x.f)).size));
shapes.forEach((sh, k) => {
  if (perString(T.scaleBox(chord, sh.lo, sh.hi)) > 3) F(`shape ${k + 1} scale box has four notes on a string`);
  if (perString(sh.spots) > 3) F(`shape ${k + 1} line has four notes on a string`);
  if (perString(lower[k].spots) > 3) F(`shape ${k + 1} other set has four notes on a string`);
});
const home = lower[L.HOME].spots;
eq(`${6 - home[0].s}:${home[0].f} ${T.ivOf(chord, S0[home[0].s] + home[0].f)}`, '2:6 ♭13', 'the other set starts on the ♭13');
eq(`${6 - home[26].s}:${home[26].f} ${T.ivOf(chord, S0[home[26].s] + home[26].f)}`, '6:6 ♭9', 'and ends on the ♭9 at string 6 fret 6');
eq(home.filter((_, i) => i % 4 === 0).map(x => T.ivOf(chord, S0[x.s] + x.f)).join(' '), '♭13 3 ♭9 ♭7 ♭5 ♯9 R', 'its starts');
// The two sets' starts, taken together in the home position, are the scale stepping down.
const starts = [...shapes[L.HOME].spots, ...home].filter((_, i) => i % 4 === 0).map(x => S0[x.s] + x.f).sort((a, b) => b - a);
starts.forEach((m, i) => { if (i > 0 && deg(starts[i - 1]) - deg(m) !== 1) F('the two sets do not interleave'); });

console.log(fails ? `${fails} failures` : 'altered sequence theory: all checks pass');
process.exit(fails ? 1 : 0);
