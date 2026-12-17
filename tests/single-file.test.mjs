// Revisa el archivo único dist/Vibropedia.html (correr antes `npm run build`):
// que no dependa de nada externo y que el código empaquetado abra los 31
// simuladores. Plotly se reemplaza por un registrador (jsdom no dibuja SVG).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const file = new URL('../dist/Vibropedia.html', import.meta.url);
const exists = existsSync(file);
const html = exists ? readFileSync(file, 'utf8') : '';
const wait = ms => new Promise(r => setTimeout(r, ms));

test('existe dist/Vibropedia.html (npm run build)', () => {
  assert.ok(exists, 'falta dist/Vibropedia.html: corre npm run build');
});

test('no carga nada de fuera del archivo', { skip: !exists }, () => {
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'hay un <script src>');
  assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"/i, 'hay una hoja de estilo externa');
  assert.doesNotMatch(html, /type="module"/i, 'quedó un módulo ES (no abre con file://)');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 2, 'se esperan dos scripts: Plotly y la app');
  assert.match(scripts[0], /plotly\.js \(cartesian - minified\) v2\.27\.0/);
  assert.doesNotMatch(scripts[1], /\bimport\s*\(/, 'quedó un import() dinámico');
});

test('el código empaquetado abre los 31 simuladores sin errores', { skip: !exists }, async () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const bodyHtml = html.replace(/<script>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(bodyHtml, { url: 'file:///Vibropedia.html', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  const errors = [];
  window.addEventListener('error', e => errors.push(e.message));
  window.console.error = (...a) => errors.push(a.join(' '));
  const ctx = new Proxy({}, { get: (t, p) => (p in t ? t[p] : p === 'measureText' ? () => ({ width: 10 }) : p.startsWith?.('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, p, v) => ((t[p] = v), true) });
  window.HTMLCanvasElement.prototype.getContext = () => ctx;
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const plots = new Map();
  const node = el => (typeof el === 'string' ? window.document.getElementById(el) : el);
  window.Plotly = {
    newPlot(el, data) { const n = node(el); n.classList.add('js-plotly-plot'); plots.set(n.id, data); return Promise.resolve(n); },
    react(el, data) { return this.newPlot(el, data); },
    purge(el) { const n = node(el); if (n) plots.delete(n.id); },
    Plots: { resize() {} },
  };
  window.eval(scripts[1]);
  await wait(50);
  const routes = [...window.document.querySelectorAll('[data-route]')]
    .map(a => a.dataset.route).filter(r => r.includes('nivel'));
  assert.equal(new Set(routes).size, 31);
  for (const r of new Set(routes)) {
    plots.clear();
    window.location.hash = r;
    await wait(150);
    const content = window.document.getElementById('content').textContent;
    assert.doesNotMatch(content, /no encontrado|Error cargando/i, `${r}: ${content.slice(0, 120)}`);
    assert.ok(plots.size > 0, `${r} no dibujó gráficas`);
  }
  // The interactive teacher is part of the bundle: open it on the rotor, read, try an experiment
  window.location.hash = '#/nivel5/rotor-desbalanceado';
  await wait(150);
  window.document.getElementById('tour-btn').click();
  const panel = window.document.getElementById('tour');
  assert.ok(panel, 'el botón Tour no abrió el panel');
  assert.match(panel.textContent, /Laboratorio \d+ de 31/);
  assert.ok(panel.querySelector('.lesson math'), 'la lección no trae ecuaciones MathML');
  const rpm = window.document.getElementById('p-rpm');
  panel.querySelector('[data-act="read-done"]').click();
  panel.querySelector('.tour__try').click();
  await wait(300);
  assert.equal(rpm.value, '250', 'Probar no aplicó el experimento');
  window.close();
  assert.deepEqual(errors, []);
});
