// Settings has a Sound length choice in every lesson (0.7 s / 0.95 s / 3.1 s note length, 0.95 s by default); the choice is remembered, and a longer setting keeps Hear it
// pressed for longer than a shorter one.
const { launch, open, frames, LESSONS, runner, all } = require('./helpers');
(async () => {
  const env = await launch(['--autoplay-policy=no-user-gesture-required']); const { F, finish } = runner('sound length');
  await all(LESSONS.map(L => async () => {
    const sel = L.id === 'dominant-pentatonics' ? '#nine-length' : '#drop-length';
    const pg = await open(env.b, env.site, L.id, { w: 390, h: 700, hash: '#s2' });
    const read = () => pg.$eval(sel, e => ({ v: e.value, opts: [...e.options].map(o => o.value + ':' + o.textContent) })).catch(() => null);
    let r = await read();
    if (!r) { F(`${L.id}: no sound length select in Settings`); await pg.close(); return; }
    if (r.v !== 'medium') F(`${L.id}: default is ${r.v}, want medium`);
    if (r.opts.join() !== 'short:Note length: 0.7 s,medium:Note length: 0.95 s,full:Note length: 3.1 s (full)') F(`${L.id}: options are ${r.opts.join()}`);
    // how long Hear it stays pressed at each length
    const held = async id => {
      await pg.select(sel, id);
      await pg.evaluate(h => document.querySelector(h).click(), L.hear);
      const t0 = Date.now();
      await pg.waitForFunction(h => document.querySelector(h).getAttribute('aria-pressed') === 'true', { timeout: 3000 }, L.hear).catch(() => {});
      await pg.waitForFunction(h => document.querySelector(h).getAttribute('aria-pressed') !== 'true', { timeout: 15000 }, L.hear).catch(() => {});
      return Date.now() - t0;
    };
    const sh = await held('short'), fu = await held('full');
    if (!(fu > sh + 100)) F(`${L.id}: the 3.1 s setting (${fu} ms) is not longer than the 0.7 s setting (${sh} ms)`);
    // remembered: a fresh page opens on the last choice
    await pg.select(sel, 'short'); await frames(pg); await pg.close();
    const pg2 = await open(env.b, env.site, L.id, { w: 390, h: 700, hash: '#s2' });
    r = await pg2.$eval(sel, e => e.value).catch(() => null);
    if (r !== 'short') F(`${L.id}: the choice was not remembered (got ${r})`);
    (pg2.errors || []).forEach(e => F(`${L.id} pageerror ${e}`));
    await pg2.close();
  }));
  await finish(env);
})();
