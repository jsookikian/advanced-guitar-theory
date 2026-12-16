// Triad pairs theory, all 12 keys (no browser): the 33 kinds of pair are exactly the pairs of triads that share no note, every triad is spelled
// by interval and matches its pitches, every voicing is a closed triad on three neighbouring strings, every spot of a pair fits the seven-fret
// board, the lesson's own pair is one shape two frets apart, and in A the pair is C + D over A Dorian with the shapes the lesson describes.
const esbuild = require('esbuild'), path = require('path');
const out = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, '../src/lessons/triad-pairs/theory.ts')], bundle: true, format: 'cjs', write: false, alias: { 'grok/canvas': path.resolve(__dirname, '../src/shared/grok-canvas-shim.ts') }, jsx: 'automatic' });
const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
const T = m.exports, { KEYS } = require('./keys.js');
let fails = 0; const F = s => { fails++; if (fails < 40) console.log('FAIL', s); };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) F(w + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const S0 = [40, 45, 50, 55, 59, 64];

// 1. The 33 kinds by brute force: every pair of triads with no common note, up to moving both together and swapping them.
const Q = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] };
const set = (r, q) => Q[q].map(x => (x + r) % 12);
const canon = (pcs) => { let best = null; for (let t = 0; t < 12; t++) { const k = pcs.map(x => (x + t) % 12).sort((a, b) => a - b).join(','); if (best === null || k < best) best = k; } return best; };
const kinds = new Set();
const keyOfPair = (q1, r1, q2, r2) => { const a = canon([...set(r1, q1).map(x => x), ...set(r2, q2).map(x => x + 12)].map(x => x)); return [q1, q2].sort().join('+') + ':' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(t => [set((r1 + t) % 12, q1).sort().join(), set((r2 + t) % 12, q2).sort().join()].sort().join('|')).sort()[0]; };
for (const q1 of Object.keys(Q)) for (const q2 of Object.keys(Q)) for (let r2 = 0; r2 < 12; r2++) {
  const A = set(0, q1), B = set(r2, q2);
  if (A.some(x => B.includes(x))) continue;
  kinds.add(keyOfPair(q1, 0, q2, r2));
}
if (kinds.size !== 33) F(`brute force finds ${kinds.size} kinds of pair, not 33`);
const listed = new Set(T.PAIRS.map(([q1, r2, q2]) => keyOfPair(q1, 0, q2, r2)));
if (listed.size !== 33) F(`PAIRS has ${listed.size} different kinds`);
for (const k of kinds) if (!listed.has(k)) F(`PAIRS misses ${k}`);
eq(T.PAIRS[T.HOME_PAIR], ['maj', 2, 'maj'], 'home pair');

// 2. Every key, every pair, every string set.
let nGrips = 0, nSpots = 0;
for (const k of KEYS) {
  for (let i = 0; i < 33; i++) {
    const p = T.pairOf(k, i);
    for (const t of [p.a, p.b]) {
      t.notes.forEach((n, j) => { if (T.pcOfName(n) !== t.pcs[j]) F(`${k.id} pair ${i}: ${n} is not pitch class ${t.pcs[j]}`); });
      if (/♭♭|♯♯/.test(t.name) || ['F♭', 'C♭', 'E♯', 'B♯'].includes(t.name)) F(`${k.id} pair ${i}: root named ${t.name}`);
      // Spelled by interval: the 3rd two letters up, the 5th four.
      const L = 'CDEFGAB';
      t.notes.forEach((n, j) => { if (L.indexOf(n[0]) !== (L.indexOf(t.name[0]) + 2 * j) % 7) F(`${k.id} ${t.name} ${t.q}: ${n} is not spelled by interval`); });
    }
    if (p.a.pcs.some(x => p.b.pcs.includes(x))) F(`${k.id} pair ${i} shares a note`);
    if (p.a.root.pc !== (k.pc + 3) % 12) F(`${k.id} pair ${i}: first triad not on the ♭3`);
    for (let s = 0; s < T.SET_COUNT; s++) {
      for (const which of [0, 1]) {
        const t = which ? p.b : p.a;
        for (const g of T.triadGrips(t, which, s)) {
          nGrips++;
          eq(g.strings, [s, s + 1, s + 2], `${k.id} strings`);
          g.pitches.forEach((x, j) => {
            if (x - S0[g.strings[j]] !== g.frets[j]) F(`${k.id} fret mismatch`);
            if (!t.pcs.includes(x % 12)) F(`${k.id} outside the triad`);
            if (T.pcOfName(g.names[j]) !== x % 12) F(`${k.id} name ${g.names[j]} does not match its pitch`);
            if (j && x <= g.pitches[j - 1]) F(`${k.id} not ascending`);
          });
          if (g.pitches[2] - g.pitches[0] >= 12) F(`${k.id} not closed`);
          if (new Set(g.pitches.map(x => x % 12)).size !== 3) F(`${k.id} a note twice`);
          if (g.frets.some(f => f < 1 || f > 24)) F(`${k.id} frets ${g.frets}`);
          if (t.pcs[g.tones[0]] !== g.pitches[0] % 12 || g.tones[0] !== g.inv) F(`${k.id} inversion`);
        }
      }
      const sp = T.spots(p, s);
      if (sp.length < 5) F(`${k.id} pair ${i} set ${s}: only ${sp.length} spots`);
      sp.forEach((x, j) => {
        nSpots++;
        const fr = [...x.a.frets, ...x.b.frets];
        const wl = T.windowFor(fr);
        if (Math.min(...fr) < Math.max(1, wl) || Math.max(...fr) > wl + 7) F(`${k.id} pair ${i} set ${s} spot ${j}: frets ${fr} do not fit the board from ${wl}`);
        if (j && x.a.pitches[0] <= sp[j - 1].a.pitches[0]) F(`${k.id} spots not in order`);
        const box = T.scaleBox(p, x);
        if (new Set(box.map(b => b.pitch % 12)).size !== 6) F(`${k.id} pair ${i} set ${s}: the box does not hold all six notes`);
        if (new Set(box.map(b => b.pitch)).size !== box.length) F(`${k.id} box shows a pitch twice`);
        for (const g of [x.a, x.b]) g.strings.forEach((st, jj) => { if (!box.some(b => b.s === st && b.f === g.frets[jj])) F(`${k.id} pair ${i} box misses a spot note`); });
      });
      if (i === T.HOME_PAIR) sp.forEach(x => { if (Math.max(...x.a.frets) + 2 <= 24 && (x.b.inv !== x.a.inv || x.b.frets.some((f, j) => f !== x.a.frets[j] + 2))) F(`${k.id} set ${s}: the home pair is not one shape two frets apart (${x.a.frets} / ${x.b.frets})`); });
    }
    const hs = T.hexScale(p, p.a.root.pc);
    if (hs.steps.reduce((a, b) => a + b, 0) !== 12) F(`${k.id} pair ${i} steps ${hs.steps}`);
  }
  // The home pair sits inside the key's Dorian mode and leaves out only the 2.
  const hp = T.pairOf(k, T.HOME_PAIR);
  const dor = [0, 2, 3, 5, 7, 9, 10].map(o => (k.pc + o) % 12);
  if (![...hp.a.pcs, ...hp.b.pcs].every(x => dor.includes(x))) F(`${k.id} home pair is not in Dorian`);
  if ([...hp.a.pcs, ...hp.b.pcs].includes((k.pc + 2) % 12)) F(`${k.id} home pair holds the 2`);
}

// 2b. The note clock in Explore: any second triad on any free root. Every placement that fits is one of the 33 kinds, every kind is reachable,
// each of the 33 is its own kind, and every placement has spots that fit the board.
const QS = ['maj', 'min', 'dim', 'aug'];
T.PAIRS.forEach(([q1, r2, q2], i) => { if (T.kindOf(q1, r2, q2) !== i) F(`PAIRS ${i} is kind ${T.kindOf(q1, r2, q2)}`); });
const reached = new Set();
for (const k of KEYS) for (const q1 of QS) for (const q2 of QS) for (let r2 = 1; r2 < 12; r2++) {
  const fits = T.fits(q1, r2, q2);
  const shares = Q[q1].some(x => set(r2, q2).includes(x));
  if (fits === shares) F(`fits(${q1}, ${r2}, ${q2}) is ${fits}`);
  if (!fits) continue;
  const p = T.pairFrom(k, q1, r2, q2);
  if (p.i < 0) F(`${q1} ${r2} ${q2} is none of the 33 kinds`);
  reached.add(p.i);
  if ([...p.a.pcs, ...p.b.pcs].some((x, j, all) => all.indexOf(x) !== j)) F(`${k.id} ${q1} ${r2} ${q2} shares a note`);
  for (const t of [p.a, p.b]) t.notes.forEach((n, j) => { if (T.pcOfName(n) !== t.pcs[j]) F(`${k.id} ${q1} ${r2} ${q2}: ${n} misspelled`); });
  for (let s = 0; s < T.SET_COUNT; s++) {
    const sp = T.spots(p, s);
    if (sp.length < 5) F(`${k.id} ${q1} ${r2} ${q2} set ${s}: ${sp.length} spots`);
    sp.forEach(x => { const fr = [...x.a.frets, ...x.b.frets], wl = T.windowFor(fr); if (Math.min(...fr) < Math.max(1, wl) || Math.max(...fr) > wl + 7) F(`${k.id} ${q1} ${r2} ${q2}: spot does not fit the board`); });
  }
}
if (reached.size !== 33) F(`the clock reaches ${reached.size} kinds`);
eq(T.kindOf('maj', 10, 'maj'), T.HOME_PAIR, 'C + B♭ is the same kind as C + D');

// 2c. Explore's pairs and the chords each works over: in every key each pair shares no note and is the right kind, every chord's scale over its
// bass holds all six notes, the six read with six different labels, the left-out notes are named, and the pair fits every string set.
for (const k of KEYS) {
  for (const u of T.PAIR_USES) {
    const p = T.pairUse(k, u);
    const six = [...p.a.pcs, ...p.b.pcs];
    if (new Set(six).size !== 6) F(`${k.id} ${u.id}: the triads share a note`);
    for (const t of [p.a, p.b]) t.notes.forEach((n, j) => { if (T.pcOfName(n) !== t.pcs[j]) F(`${k.id} ${u.id}: ${n} misspelled`); });
    if (p.i < 0) F(`${k.id} ${u.id}: not one of the 33 kinds`);
    for (const o of u.over) {
      const c = T.overChord(k, o, p);
      if (T.pcOfName(c.name) !== c.pc) F(`${k.id} ${u.id}: bass ${c.name} misspelled`);
      const sc = o.scale.map(x => (c.pc + x) % 12);
      if (!six.every(x => sc.includes(x))) F(`${k.id} ${u.id} over ${c.name}: not inside ${o.scaleName}`);
      if (new Set(six.map(x => T.ivOver(o.labels, c.pc, x))).size !== 6) F(`${k.id} ${u.id} over ${c.name}: labels repeat`);
      if (c.missing.length !== o.scale.length - 6) F(`${k.id} ${u.id} over ${c.name}: left out ${c.missing}`);
    }
    for (let s = 0; s < T.SET_COUNT; s++) {
      const w = T.allSpots(p, s);
      if (w.length < 5) F(`${k.id} ${u.id} set ${s}: too few spots`);
      const ga = new Set(w.map(x => x.a.frets.join())), gb = new Set(w.map(x => x.b.frets.join()));
      if (ga.size !== T.triadGrips(p.a, 0, s).length || gb.size !== T.triadGrips(p.b, 1, s).length) F(`${k.id} ${u.id} set ${s}: a grip is missing from the walk`);
      if (w.some(x => { const fr = [...x.a.frets, ...x.b.frets]; return Math.max(...fr) - Math.min(...fr) > 6; })) F(`${k.id} ${u.id} set ${s}: a spot wider than the board`);
    }
  }
}
{
  const A = KEYS.find(x => x.id === 'A');
  const nm = t => t.name + (t.q === 'aug' ? '+' : t.q === 'min' ? '-' : '');
  const got = T.PAIR_USES.map(u => { const p = T.pairUse(A, u); return `${nm(p.a)} + ${nm(p.b)}: ` + u.over.map(o => { const c = T.overChord(A, o, p); return `${c.chord} [${[...p.a.pcs, ...p.b.pcs].map(x => T.ivOver(o.labels, c.pc, x)).join(' ')}] no ${c.missing.join(',') || '-'}`; }).join(' | '); });
  eq(got, [
    'C + D: A-7 [♭3 5 ♭7 11 13 R] no 9 | C\uE18A7(♯11) [R 3 5 9 ♯11 13] no 7 | C7(♯11) [R 3 5 9 ♯11 13] no ♭7 | D7 [♭7 9 11 R 3 5] no 13 | E-7(♭13) [♭13 R ♭3 ♭7 9 11] no 5 | F♯\uE18F7 [♭5 ♭7 ♭9 ♭13 R ♭3] no 11 | F♯7(alt) [♭5 ♭7 ♭9 ♭13 R ♯9] no 3',
    'E- + F♯-: A7(13) [5 ♭7 9 13 R 3] no 11 | E-6 [R ♭3 5 9 11 13] no ♭7 | G\uE18A7(♯11) [13 R 3 7 9 ♯11] no 5 | C♯\uE18F7 [♭3 ♭5 ♭7 11 ♭13 R] no ♭9',
    'E + F♯-: A\uE18A7 [5 7 9 13 R 3] no 11 | B7sus4 [11 13 R 5 ♭7 9] no 3 | D\uE18A7(♯11) [9 ♯11 13 3 5 7] no R | F♯-7 [♭7 9 11 R ♭3 5] no ♭13',
    'C+ + D: A-(\uE18A7) [♭3 5 7 11 13 R] no 9 | C\uE18A7(♯5) [R 3 ♯5 9 ♯11 13] no 7 | D7(♯11) [♭7 9 ♯11 R 3 5] no 13 | F♯\uE18F7 [♭5 ♭7 9 ♭13 R ♭3] no 11 | G♯7(alt) [3 ♭13 R ♭5 ♭7 ♭9] no ♯9',
    'A + E♭: A7(♭9) [R 3 5 ♯11 ♭7 ♭9] no ♯9,13 | C7(♭9) [13 ♭9 3 ♯9 5 ♭7] no R,♯11 | E♭7(♭9) [♯11 ♭7 ♭9 R 3 5] no ♯9,13 | F♯7(♭9) [♯9 5 ♭7 13 ♭9 3] no R,♯11',
    'A+ + B+: A7(♯5) [R 3 ♯5 9 ♯11 ♭7] no - | B7(♯5) [♭7 9 ♯11 R 3 ♯5] no - | C♯7(♯5) [♯5 R 3 ♭7 9 ♯11] no - | E♭7(♯5) [♯11 ♭7 9 ♯5 R 3] no - | F7(♯5) [3 ♯5 R ♯11 ♭7 9] no - | G7(♯5) [9 ♯11 ♭7 3 ♯5 R] no -',
  ], 'A: the pairs and their chords');
  // Shapes and Patterns in every key: a position with the second triad's other shape beside it, the climb through the three grips inside
  // the board's seven frets, and the pair on every lower string set.
  for (const k of KEYS) {
    const p = T.pairOf(k, T.HOME_PAIR), [at, mixed] = T.mixedSpot(p);
    if (mixed.b.frets.join() === at.b.frets.join()) { F(`${k.id}: no mixed position`); continue; }
    const fr = [...mixed.b.frets, ...at.a.frets, ...at.b.frets];
    if (Math.max(...fr) - Math.min(...fr) > 6) F(`${k.id}: the climb spans ${Math.min(...fr)}-${Math.max(...fr)}`);
    if (T.windowFor(fr) > Math.min(...fr) || T.windowFor(fr) + 6 < Math.max(...fr)) F(`${k.id}: the climb is off the board`);
    for (let s = 0; s < T.HOME_SET; s++) if (!T.spots(p, s).length) F(`${k.id}: no shapes on set ${s}`);
  }
  // Every part of the series: its pair, the scale it comes from and every chord it is played over, in every key.
  for (const k of KEYS) T.PARTS.forEach((part, pi) => {
    const t = `${k.id} part ${pi + 1}`;
    const p = T.pairUse(k, part.use);
    const six = [...p.a.pcs, ...p.b.pcs];
    const parent = new Set(part.use.over[0].scale.map(x => (k.pc + x) % 12));
    const gaps = part.gaps.map(([sm]) => (k.pc + sm) % 12);
    if (gaps.some(g => six.includes(g))) F(`${t}: a left-out note is in the pair`);
    if (new Set([...six, ...gaps]).size !== parent.size || ![...six, ...gaps].every(x => parent.has(x))) F(`${t}: the pair and the left-out notes are not the ${part.parent} scale`);
    if (new Set(six.map(x => T.ivOver(part.labels, k.pc, x))).size !== 6) F(`${t}: two notes share a label`);
    const [at, mixed] = T.mixedSpot(p);
    if (mixed.b.frets.join() === at.b.frets.join()) F(`${t}: no mixed position`);
    for (let s = 0; s < T.SET_COUNT; s++) if (T.spots(p, s).length < 5) F(`${t}: few shapes on set ${s}`);
    const uses = [...part.chords, ...part.explore.flatMap(u => u.over.map(o => [u, o]))];
    for (const [u, o] of uses) {
      const q = T.pairUse(k, u), c = T.overChord(k, o, q), qs = [...q.a.pcs, ...q.b.pcs];
      const tt = `${t} ${u.id} over ${c.chord}`;
      if (q.a.pcs.some(x => q.b.pcs.includes(x))) F(`${tt}: the triads share a note`);
      [q.a, q.b].forEach(tr => tr.notes.forEach((n, j) => { if (T.pcOfName(n) !== tr.pcs[j]) F(`${tt}: ${n} misspelled`); }));
      if (T.pcOfName(c.name) !== c.pc) F(`${tt}: bass ${c.name}`);
      if (!qs.every(x => o.scale.includes((x - c.pc + 12) % 12))) F(`${tt}: a note outside ${o.scaleName}`);
      if (new Set(qs.map(x => T.ivOver(o.labels, c.pc, x))).size !== 6) F(`${tt}: labels repeat`);
      if (c.missing.length !== o.scale.length - 6) F(`${tt}: missing ${c.missing}`);
      for (let s = 0; s < T.SET_COUNT; s++) if (T.allSpots(q, s).length < 5) F(`${tt}: few spots on set ${s}`);
    }
  });
  // Explore's walk for C + D on the top strings: one triad changes shape at a time, starting with C xxx553 over D xxx232.
  const walk = T.allSpots(T.pairUse(A, T.PAIR_USES[0]), T.HOME_SET).map(x => `${x.a.frets.join('')}+${x.b.frets.join('')}`);
  eq(walk.slice(0, 4), ['553+232', '553+775', '988+775', '988+111010'], 'C + D: the walk up the top strings');
  const p = T.pairOf(A, T.HOME_PAIR);
  // Part 1's Pairs step in A: each of G major's four pairs over the chord that wants the note it leaves out.
  eq(T.PARTS[0].chords.map(([u, o]) => { const q = T.pairUse(A, u); return [...q.a.pcs, ...q.b.pcs].map(x => T.ivOver(o.labels, (A.pc + o.semis) % 12, x)).join(' '); }),
    ['♭3 5 ♭7 11 13 R', '5 ♭7 9 13 R 3', '11 13 R 5 ♭7 9', '5 7 9 13 R 3'], 'A: part 1, C + D, A- + B-, G + A-, D + E- over A-7, D7, D7sus4, G∆7');
}

// 3. The key of A: C + D, the shapes the lesson describes.
const A = KEYS.find(x => x.id === 'A');
const p = T.pairOf(A, T.HOME_PAIR);
eq([p.a.notes, p.b.notes], [['C', 'E', 'G'], ['D', 'F♯', 'A']], 'A: C + D');
const sp = T.spots(p, T.HOME_SET);
eq(sp.slice(0, 3).map(x => [x.a.frets, x.b.frets, x.a.inv]), [[[5, 5, 3], [7, 7, 5], 0], [[9, 8, 8], [11, 10, 10], 1], [[12, 13, 12], [14, 15, 14], 2]], 'A: the three spots on the top strings');
eq(T.hexScale(p, A.pc), { pcs: [9, 0, 2, 4, 6, 7], steps: [3, 2, 2, 2, 1, 2] }, 'A: the scale from A');
eq(T.scaleBox(p, sp[0]).map(b => b.name).join(' '), 'G A C D E F♯ G A C D E F♯ G A', 'A: the box');
eq(T.parents(p), ['G major', 'G melodic minor'], 'A: parents of C + D');
eq(T.parents(T.pairOf(A, T.pairIndex('aug', 2, 'aug'))), ['C/D/E/G♭/A♭/B♭ whole tone'], 'A: whole tone');
eq(T.parents(T.pairOf(A, T.pairIndex('maj', 6, 'maj'))), ['C/E♭/G♭/A half-whole diminished'], 'A: C + G♭');
eq(T.pairOf(A, T.pairIndex('maj', 2, 'min')).b.notes, ['D', 'F', 'A'], 'A: D minor');
// Keys whose ♭3 would be F♭ or C♭ rename the triad root.
eq(T.pairOf(KEYS.find(x => x.id === 'Db'), T.HOME_PAIR).a.name, 'E', 'D♭: first triad');

console.log(`${nGrips} grips, ${nSpots} spots checked`);
console.log(fails ? fails + ' FAILED' : 'triad-pairs-theory ok');
process.exit(fails ? 1 : 0);
