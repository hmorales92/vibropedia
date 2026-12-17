// Revisa el profesor interactivo: que cubra los 31 laboratorios en el orden del menú,
// que cada experimento use controles que existen con valores dentro de su
// rango, y que el panel funcione dentro de la app (abrir, avanzar, Probar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupDom, findBadValues } from './helpers/dom.mjs';

const env = setupDom();
const { TOUR_LABS } = await import('../js/tour/tour-content.js');
const { applyExperiment, TOUR_STEPS } = await import('../js/ui/tour.js');

const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const menu = [...appSrc.matchAll(/id: '(nivel\d)',[\s\S]*?sims: \[([\s\S]*?)\]/g)]
  .flatMap(([, level, sims]) => [...sims.matchAll(/\{ id: '([a-z0-9-]+)'/g)].map(m => `${level}/${m[1]}`));
const wait = ms => new Promise(r => setTimeout(r, ms));

test('el tour recorre los 31 laboratorios en el orden del menú', () => {
  assert.equal(menu.length, 31);
  assert.deepEqual(TOUR_LABS.map(l => l.route), menu);
  assert.equal(TOUR_STEPS.length, 33);
  for (const lab of TOUR_LABS) {
    assert.ok(lab.title && lab.what && lab.equation, `${lab.route}: falta texto`);
    assert.ok(lab.watch.length >= 2, `${lab.route}: pocas cosas que observar`);
    assert.ok(lab.experiments.length >= 2, `${lab.route}: pocos experimentos`);
    for (const e of lab.experiments) assert.ok(e.label && e.expect, `${lab.route}: experimento sin texto`);
  }
});

for (const lab of TOUR_LABS) {
  test(`experimentos de ${lab.route}`, async () => {
    const errors = [];
    const origError = console.error;
    console.error = (...a) => errors.push(a.join(' '));
    try {
      for (const exp of lab.experiments) {
        const where = `${lab.route} / ${exp.label}`;
        const c = document.getElementById('content');
        c.innerHTML = '';
        env.plots.clear();
        const mod = await import(`../js/simulators/${lab.route}.js`);
        const cleanup = mod.default(c);
        await wait(20);
        for (const [id, value] of Object.entries(exp.set || {})) {
          const el = c.querySelector(`#${id}`);
          assert.ok(el, `${where}: no existe el control ${id}`);
          if (el.type === 'range') {
            const [min, max, step] = [Number(el.min), Number(el.max), Number(el.step)];
            assert.ok(value >= min && value <= max, `${where}: ${id} = ${value} fuera de [${min}, ${max}]`);
            const k = (value - min) / step;
            assert.ok(Math.abs(k - Math.round(k)) < 1e-6, `${where}: ${id} = ${value} no cae en el paso ${step}`);
          }
        }
        if (exp.tab) assert.ok(c.querySelector(`.chart-tab[data-chart="${exp.tab}"]`), `${where}: no existe la pestaña ${exp.tab}`);
        if (exp.click) assert.ok(c.querySelector(`#${exp.click}`), `${where}: no existe el botón ${exp.click}`);

        await applyExperiment(c, exp);
        for (const [id, value] of Object.entries(exp.set || {})) {
          const el = c.querySelector(`#${id}`);
          if (el.type === 'range') assert.equal(Number(el.value), Number(value), `${where}: ${id} no quedó en ${value}`);
          else if (el.type === 'checkbox') assert.equal(el.checked, !!value, `${where}: ${id} no quedó en ${value}`);
          else assert.equal(el.value, String(value), `${where}: ${id} no quedó en ${value}`);
        }
        // Controls the experiment does not name are back at their defaults
        for (const el of c.querySelectorAll('input[type=range]')) {
          if (!(el.id in (exp.set || {})) && !exp.click) {
            assert.equal(Number(el.value), Number(el.defaultValue), `${where}: ${el.id} no volvió a su valor inicial`);
          }
        }
        if (exp.tab) assert.ok(c.querySelector(`.chart-tab[data-chart="${exp.tab}"]`).classList.contains('active'), `${where}: no abrió la pestaña`);
        await wait(300);
        assert.deepEqual(findBadValues(env.plots), [], `${where}: gráficas con NaN`);
        if (typeof cleanup === 'function') cleanup();
        env.stopTimers();
      }
    } finally {
      console.error = origError;
    }
    assert.deepEqual(errors, []);
  });
}

test('Probar parte de los valores iniciales aunque el usuario haya movido otros controles', async () => {
  const c = document.getElementById('content');
  c.innerHTML = '';
  const mod = await import('../js/simulators/nivel1/masa-resorte-amort.js');
  const cleanup = mod.default(c);
  const m = c.querySelector('#p-m');
  m.value = '7';
  m.dispatchEvent(new window.Event('input'));
  await applyExperiment(c, { set: { 'p-c': 20 } });
  assert.equal(m.value, '2');
  assert.equal(c.querySelector('#p-c').value, '20');
  await wait(150);
  assert.match(c.querySelector('#sim-info').textContent, /1\.0000/);
  cleanup();
  env.stopTimers();
});

test('el panel del tour funciona dentro de la app', async () => {
  // Load the real page: header, sidebar and the router
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(page)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  window.localStorage.clear();
  window.location.hash = '#/home';
  await import('../js/app.js');
  await wait(50);

  document.getElementById('home-tour').click();
  const panel = document.getElementById('tour');
  assert.ok(panel, 'no apareció el panel');
  assert.match(panel.textContent, /Bienvenido/);
  assert.ok(document.getElementById('app').classList.contains('tour-open'));

  panel.querySelector('[data-act="next"]').click();
  await wait(200);
  assert.equal(window.location.hash, '#/nivel1/masa-resorte');
  assert.match(panel.textContent, /Masa-resorte simple/);
  assert.match(panel.textContent, /Laboratorio 1 de 31/);
  // A new student starts the cycle at "Leer"
  assert.ok(panel.querySelector('.tour__tab[data-tab="read"]').classList.contains('active'));
  assert.ok(panel.querySelector('.lesson math'), 'la lección no tiene ecuaciones');
  panel.querySelector('[data-act="read-done"]').click();
  assert.ok(panel.querySelector('.tour__tab[data-tab="sim"]').classList.contains('active'));
  assert.ok(panel.querySelector('.tour__exp-predict'), 'falta la invitación a predecir');

  panel.querySelector('.tour__try[data-exp="0"]').click();
  await wait(400);
  assert.equal(document.getElementById('p-k').value, '200');
  assert.match(document.getElementById('sim-info').textContent, /10\.000/);
  assert.ok(panel.querySelector('.tour__exp-expect'), 'no apareció la explicación tras Probar');

  // Verificar: answer every question right and the laboratory is understood
  const { LESSONS } = await import('../js/lessons/index.js');
  const quiz = LESSONS['nivel1/masa-resorte'].quiz;
  panel.querySelector('[data-act="to-verify"]').click();
  quiz.forEach((q, i) => {
    if (q.type === 'num') {
      const el = panel.querySelector(`input[data-q="${i}"]`);
      el.value = String(q.answer);
      el.dispatchEvent(new window.Event('input', { bubbles: true }));
    } else {
      const el = panel.querySelector(`input[data-q="${i}"][value="${q.answer}"]`);
      el.checked = true;
      el.dispatchEvent(new window.Event('change', { bubbles: true }));
    }
  });
  panel.querySelector('[data-act="quiz-check"]').click();
  assert.match(panel.textContent, new RegExp(`${quiz.length} de ${quiz.length} correctas`));
  const prog = JSON.parse(window.localStorage.getItem('vibropedia.progress'))['nivel1/masa-resorte'];
  assert.ok(prog.read && prog.sim && prog.passed, 'el progreso no quedó guardado');

  // Opening another laboratory from the menu moves the tour with the user
  window.location.hash = '#/nivel5/rotor-desbalanceado';
  await wait(250);
  assert.match(panel.textContent, /Rotor desbalanceado/);
  assert.equal(JSON.parse(window.localStorage.getItem('vibropedia.tour')).index, 18);

  // Minimise, expand and close
  panel.querySelector('[data-act="minimize"]').click();
  assert.ok(panel.classList.contains('tour--min'));
  assert.ok(!document.getElementById('app').classList.contains('tour-open'));
  panel.querySelector('[data-act="expand"]').click();
  assert.match(panel.textContent, /Rotor/);
  panel.querySelector('[data-act="close"]').click();
  assert.equal(document.getElementById('tour'), null);

  // The header button reopens it at the laboratory on screen
  document.getElementById('tour-btn').click();
  assert.match(document.getElementById('tour').textContent, /Rotor desbalanceado/);
  document.querySelector('#tour [data-act="close"]').click();
  env.stopTimers();
});

test('Duffing: la respuesta periódica da un punto de Poincaré y la caótica una nube', async () => {
  const lab = TOUR_LABS.find(l => l.route === 'nivel5/vibracion-no-lineal');
  const clusters = async exp => {
    const c = document.getElementById('content');
    c.innerHTML = '';
    env.plots.clear();
    const mod = await import('../js/simulators/nivel5/vibracion-no-lineal.js');
    const cleanup = mod.default(c);
    await applyExperiment(c, exp);
    await wait(300);
    const { x, y } = env.plots.get('plot-poincare').data[0];
    const found = [];
    x.forEach((xi, i) => {
      if (!found.some(([a, b]) => Math.hypot(a - xi, b - y[i]) < 0.05)) found.push([xi, y[i]]);
    });
    cleanup();
    env.stopTimers();
    return { n: x.length, distinct: found.length };
  };
  const periodic = await clusters(lab.experiments.find(e => e.label === 'Duffing periódico'));
  const chaotic = await clusters(lab.experiments.find(e => e.label === 'Duffing caótico'));
  assert.ok(periodic.n >= 40, `pocos puntos: ${periodic.n}`);
  assert.equal(periodic.distinct, 1);
  assert.ok(chaotic.distinct > 40, `la nube caótica tiene solo ${chaotic.distinct} puntos distintos`);
});
