// ===== Simulador: Balanceo en campo por coeficientes de influencia =====
// Rotor lineal con dos sensores (cojinetes 1 y 2) y dos planos de corrección.
// La planta H (µm pp por gramo) y el desbalance inicial están ocultos, como
// en una máquina real: solo se ven las corridas. Con un peso de prueba por
// plano se estiman los coeficientes de influencia y se calcula la corrección
// W = −H⁻¹·V₀ (dos planos) o W = −V₀/H (un plano). Fases según la convención
// de Bently Nevada: retraso desde el Keyphasor, ángulos de los pesos medidos
// contra la rotación desde la marca.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { balanceSinglePlane, balanceTwoPlane, rotorResponse, splitWeight } from '../../engine/rotordyn.js';
import { rng, gaussian } from '../../engine/signal.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'polar', label: 'Gráfica polar de las corridas' },
  { id: 'weights', label: 'Pesos de prueba y corrección' },
  { id: 'bars', label: 'Amplitud por corrida' },
];

// Hidden plant: response in µm pp per gram (sensor i, plane j), at the
// balancing speed. Plane 1 near bearing 1, plane 2 near bearing 2.
const PLANTS = {
  rigid: { label: 'Rotor rígido entre cojinetes (poco acoplamiento)', H: [[{ amp: 1.2, deg: 110 }, { amp: 0.35, deg: 150 }], [{ amp: 0.3, deg: 140 }, { amp: 1.0, deg: 95 }]] },
  coupled: { label: 'Rotor con fuerte efecto cruzado', H: [[{ amp: 1.0, deg: 80 }, { amp: 0.8, deg: 230 }], [{ amp: 0.75, deg: 250 }, { amp: 0.9, deg: 70 }]] },
};
const SENSORS = ['Cojinete 1', 'Cojinete 2'];
const polarXY = (amp, d) => [amp * Math.sin(d * Math.PI / 180), amp * Math.cos(d * Math.PI / 180)];
const fv = v => `${fmtNum(v.amp, 3)} ∠ ${fmtNum(v.deg % 360, 3)}°`;

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Balanceo en campo en uno y dos planos',
    subtitle: 'Método de coeficientes de influencia: corrida inicial, pesos de prueba, corrección y vibración residual',
    equation: 'H = (V₁ − V₀)/T &nbsp;&nbsp; W = −V₀/H &nbsp;&nbsp; dos planos: W = −H⁻¹·V₀',
    tabs: TABS,
    note: 'Planta y desbalance inicial ficticios (didácticos). Fase: retraso desde el Keyphasor; ángulo de los pesos contra la rotación desde la marca. En la gráfica polar el 0° está arriba y los ángulos crecen contra la rotación (rotor girando en sentido antihorario visto desde el lado de la sonda).',
  });
  const tablePanel = document.createElement('div');
  tablePanel.className = 'panel';
  tablePanel.innerHTML = '<div class="panel__title">Hoja de balanceo</div><div id="bal-table"></div>';
  container.querySelector('.simulator').appendChild(tablePanel);

  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-mode', label: 'Método', value: 'two', onChange: live,
    options: [{ value: 'one', text: 'Un plano (plano 1, cojinete 1)' }, { value: 'two', text: 'Dos planos, dos sensores' }] }));
  g.appendChild(createSelect({ id: 'p-plant', label: 'Rotor', value: 'rigid', onChange: live,
    options: Object.entries(PLANTS).map(([value, p]) => ({ value, text: p.label })) }));
  g.appendChild(createSlider({ id: 'p-u1', label: 'Desbalance real en el plano 1 (oculto en campo)', min: 0, max: 100, value: 40, step: 1, unit: 'g', onChange: live }));
  g.appendChild(createSlider({ id: 'p-u1a', label: 'Ángulo del desbalance del plano 1', min: 0, max: 355, value: 70, step: 5, unit: '°', onChange: live }));
  g.appendChild(createSlider({ id: 'p-u2', label: 'Desbalance real en el plano 2 (oculto en campo)', min: 0, max: 100, value: 25, step: 1, unit: 'g', onChange: live }));
  g.appendChild(createSlider({ id: 'p-u2a', label: 'Ángulo del desbalance del plano 2', min: 0, max: 355, value: 250, step: 5, unit: '°', onChange: live }));
  g.appendChild(createSlider({ id: 'p-tw', label: 'Peso de prueba', min: 2, max: 80, value: 20, step: 1, unit: 'g', onChange: live }));
  g.appendChild(createSlider({ id: 'p-ta', label: 'Ángulo del peso de prueba', min: 0, max: 355, value: 0, step: 5, unit: '°', onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Repetibilidad de la medición', min: 0, max: 20, value: 2, step: 1, unit: '%', onChange: live }));
  g.appendChild(createSelect({ id: 'p-holes', label: 'Dónde se puede poner el peso', value: '0', onChange: live,
    options: [{ value: '0', text: 'En cualquier ángulo' }, { value: '8', text: '8 agujeros' }, { value: '12', text: '12 agujeros' }, { value: '16', text: '16 agujeros' }] }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const two = getSelect('p-mode') === 'two';
    const H = PLANTS[getSelect('p-plant')].H;
    const U = [{ amp: getValue('p-u1'), deg: getValue('p-u1a') }, { amp: getValue('p-u2'), deg: getValue('p-u2a') }];
    const T = { amp: getValue('p-tw'), deg: getValue('p-ta') };
    const noise = getValue('p-noise') / 100;
    const nHoles = Number(getSelect('p-holes'));
    const randn = gaussian(rng(7));
    const zero = [{ amp: 0, deg: 0 }, { amp: 0, deg: 0 }];
    // one measurement: true response plus a random vector of noise·|V|
    const measure = weights => rotorResponse(H, weights, zero).map(v => {
      const e = noise * v.amp;
      const xy = polarXY(v.amp, v.deg);
      const x = xy[0] + e * randn(), y = xy[1] + e * randn();
      let d = Math.atan2(x, y) * 180 / Math.PI; if (d < 0) d += 360;
      return { amp: Math.hypot(x, y), deg: d };
    });
    const run0 = measure(U);
    const run1 = measure([addW(U[0], T), U[1]]);
    const run2 = two ? measure([U[0], addW(U[1], T)]) : null;

    let W, Hest;
    if (two) {
      const r = balanceTwoPlane(run0, run1, run2, T, T);
      W = [r.W1, r.W2]; Hest = r.H;
    } else {
      const r = balanceSinglePlane(run0[0], run1[0], T);
      W = [r.correction, { amp: 0, deg: 0 }]; Hest = [[r.H]];
    }
    // weights actually installed: split into holes if needed
    const placed = W.map(w => (nHoles && w.amp > 0 ? splitWeight(w, nHoles) : w.amp > 0 ? [{ hole: null, deg: w.deg, amp: w.amp }] : []));
    const installed = U.map((u, j) => placed[j].reduce((acc, p) => addW(acc, p), u));
    const residual = rotorResponse(H, installed, zero);
    const trueV0 = rotorResponse(H, U, zero);

    // trial-weight effect: ≥ 30 % in amplitude or ≥ 30° in phase is the usual rule
    const effect = (a, b) => ({ dA: Math.abs(b.amp - a.amp) / a.amp, dP: Math.abs(((b.deg - a.deg + 540) % 360) - 180) });
    const e1 = effect(run0[0], run1[0]);
    const e2 = two ? effect(run0[1], run2[1]) : null;
    const weak = [e1, e2].filter(Boolean).some(e => e.dA < 0.3 && e.dP < 30);

    const red = residual.map((r, i) => 100 * (1 - r.amp / trueV0[i].amp));
    let info = '';
    info += chip('Corrección plano 1 =', `${fmtNum(W[0].amp, 3)} g ∠ ${fmtNum(W[0].deg, 3)}°`);
    if (two) info += chip('Corrección plano 2 =', `${fmtNum(W[1].amp, 3)} g ∠ ${fmtNum(W[1].deg, 3)}°`);
    const change = r => (r >= 0 ? `${fmtNum(r, 3)} % menos` : `${fmtNum(-r, 3)} % más`);
    info += chip('Residual cojinete 1 =', `${fmtNum(residual[0].amp, 3)} µm pp (${change(red[0])})`);
    info += chip('Residual cojinete 2 =', `${fmtNum(residual[1].amp, 3)} µm pp (${change(red[1])})`);
    info += weak ? badge('El peso de prueba cambia poco la vibración: el ruido domina la estimación', 'warn')
      : badge('Efecto del peso de prueba suficiente', 'ok');
    if (!two && trueV0[1].amp > 0 && red[1] < 50) info += badge('Un plano no corrige el cojinete 2: hay desbalance de par', 'warn');
    if (Math.max(...residual.map(r => r.amp)) < 0.15 * Math.max(...trueV0.map(r => r.amp))) info += badge('Balanceo logrado', 'ok');
    page.info.innerHTML = info;

    const runs = [['Corrida inicial V₀', run0], ['Prueba en plano 1', run1]];
    if (two) runs.push(['Prueba en plano 2', run2]);
    runs.push(['Después de corregir', residual]);
    const hRows = two
      ? `<tr><td>H₁₁ / H₁₂</td><td>${fv(Hest[0][0])}</td><td>${fv(Hest[0][1])}</td></tr><tr><td>H₂₁ / H₂₂</td><td>${fv(Hest[1][0])}</td><td>${fv(Hest[1][1])}</td></tr>`
      : `<tr><td>H₁₁</td><td>${fv(Hest[0][0])}</td><td>—</td></tr>`;
    const placedTxt = placed.map((ps, j) => (ps.length ? `Plano ${j + 1}: ` + ps.map(p => `${fmtNum(p.amp, 3)} g en ${p.hole == null ? '' : `agujero ${p.hole + 1}, `}${fmtNum(p.deg, 3)}°`).join(' + ') : '')).filter(Boolean).join('<br>');
    container.querySelector('#bal-table').innerHTML = `<table class="sim-table">
      <thead><tr><th>Corrida</th><th>Cojinete 1 (µm pp ∠ °)</th><th>Cojinete 2 (µm pp ∠ °)</th></tr></thead>
      <tbody>${runs.map(([n, r]) => `<tr><td>${n}</td><td class="num">${fv(r[0])}</td><td class="num">${fv(r[1])}</td></tr>`).join('')}</tbody></table>
      <table class="sim-table" style="margin-top:10px"><thead><tr><th>Coeficientes de influencia (µm pp/g)</th><th>Plano 1</th><th>Plano 2</th></tr></thead><tbody>${hRows}</tbody></table>
      <p class="sim-note">Pesos instalados: ${placedTxt || 'ninguno'}</p>`;

    const tab = page.activeTab();
    if (tab === 'polar') {
      const rMax = 1.15 * Math.max(...runs.flatMap(([, r]) => r.map(v => v.amp)), 1);
      const traces = polarGrid(rMax);
      const colors = ['#00d4ff', '#ffd740', '#b388ff', '#00e676'];
      runs.forEach(([name, r], k) => {
        r.forEach((v, i) => {
          if (!two && i === 1 && k > 0 && k < runs.length - 1) return;
          const [x, y] = polarXY(v.amp, v.deg);
          traces.push({ x: [0, x], y: [0, y], name: `${name} · ${SENSORS[i]}`, color: colors[k], dash: i === 1 ? 'dash' : 'solid', width: 2.5 });
        });
      });
      plotGeneric('plot-polar', traces, { title: 'Vectores 1X de cada corrida (línea continua: cojinete 1; discontinua: cojinete 2)', xLabel: '', yLabel: '', equalAxes: true });
    } else if (tab === 'weights') {
      const all = [T.amp, ...W.map(w => w.amp), ...placed.flat().map(p => p.amp)];
      const rMax = 1.15 * Math.max(...all, 1);
      const traces = polarGrid(rMax);
      const [tx, ty] = polarXY(T.amp, T.deg);
      traces.push({ x: [0, tx], y: [0, ty], name: 'Peso de prueba', color: '#ffd740', width: 2.5 });
      W.forEach((w, j) => {
        if (!w.amp) return;
        const [x, y] = polarXY(w.amp, w.deg);
        traces.push({ x: [0, x], y: [0, y], name: `Corrección plano ${j + 1}`, color: j ? '#ff6b35' : '#00e676', width: 3 });
        if (nHoles) placed[j].forEach(p => {
          const [px, py] = polarXY(p.amp, p.deg);
          traces.push({ x: [0, px], y: [0, py], name: `Plano ${j + 1}: agujero ${p.hole + 1}`, color: j ? '#ff6b35' : '#00e676', dash: 'dot', width: 1.5 });
        });
      });
      U.forEach((u, j) => {
        if (!u.amp) return;
        const [x, y] = polarXY(u.amp, u.deg);
        traces.push({ x: [x], y: [y], name: `Desbalance real plano ${j + 1} (oculto)`, mode: 'markers', color: '#ff5252', size: 9, symbol: 'x' });
      });
      plotGeneric('plot-weights', traces, { title: 'Pesos en gramos (0° = marca del Keyphasor, ángulos contra la rotación)', xLabel: '', yLabel: '', equalAxes: true });
    } else {
      plotGeneric('plot-bars', SENSORS.map((s, i) => ({
        x: runs.map(r => r[0]), y: runs.map(r => r[1][i].amp), name: s, type: 'bar', color: i ? '#ff6b35' : '#00d4ff',
      })), { title: 'Amplitud 1X en cada corrida', xLabel: 'Corrida', yLabel: 'Amplitud 1X (µm pp)' });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}

/** Add two weights given as {amp, deg} (vector sum). */
function addW(a, b) {
  const r = Math.PI / 180;
  const x = a.amp * Math.cos(a.deg * r) + b.amp * Math.cos(b.deg * r);
  const y = a.amp * Math.sin(a.deg * r) + b.amp * Math.sin(b.deg * r);
  let d = Math.atan2(y, x) / r; if (d < 0) d += 360;
  return { amp: Math.hypot(x, y), deg: d };
}

/** Circles and radial lines of a polar plot drawn on cartesian axes. */
function polarGrid(rMax) {
  const t = Array.from({ length: 121 }, (_, i) => 2 * Math.PI * i / 120);
  const traces = [];
  for (const f of [0.25, 0.5, 0.75, 1]) {
    traces.push({ x: t.map(a => f * rMax * Math.sin(a)), y: t.map(a => f * rMax * Math.cos(a)), name: '', color: '#444', width: 0.8, showlegend: false });
  }
  for (let d = 0; d < 360; d += 30) {
    const [x, y] = polarXY(rMax, d);
    traces.push({ x: [0, x], y: [0, y], name: '', color: '#333', width: 0.6, showlegend: false });
  }
  const lab = [0, 90, 180, 270].map(d => polarXY(1.08 * rMax, d));
  traces.push({ x: lab.map(p => p[0]), y: lab.map(p => p[1]), text: ['0°', '90°', '180°', '270°'], mode: 'text', name: '', color: '#aaa', showlegend: false });
  return traces;
}
