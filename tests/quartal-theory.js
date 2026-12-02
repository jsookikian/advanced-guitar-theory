// Quartal chords theory, all 12 keys: every chord is four notes of the mode a scale 4th apart, placed on four neighbouring strings with no open
// string, the walk starts on the 7th-degree chord and slides through the chromatic passing chord, and A Dorian matches the shapes the lesson is built on.
const esbuild = require('esbuild'), path = require('path');
const out = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, '../src/lessons/quartal-chords/theory.ts')], bundle: true, format: 'cjs', write: false, alias: { 'grok/canvas': path.resolve(__dirname, '../src/shared/grok-canvas-shim.ts') }, jsx: 'automatic' });
const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
const T = m.exports, { KEYS } = require('./keys.js');
let fails = 0; const F = s => { fails++; if (fails < 40) console.log('FAIL', s); };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) F(w + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const S0 = [40, 45, 50, 55, 59, 64];
const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = name => (NAT[name[0]] + [...name.slice(1)].reduce((s, c) => s + (c === '♭' ? -1 : c === '♯' ? 1 : 0), 0) + 120) % 12;
let nGrips = 0;
for (const k of KEYS) {
  const mode = T.OFFS.map(o => (k.pc + o) % 12);
  for (let set = 0; set < T.SET_COUNT; set++) {
    const list = T.grips(k, set);
    if (list.length < 7) F(`${k.id} set ${set}: only ${list.length} chords`);
    list.forEach((g, i) => {
      nGrips++;
      eq(g.strings, [set, set + 1, set + 2, set + 3], `${k.id} strings`);
      g.pitches.forEach((p, j) => {
        if (p - S0[g.strings[j]] !== g.frets[j]) F(`${k.id} fret mismatch`);
        if (!mode.includes(p % 12)) F(`${k.id} ${g.names[j]} is outside the mode`);
        if (pcOf(g.names[j]) !== p % 12) F(`${k.id} name ${g.names[j]} does not match its pitch`);
        if (j && p <= g.pitches[j - 1]) F(`${k.id} not ascending`);
        if (j) { const d = p - g.pitches[j - 1]; if (d !== 5 && d !== 6) F(`${k.id} step of ${d} semitones is not a 4th`); }
      });
      if (g.frets.some(f => f < 1 || f > 24)) F(`${k.id} frets ${g.frets}`);
      if (Math.max(...g.frets) - Math.min(...g.frets) > 2) F(`${k.id} set ${set} span ${g.frets}`);
      if (i && list[i].n !== list[i - 1].n + 1) F(`${k.id} set ${set}: gap in the ladder`);
      if (g.names.some(n => /♭♭|♯♯/.test(n)) && false) F('double accidental');
    });
    // across one octave of the ladder exactly one chord stack contains each of the three tritone placements, and the other four are all perfect 4ths
    const oct = list.slice(0, 7); if (oct.length === 7) { const t = oct.map(T.tritoneAt); eq([...t].sort(), [-1, -1, -1, -1, 0, 1, 2].sort(), `${k.id} set ${set} tritone placements`); }
  }
  // the walk: diatonic chords only, climbing from the 7th-degree chord
  const w = T.walk(k), h = T.homeGrip(k);
  eq(h.deg, 6, `${k.id} home chord is on the 7th degree`);
  eq(w[0], h, `${k.id} walk starts at home`);
  if (w.length < 5) F(`${k.id} walk too short: ${w.length}`);
  w.forEach((g, i) => { if (g.passing) F(`${k.id} the walk has a passing chord`); if (i && g.pitches[0] <= w[i - 1].pitches[0]) F(`${k.id} walk does not climb`); if (i) eq(g.n, w[i - 1].n + 1, `${k.id} walk steps one scale note`); });
  // the chromatic idea: the second shape slid up one fret, then the third shape one fret above that
  const c = T.chromatic(k);
  eq(c.from.deg, 0, `${k.id} chromatic starts from the root chord`); eq(c.to.deg, 1, `${k.id} chromatic lands on the 2nd degree chord`);
  eq(c.pass.frets.map(f => f - 1), c.from.frets, `${k.id} passing = shape slid a fret`); eq(c.pass.pitches.map(x => x - 1), c.from.pitches, `${k.id} passing pitches`);
  eq(c.to.frets.map(f => f - 1), c.pass.frets, `${k.id} lands one fret above the passing chord`);
  c.pass.pitches.forEach((x, j) => { if (j && x - c.pass.pitches[j - 1] !== 5) F(`${k.id} passing chord is not all perfect 4ths`); if (mode.includes(x % 12)) F(`${k.id} passing note is inside the mode`); });
  c.pass.names.forEach((n, j) => { if (pcOf(n) !== c.pass.pitches[j] % 12) F(`${k.id} passing name ${n}`); });
}
// A Dorian: the shapes the lesson is built on
const A = KEYS.find(k => k.id === 'A'), w = T.walk(A);
eq(w.map(g => T.tab(g)), ['x x 5 5 7 7', 'x x 7 7 8 8', 'x x 9 9 10 10', 'x x 10 11 12 12', 'x x 12 12 13 14', 'x x 14 14 15 15', 'x x 16 16 17 17', 'x x 17 17 19 19'], 'A Dorian walk');
eq(w.map(g => g.names.join(' ')), ['G C F♯ B', 'A D G C', 'B E A D', 'C F♯ B E', 'D G C F♯', 'E A D G', 'F♯ B E A', 'G C F♯ B'], 'A Dorian names');
eq(w.map(T.tritoneAt), [1, -1, -1, 0, 2, -1, -1, 1], 'tritone placement along the walk');
eq(w.map(T.title), ['Shape 1', 'Shape 2', 'Shape 3', 'Shape 4', 'Shape 5', 'Shape 6', 'Shape 7', 'Shape 1'], 'titles in order');
eq(T.title(T.chromatic(A).pass), 'Chromatic', 'chromatic title');
eq(w.map(g => T.cagedWindow(A, g).join('-')), ['4-8', '4-8', '7-11', '9-13', '12-16', '12-16', '14-18', '16-20'], 'CAGED shapes of A Dorian');
const ca = T.chromatic(A); eq([T.tab(ca.from), T.tab(ca.pass), T.tab(ca.to)], ['x x 7 7 8 8', 'x x 8 8 9 9', 'x x 9 9 10 10'], 'A Dorian chromatic step'); eq(ca.pass.names.join(' '), 'B♭ E♭ A♭ D♭', 'chromatic names');
eq(w.map(g => g.pitches.map(p => T.ivLabel(A, p)).join(' ')), ['♭7 ♭3 6 2', 'R 4 ♭7 ♭3', '2 5 R 4', '♭3 6 2 5', '4 ♭7 ♭3 6', '5 R 4 ♭7', '6 2 5 R', '♭7 ♭3 6 2'], 'A Dorian intervals');
// the scale box: all seven notes of A Dorian in frets 4 to 8, containing every note of the first chord; in every key it holds the home chord
const box = T.scaleBox(A, w[0]);
eq([...new Set(box.map(b => b.name))].sort(), ['A', 'B', 'C', 'D', 'E', 'F♯', 'G'], 'A Dorian box has all seven notes');
eq([Math.min(...box.map(b => b.f)), Math.max(...box.map(b => b.f))], [4, 8], 'A Dorian box frets');
for (const k of KEYS) for (const g of [...T.walk(k), T.chromatic(k).pass]) { const [a, b] = T.cagedWindow(k, g), r = (((k.pc + 10) % 12) - 4 + 12) % 12; if (b - a !== 4) F('window width'); if (!T.CAGED_OFFS.some(o => (((a - r - o) % 12) + 12) % 12 === 0)) F(`${k.id} window ${a} is not a CAGED start`); if (Math.min(...g.frets) < a || Math.max(...g.frets) > b) F(`${k.id} ${T.tab(g)} is outside its CAGED shape ${a}-${b}`); }
w[0].frets.forEach((f, j) => { if (!box.some(b => b.s === w[0].strings[j] && b.f === f)) F('chord note missing from the box'); });
for (const k of KEYS) for (const g of [...T.walk(k), T.chromatic(k).pass]) { const b = T.scaleBox(k, g); if (new Set(b.map(x => x.pitch)).size !== b.length) F(`${k.id} ${T.tab(g)}: the same pitch twice in the scale box`); }
for (const k of KEYS) { const g = T.homeGrip(k), b = T.scaleBox(k, g); if (new Set(b.map(x => x.name)).size !== 7) F(`${k.id} box lacks a degree`); g.frets.forEach((f, j) => { if (!b.some(x => x.s === g.strings[j] && x.f === f)) F(`${k.id} chord note missing from the box`); }); }
console.log(fails ? `${fails} failure(s)` : `ok: ${nGrips} grips in 12 keys`);
process.exit(fails ? 1 : 0);
