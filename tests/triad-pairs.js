// Triad pairs lesson in the browser: every beat of every step at 390x700 (phone fit, no sideways scroll, the board stays put between beats,
// six coloured dots in two colours, no page errors), the same at 320 for overflow, each chord in Explore, and a screenshot of each beat
// in renders/triad-pairs/. Run from tests/: CHROME=... node triad-pairs.js
const path = require('path'), fs = require('fs');
const { launch, open, go, frames, settle, runner } = require('./helpers');
const { F, finish } = runner('triad-pairs');
const OUT = path.resolve(__dirname, '../renders/triad-pairs');
fs.mkdirSync(OUT, { recursive: true });
const BLUE = 'rgb(36, 72, 216)', ORANGE = 'rgb(210, 74, 28)', INK = 'rgb(77, 53, 51)';

(async () => {
  const env = await launch();
  const { b, site } = env;
  const pg = await open(b, site, 'triad-pairs', { w: 390, h: 700, mobile: true });
  const steps = await pg.evaluate(() => document.querySelectorAll('nav[aria-label="Lesson steps"] button').length);
  if (steps !== 6) F(`${steps} steps`);
  const state = () => pg.evaluate(() => {
    const board = document.querySelector('#drop-board').getBoundingClientRect();
    const hear = document.querySelector('#drop-hear').getBoundingClientRect();
    const nav = document.querySelector('#drop-nav').getBoundingClientRect();
    const dots = [...document.querySelectorAll('#drop-board g[data-voice] circle[data-dot]')].map(c => getComputedStyle(c).fill);
    const text = document.querySelector('.drop-card p').textContent;
    return { boardTop: Math.round(board.top + scrollY), hearBottom: Math.round(hear.bottom), navTop: Math.round(nav.top), overflow: document.documentElement.scrollWidth > innerWidth, dots, text, title: (document.querySelector('#drop-name-title') || { textContent: '' }).textContent, beats: (() => { const e = document.querySelector('[aria-label^="Part"]'); return e ? +e.getAttribute('aria-label').split(' of ')[1] : 1; })() };
  });
  for (let s = 1; s <= 6; s++) {
    await go(pg, `#s${s}`);
    const n = (await state()).beats;
    let top = null;
    for (let bt = 0; bt < n; bt++) {
      await go(pg, `#s${s}${bt ? 'b' + (bt + 1) : ''}`);
      await settle(pg);
      const st = await state();
      if (st.overflow) F(`s${s}b${bt + 1}: sideways scroll at 390`);
      if (top !== null && st.boardTop !== top) F(`s${s}b${bt + 1}: board moved ${top} -> ${st.boardTop}`);
      top = st.boardTop;
      if (st.hearBottom > st.navTop) F(`s${s}b${bt + 1}: Hear it (${st.hearBottom}) under the nav bar (${st.navTop})`);
      // Why's first beat is the key's Dorian in one position, all in ink; Build's last is the six notes in one position, blue and orange.
      const plain = s === 1 && bt === 0, box = plain || (s === 2 && bt === 2) || s === 5 || s === 6, climb = s === 4 && bt === n - 1;
      if (plain ? st.dots.some(f => f !== INK) : st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`s${s}b${bt + 1}: dot colours ${[...new Set(st.dots)]}`);
      if (box && st.dots.length < 12) F(`s${s}b${bt + 1}: only ${st.dots.length} dots in the position`);
      if (!box && st.dots.length !== (climb ? 9 : 6)) F(`s${s}b${bt + 1}: ${st.dots.length} dots`);
      if (!box && (st.dots.filter(f => f === BLUE).length !== 3)) F(`s${s}b${bt + 1}: not three blue dots`);
      if (/undefined|NaN/.test(st.text + st.title)) F(`s${s}b${bt + 1}: ${st.text}`);
      console.log(`s${s}b${bt + 1}  ${st.title.padEnd(10)} hear ${st.hearBottom}/${st.navTop}  ${st.text}`);
      await pg.screenshot({ path: path.join(OUT, `s${s}b${bt + 1}.png`) });
    }
  }
  // Explore: every pair and every chord under it. Each opens on the whole scale (twelve or more dots in two colours) inside the board, the text names the pair and the chord,
  // nothing is clipped, and the board never moves.
  // Part 1: one pair (no pair row) over the four chords of its key.
  const PAIRS = { maj: ['C + D', ['A-7', 'D7', 'E-7(♭13)', 'F♯\uE18F7']] };
  for (const [w, h, tag] of [[390, 700, ''], [320, 640, '-320']]) {
    await pg.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    await go(pg, '#s6');
    await settle(pg);
    let exTop = null;
    for (const [id, [pairName, chords]] of Object.entries(PAIRS)) {
      if (await pg.$('#drop-uses [aria-label="Pair"]')) F(`explore${tag}: a pair row in a part with one pair`);
      const n = await pg.$$eval('#drop-uses button[data-over]', bs => bs.length);
      if (n !== chords.length) F(`explore${tag} ${id}: ${n} chords`);
      for (let j = 0; j < chords.length; j++) {
        await pg.click(`#drop-uses button[data-over="${j}"]`); await settle(pg);
        const st = await state();
        const ex = await pg.evaluate(() => ({
          clipped: [...document.querySelectorAll('#drop-uses button')].some(b => b.scrollWidth > b.clientWidth + 1),
          inView: [...document.querySelectorAll('#drop-board g[data-voice]')].every(g => { const r = g.getBoundingClientRect(), bd = document.querySelector('#drop-board').getBoundingClientRect(); return r.left >= bd.left + 20 && r.right <= bd.right + 1; }),
        }));
        const t = `explore${tag} ${id} ${chords[j]}`;
        if (!st.text.includes(`Over ${chords[j]}:`)) F(`${t}: chord not in the text`);
        if (ex.clipped) F(`${t}: a name is clipped at ${w}`);
        if (!ex.inView) F(`${t}: a dot outside the board`);
        if (st.dots.length < 12 || st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`${t}: ${st.dots.length} dots, ${[...new Set(st.dots)]}`);
        if (st.overflow) F(`${t}: sideways scroll`);
        if (exTop !== null && st.boardTop !== exTop) F(`${t}: board moved ${exTop} -> ${st.boardTop}`);
        exTop = st.boardTop;
        if (st.hearBottom > st.navTop) F(`${t}: Hear it (${st.hearBottom}) under the nav bar (${st.navTop})`);
        if (/undefined|NaN/.test(st.text)) F(`${t}: ${st.text}`);
        if (!tag) console.log(`${t} hear ${st.hearBottom}/${st.navTop}  ${st.text}`);
        if (j === 0 || !tag) { await settle(pg); await pg.screenshot({ path: path.join(OUT, `explore${tag}-${id}-${j + 1}.png`) }); }
      }
    }
  }
  // The Scale tab (first, and where Explore opens): the pair's whole six-note scale in the current position, in two colours; then a string set.
  await pg.setViewport({ width: 390, height: 700, isMobile: true, hasTouch: true }); await go(pg, '#s6'); await settle(pg);
  {
    const sel = await pg.$eval('[aria-label="Strings"] button:first-child', b => b.getAttribute('aria-checked'));
    if (sel !== 'true') F('Explore does not open on the Scale tab');
    const st = await state();
    if (st.dots.length < 12 || st.dots.some(f => f !== BLUE && f !== ORANGE)) F(`Scale tab: ${st.dots.length} dots, ${[...new Set(st.dots)]}`);
    if (st.hearBottom > st.navTop) F('Scale tab: Hear it under the nav bar');
    await pg.screenshot({ path: path.join(OUT, 'explore-scale.png') });
    await pg.click('button[aria-label="Next shapes, up the neck"]'); await frames(pg);
    if ((await state()).dots.length < 12) F('Scale tab: the position up the neck lost its notes');
    await pg.click('[aria-label="Strings"] button:nth-child(5)'); await settle(pg);
    { const st = await state(); if (st.dots.length !== 6 || st.dots.filter(f => f === BLUE).length !== 3) F('on G B E: not the two triads'); }
  }
  await pg.setViewport({ width: 390, height: 700, isMobile: true, hasTouch: true }); await frames(pg);
  // C + D starts at C xxx553 + D xxx775; one step down the neck is C xxx553 + D xxx232 (the D in second inversion, below the C).
  await go(pg, '#s6'); await settle(pg);
  await go(pg, '#s5'); await go(pg, '#s6'); await settle(pg);
  await pg.click('[aria-label="Strings"] button:nth-child(5)'); await settle(pg);
  const at = () => pg.evaluate(() => [...document.querySelectorAll('#drop-board g[data-voice]')].map(g => `${g.getAttribute('data-s')}:${g.getAttribute('data-f')}`).sort().join(' '));
  if (await at() !== '3:5 3:7 4:5 4:7 5:3 5:5') F(`C + D starts at ${await at()}`);
  await pg.click('button[aria-label="Previous shapes, down the neck"]'); await frames(pg);
  if (await at() !== '3:2 3:5 4:3 4:5 5:2 5:3') F(`C + D one step down is ${await at()}`);
  await settle(pg); await pg.screenshot({ path: path.join(OUT, 'explore-down.png') });
  // Walk the neck with the arrows.
  for (let j = 0; j < 4; j++) { await pg.click('button[aria-label="Next shapes, up the neck"]'); await frames(pg); }
  await settle(pg);
  await pg.screenshot({ path: path.join(OUT, 'explore-up.png') });
  // Series: the header names the part; with no part 2 built yet the last step starts over (with one, it is a link to the next lesson).
  const head = await pg.$eval('h1', h => h.textContent);
  if (head !== 'Triad Pairs Part 1') F(`header reads ${head}`);
  const last = await pg.$eval('#drop-nav > :last-child', e => [e.tagName, e.textContent, e.getAttribute('href')]);
  if (!(last[0] === 'BUTTON' && last[1] === 'Start over') && !(last[0] === 'A' && last[1] === 'Next lesson →' && /lessons\/triad-pairs-[^/]+\/index\.html$/.test(last[2]))) F(`last step's button: ${last}`);
  if (pg.errors) F('page errors: ' + pg.errors.join(' | '));
  // 320 wide: no sideways scroll on any step.
  const small = await open(b, site, 'triad-pairs', { w: 320, h: 640, mobile: true });
  for (let s = 1; s <= 6; s++) {
    await go(small, `#s${s}`);
    if (await small.evaluate(() => document.documentElement.scrollWidth > innerWidth)) F(`s${s}: sideways scroll at 320`);
  }
  await small.screenshot({ path: path.join(OUT, 'explore-320.png') });
  await finish(env);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
