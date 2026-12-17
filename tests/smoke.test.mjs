// Monta los 18 simuladores en un DOM simulado y revisa que no fallen y que
// ninguna gráfica tenga valores NaN o infinitos. Requiere `npm install` (jsdom).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupDom, findBadValues } from './helpers/dom.mjs';

const env = setupDom();
const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const sims = [...appSrc.matchAll(/'(nivel\d)\/([a-z0-9-]+)': \(\) => import\('\.\/simulators\/\1\/\2\.js'\)/g)]
  .map(m => `${m[1]}/${m[2]}`);
const levelIds = [...appSrc.matchAll(/\{ id: '([a-z0-9-]+)', label:/g)].map(m => m[1]);

const wait = ms => new Promise(r => setTimeout(r, ms));

test('cada simulador del menú tiene su cargador', () => {
  assert.equal(sims.length, 18);
  const simIds = sims.map(s => s.split('/')[1]);
  for (const id of levelIds) assert.ok(simIds.includes(id), `falta cargador para ${id}`);
});

for (const sim of sims) {
  test(`monta ${sim} sin errores ni NaN`, async () => {
    const container = document.getElementById('content');
    container.innerHTML = '';
    env.plots.clear();
    const errors = [];
    const origError = console.error;
    console.error = (...a) => errors.push(a.join(' '));
    try {
      const mod = await import(`../js/simulators/${sim}.js`);
      const cleanup = mod.default(container);
      await wait(20);
      // Move every select through all its options to exercise each branch
      for (const sel of container.querySelectorAll('select')) {
        for (const opt of sel.options) {
          sel.value = opt.value;
          sel.dispatchEvent(new window.Event('change'));
          await wait(260);
          const bad = findBadValues(env.plots);
          assert.deepEqual(bad, [], `${sim} con ${sel.id}=${opt.value}`);
        }
      }
      // All sliders at their minimum, then all at their maximum
      for (const end of ['min', 'max']) {
        for (const sl of container.querySelectorAll('input[type=range]')) {
          sl.value = sl[end];
          sl.dispatchEvent(new window.Event('input'));
        }
        await wait(260);
        assert.deepEqual(findBadValues(env.plots), [], `${sim} con todos los deslizadores en ${end}`);
      }
      // Hardest corner for explicit integration: light masses, everything else
      // (stiffness, damping, forcing) at its maximum
      for (const sl of container.querySelectorAll('input[type=range]')) {
        const label = sl.closest('.control')?.textContent || '';
        sl.value = /masa/i.test(label) ? sl.min : sl.max;
        sl.dispatchEvent(new window.Event('input'));
      }
      await wait(260);
      assert.deepEqual(findBadValues(env.plots), [], `${sim} con masas mínimas y lo demás al máximo`);
      // Click every chart tab
      for (const tab of container.querySelectorAll('.chart-tab')) tab.click();
      assert.ok(env.plots.size > 0, 'no dibujó ninguna gráfica');
      assert.deepEqual(findBadValues(env.plots), []);
      if (typeof cleanup === 'function') cleanup();
    } finally {
      console.error = origError;
      env.stopTimers();
    }
    assert.deepEqual(errors, []);
  });
}
