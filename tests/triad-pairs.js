// Triad Pairs in the browser, every part of the series: every beat of every step at 390x700 and at 320x640 (no sideways scroll, the board
// stays put between beats, Hear it above the nav bar, six dots in two colours or the whole position, no page errors), each pair and chord in
// Explore, the header and the link to the next part, and a screenshot of each beat at 390 in renders/triad-pairs/<lesson>/.
// Run from tests/: CHROME=... node triad-pairs.js   (ONLY=<lesson id> for one part)
const path = require('path'), fs = require('fs');
const { launch, open, go, frames, settle, runner } = require('./helpers');
const { F, finish } = runner('triad-pairs');
const BLUE = 'rgb(36, 72, 216)', ORANGE = 'rgb(210, 74, 28)', INK = 'rgb(77, 53, 51)';
// Each part: its steps (Why, Build, Shapes, Patterns, Pairs, Explore; Patterns in part 1 only), its pairs in Explore (data-pair ids, in order)
// and how many chords each goes over.
const PARTS = [
  { id: 'triad-pairs', n: 1, steps: 'WBSPCE', pairs: { maj: 3, min: 3, majmin: 3, majmin2: 3 } },
  { id: 'triad-pairs-melodic-minor', n: 2, steps: 'WBSCE', pairs: { mel: 4, mel45: 3, mel23: 3, mel12: 2 } },
  { id: 'triad-pairs-harmonic-minor', n: 3, steps: 'WBSCE', pairs: { harm: 3, harm45: 3, harm34: 3, hmaj: 2 } },
  { id: 'triad-pairs-symmetric', n: 4, steps: 'WBSCE', pairs: { dim: 4, dim2: 4, dimmin: 3, wt: 6 } },
];

const state = (pg) => pg.evaluate(() => {
  const board = document.querySelector('#drop-board').getBoundingClientRect();
  const hear = document.querySelector('#drop-hear').getBoundingClientRect();
  const nav = document.querySelector('#drop-nav').getBoundingClientRect();
  const dots = [...document.querySelectorAll('#drop-board g[data-voice] circle[data-dot]')].map(c => getComputedStyle(c).fill);
  const text = document.querySelector('.drop-card p').textContent;
  return { boardTop: Math.round(board.top + scrollY), hearBottom: Math.round(hear.bottom), navTop: Math.round(nav.top), overflow: document.documentElement.scrollWidth > innerWidth, dots, text, title: (document.querySelector('#drop-name-title') || { textContent: '' }).textContent, beats: (() => { const e = document.querySelector('[aria-label^="Part"]'); return e ? +e.getAttribute('aria-label').split(' of ')[1] : 1; })() };
});

async function part(b, site, P) {
  const EX = `#s${P.steps.length}`, PRE = `#s${P.steps.length - 1}`;
  const OUT = path.resolve(__dirname, '../renders/triad-pairs', P.id);
  fs.mkdirSync(OUT, { recursive: true });
  const tagOf = (w) => (w === 390 ? '' : `-${w}`);
  // Every beat of every step, at both widths.
  for (const [w, h] of [[390, 700], [320, 640]]) {
    const tag = tagOf(w);
    const pg = await open(b, site, P.id, { w, h, mobile: true });
    const steps = await pg.evaluate(() => document.querySelectorAll('nav[aria-label="Lesson steps"] button').length);
    if (steps !== P.steps.length) F(`${P.id}: ${steps} steps`);
    for (let s = 1; s <= P.steps.length; s++) {
      const kind = P.steps[s - 1];
      await go(pg, `#s${s}`);
      const n = (await state(pg)).beats;
      let top = null;
      for (let bt = 0; bt < n; bt++) {
        await go(pg, `#s${s}${bt ? 'b' + (bt + 1) : ''}`);
        await settle(pg);
        const st = await state(pg);
        const t = `${P.id}${tag} s${s}b${bt + 1}`;
        if (st.overflow) F(`${t}: sideways scroll`);
        if (top !== null && st.boardTop !== top) F(`${t}: board moved ${top} -> ${st.boardTop}`);
        top = st.boardTop;
        if (st.hearBottom > st.navTop) F(`${t}: Hear it (${st.hearBottom}) under the nav bar (${st.navTop})`);
        // Why's first beat is the parent scale in one position, all in ink; Build's last beat, Chords and Explore show the whole position in blue and orange.
        const plain = kind === 'W' && bt === 0, box = plain || (kind === 'B' && bt === 2) || kind === 'C' || kind === 'E', climb = kind === 'P' && bt === n - 1;
        if (plain ? st.dots.some(f => f !== INK) : st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`${t}: dot colours ${[...new Set(st.dots)]}`);
        if (box && st.dots.length < 12) F(`${t}: only ${st.dots.length} dots in the position`);
        if (!box && st.dots.length !== (climb ? 9 : 6)) F(`${t}: ${st.dots.length} dots`);
        if (!box && (st.dots.filter(f => f === BLUE).length !== 3)) F(`${t}: not three blue dots`);
        if (/undefined|NaN/.test(st.text + st.title)) F(`${t}: ${st.text}`);
        if (!tag) { console.log(`${t.padEnd(30)} ${st.title.padEnd(10)} hear ${st.hearBottom}/${st.navTop}  ${st.text}`); await pg.screenshot({ path: path.join(OUT, `s${s}b${bt + 1}.png`) }); }
      }
    }
    if (pg.errors) F(`${P.id}${tag}: page errors: ` + pg.errors.join(' | '));
    await pg.close();
  }
  const pg = await open(b, site, P.id, { w: 390, h: 700, mobile: true });
  // Explore: every pair and every chord under it, at both widths. Each shows the whole position (twelve or more dots in two colours) inside the board,
  // the text names the chord, nothing is clipped, and the board never moves.
  const ids = Object.keys(P.pairs);
  for (const [w, h] of [[390, 700], [320, 640]]) {
    const tag = tagOf(w);
    await pg.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    await go(pg, EX);
    await settle(pg);
    const rows = await pg.$$eval('#drop-uses [aria-label="Pair"] button', bs => bs.map(x => x.getAttribute('data-pair')));
    if (ids.length === 1 ? rows.length : rows.join() !== ids.join()) F(`${P.id} explore${tag}: pairs ${rows}`);
    let exTop = null;
    for (const id of ids) {
      if (ids.length > 1) { await pg.click(`#drop-uses button[data-pair="${id}"]`); await settle(pg); }
      const names = await pg.$$eval('#drop-uses button[data-over]', bs => bs.map(x => x.textContent));
      if (names.length !== P.pairs[id]) F(`${P.id} explore${tag} ${id}: ${names.length} chords`);
      for (let j = 0; j < names.length; j++) {
        await pg.click(`#drop-uses button[data-over="${j}"]`); await settle(pg);
        const st = await state(pg);
        const ex = await pg.evaluate(() => ({
          clipped: [...document.querySelectorAll('#drop-uses button')].some(b => b.scrollWidth > b.clientWidth + 1),
          inView: [...document.querySelectorAll('#drop-board g[data-voice]')].every(g => { const r = g.getBoundingClientRect(), bd = document.querySelector('#drop-board').getBoundingClientRect(); return r.left >= bd.left + 20 && r.right <= bd.right + 1; }),
        }));
        const t = `${P.id} explore${tag} ${id} ${names[j]}`;
        if (!st.text.includes(`Over ${names[j]}:`)) F(`${t}: chord not in the text`);
        if (ex.clipped) F(`${t}: a name is clipped`);
        if (!ex.inView) F(`${t}: a dot outside the board`);
        if (st.dots.length < 12 || st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`${t}: ${st.dots.length} dots, ${[...new Set(st.dots)]}`);
        if (st.overflow) F(`${t}: sideways scroll`);
        if (exTop !== null && st.boardTop !== exTop) F(`${t}: board moved ${exTop} -> ${st.boardTop}`);
        exTop = st.boardTop;
        if (st.hearBottom > st.navTop) F(`${t}: Hear it (${st.hearBottom}) under the nav bar (${st.navTop})`);
        if (/undefined|NaN/.test(st.text)) F(`${t}: ${st.text}`);
        if (!tag) console.log(`${t} hear ${st.hearBottom}/${st.navTop}  ${st.text}`);
        await settle(pg); await pg.screenshot({ path: path.join(OUT, `explore${tag}-${id}-${j + 1}.png`) });
      }
    }
  }
  // The Scale tab (first, and where Explore opens): the whole position in two colours; up the neck keeps it whole; a string set shows the two triads.
  await pg.setViewport({ width: 390, height: 700, isMobile: true, hasTouch: true });
  await go(pg, PRE); await go(pg, EX); await settle(pg);
  {
    if (ids.length > 1) { await pg.click(`#drop-uses button[data-pair="${ids[0]}"]`); await settle(pg); }
    const sel = await pg.$eval('[aria-label="Strings"] button:first-child', b => b.getAttribute('aria-checked'));
    if (sel !== 'true') F(`${P.id}: Explore does not open on the Scale tab`);
    const st = await state(pg);
    if (st.dots.length < 12 || st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`${P.id} Scale tab: ${st.dots.length} dots, ${[...new Set(st.dots)]}`);
    await pg.click('button[aria-label="Next shapes, up the neck"]'); await frames(pg);
    if ((await state(pg)).dots.length < 12) F(`${P.id} Scale tab: the position up the neck lost its notes`);
    await pg.click('[aria-label="Strings"] button:nth-child(5)'); await settle(pg);
    { const st = await state(pg); if (st.dots.length !== 6 || st.dots.filter(f => f === BLUE).length !== 3) F(`${P.id} on G B E: not the two triads`); }
    for (let j = 0; j < 4; j++) { await pg.click('button[aria-label="Next shapes, up the neck"]'); await frames(pg); }
    await settle(pg); await pg.screenshot({ path: path.join(OUT, 'explore-up.png') });
  }
  if (P.n === 1) {
    // C + D starts at C xxx553 + D xxx775; one step down the neck is C xxx553 + D xxx232 (the D in second inversion, below the C).
    await go(pg, PRE); await go(pg, EX); await settle(pg);
    await pg.click('[aria-label="Strings"] button:nth-child(5)'); await settle(pg);
    const at = () => pg.evaluate(() => [...document.querySelectorAll('#drop-board g[data-voice]')].map(g => `${g.getAttribute('data-s')}:${g.getAttribute('data-f')}`).sort().join(' '));
    if (await at() !== '3:5 3:7 4:5 4:7 5:3 5:5') F(`C + D starts at ${await at()}`);
    await pg.click('button[aria-label="Previous shapes, down the neck"]'); await frames(pg);
    if (await at() !== '3:2 3:5 4:3 4:5 5:2 5:3') F(`C + D one step down is ${await at()}`);
    await settle(pg); await pg.screenshot({ path: path.join(OUT, 'explore-down.png') });
  }
  // Series: the header names the part; the last step links to the next part, and the last part starts over.
  const head = await pg.$eval('h1', h => h.textContent);
  if (head !== `Triad Pairs Part ${P.n}`) F(`${P.id}: header reads ${head}`);
  const last = await pg.$eval('#drop-nav > :last-child', e => [e.tagName, e.textContent, e.getAttribute('href')]);
  const next = PARTS.find(x => x.n === P.n + 1);
  if (next ? !(last[0] === 'A' && last[1] === 'Next lesson →' && last[2].endsWith(`lessons/${next.id}/index.html`)) : !(last[0] === 'BUTTON' && last[1] === 'Start over')) F(`${P.id}: last step's button: ${last}`);
  if (pg.errors) F(`${P.id}: page errors: ` + pg.errors.join(' | '));
  await pg.close();
}

(async () => {
  const env = await launch();
  for (const P of PARTS) if (!process.env.ONLY || process.env.ONLY === P.id) await part(env.b, env.site, P);
  await finish(env);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
