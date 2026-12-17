// Monta cada laboratorio en inglés y revisa que no quede texto en español en
// la página ni en las gráficas (js/i18n/en.js), y que el tour y las lecciones
// tengan su versión en inglés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupDom } from './helpers/dom.mjs';

const env = setupDom();
const { setSettings } = await import('../js/ui/settings.js');
const { watch, t } = await import('../js/i18n/i18n.js');
const { TOUR_LABS } = await import('../js/tour/tour-content.js');
const { TOUR_EN } = await import('../js/tour/tour-content-en.js');

const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const sims = [...appSrc.matchAll(/'(nivel\d)\/([a-z0-9-]+)': \(\) => import\(/g)].map(m => `${m[1]}/${m[2]}`);
const wait = ms => new Promise(r => setTimeout(r, ms));

// Spanish words and letters that do not occur in the English interface
const SPANISH = /[áéíóúñ¿¡]|\b(de|la|el|los|las|del|que|por|para|una|en|con|se|al|es|y)\b/i;
const ALLOWED = /Poincaré|Den Hartog|X-Y|\bX and Y\b|from X to Y|\(sinθ\)|\b[xyXY]\b(?=\s*[('·/=:,-]|\s*$)/g;
const isSpanish = s => SPANISH.test(s.replace(ALLOWED, ''));

test('el diccionario traduce frases con números', () => {
  setSettings({ lang: 'en' });
  assert.equal(t('Masa (m)'), 'Mass (m)');
  assert.equal(t('Pesos instalados: Plano 1: 43.1 g en 248°'), 'Weights installed: Plane 1: 43.1 g at 248°');
  assert.equal(t('1X en C2 X ='), '1X at C2 X =');
  setSettings({ lang: 'es' });
  assert.equal(t('Masa (m)'), 'Masa (m)');
});

test('el tour tiene texto en inglés para cada laboratorio', () => {
  for (const key of ['@intro', '@outro']) assert.ok(TOUR_EN[key]?.title && TOUR_EN[key]?.body, `falta ${key}`);
  for (const lab of TOUR_LABS) {
    const en = TOUR_EN[lab.route];
    assert.ok(en, `falta el tour en inglés de ${lab.route}`);
    assert.ok(en.title && en.what && en.equation, `${lab.route}: título, qué o ecuación`);
    assert.equal(en.watch?.length, lab.watch.length, `${lab.route}: watch`);
    assert.equal(en.experiments?.length, lab.experiments.length, `${lab.route}: número de experimentos`);
    en.experiments.forEach((e, i) => {
      assert.ok(e.label && e.expect, `${lab.route} #${i}: label/expect`);
      assert.ok(!isSpanish(e.label + ' ' + e.expect), `${lab.route} #${i}: parece español`);
    });
  }
});

for (const sim of sims) {
  test(`${sim} se ve en inglés`, async () => {
    setSettings({ lang: 'en' });
    const c = document.getElementById('content');
    c.innerHTML = '';
    env.plots.clear();
    const stop = watch(c);
    const left = new Set();
    const scan = () => {
      const w = document.createTreeWalker(c, 4);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (isSpanish(n.data)) left.add(n.data.trim());
      for (const [, fig] of env.plots) {
        const walk = v => {
          if (typeof v === 'string') { if (isSpanish(v)) left.add(v); }
          else if (Array.isArray(v)) { if (v.length < 50) v.forEach(walk); }
          else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['x', 'y', 'z', 'font', 'hovertemplate'].includes(k)) walk(x);
        };
        walk(fig);
      }
    };
    const mod = await import(`../js/simulators/${sim}.js`);
    const cleanup = mod.default(c);
    await wait(120); scan();
    for (const sel of c.querySelectorAll('select')) for (const o of sel.options) {
      sel.value = o.value; sel.dispatchEvent(new window.Event('change')); await wait(160); scan();
    }
    for (const b of c.querySelectorAll('.chart-tab')) { b.click(); await wait(80); scan(); }
    if (typeof cleanup === 'function') cleanup();
    stop(); env.stopTimers();
    setSettings({ lang: 'es' });
    assert.deepEqual([...left], [], 'texto sin traducir (agregarlo a js/i18n/en.js)');
  });
}
