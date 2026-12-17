// ===== Simulador: Vibracion No Lineal =====
// Duffing: mx'' + cx' + kx + αx³ = F₀cos(ωt)
// Pendulo: mL²θ'' + cθ' + mgL·sin(θ) = M₀cos(ωt), L = 1 m
// Coulomb: mx'' + cx' + kx + μN·sgn(x') = F₀cos(ωt), con pegado


import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import {
  nonlinearRhs, linearReferenceRhs, naturalFrequency, maxFrequency,
  dampingRatio, solveCoulomb, divergenceIndex,
} from '../../engine/nonlinear.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator } from '../../ui/animator.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Vibracion No Lineal</h1>
        <p class="simulator__subtitle">Osciladores de Duffing, pendulo simple y friccion de Coulomb</p>
        <div class="simulator__equation">m \u00B7 x'' + f(x, x') = F(t)</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Animacion</div>
        <div class="simulator__canvas-wrap">
          <canvas id="anim-canvas"></canvas>
          <div class="anim-controls">
            <button id="btn-play">&#9654; Play</button>
            <button id="btn-pause">&#10074;&#10074; Pausa</button>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__title">Parametros</div>
        <div class="controls-grid" id="controls-grid"></div>
        <div id="actions"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Graficas</div>
        <div class="chart-tabs" id="chart-tabs">
          <button class="chart-tab active" data-chart="time">Tiempo</button>
          <button class="chart-tab" data-chart="phase">Fase</button>
          <button class="chart-tab" data-chart="poincare">Poincare</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
        <div class="plot-container" id="plot-poincare" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSelect({
    id: 'p-type', label: 'Tipo de sistema',
    options: [
      { value: 'duffing', text: 'Duffing (kx + \u03B1x\u00B3)' },
      { value: 'pendulum', text: 'Pendulo (sin\u03B8)' },
      { value: 'coulomb', text: 'Coulomb (friccion seca)' },
    ],
    value: 'duffing',
    onChange: liveUpdate,
  }));

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 10, value: 1, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 5, value: 0.1, step: 0.01, unit: 'N\u00B7s/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez lineal (k)', min: 1, max: 200, value: 20, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-alpha', label: 'Coef. no lineal (\u03B1)', min: -100, max: 100, value: 10, step: 1, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0, max: 50, value: 5, step: 0.5, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-w', label: 'Frec. excitacion (\u03c9)', min: 0.1, max: 30, value: 4, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x0', label: 'Posicion inicial (x\u2080)', min: -3, max: 3, value: 0.5, step: 0.1, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v0', label: 'Velocidad inicial (v\u2080)', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-phase').style.display = chart === 'phase' ? '' : 'none';
    document.getElementById('plot-poincare').style.display = chart === 'poincare' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator(canvas, { showDamper: true });
  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  // Labels and visible sliders depend on the system type
  const LABELS = {
    duffing: { k: 'Rigidez lineal (k)', alpha: 'Coef. no lineal (\u03B1)', alphaUnit: 'N/m\u00B3', F0: 'Amplitud fuerza (F\u2080)', F0Unit: 'N', c: 'Amortiguamiento (c)', cUnit: 'N\u00B7s/m', x: 'x (m)', v: "x' (m/s)", eq: "m\u00B7x'' + c\u00B7x' + k\u00B7x + \u03B1\u00B7x\u00B3 = F\u2080cos(\u03c9t)" },
    pendulum: { F0: 'Par de excitaci\u00F3n (M\u2080)', F0Unit: 'N\u00B7m', c: 'Amortiguamiento (c)', cUnit: 'N\u00B7m\u00B7s/rad', x: '\u03B8 (rad)', v: "\u03B8' (rad/s)", x0: '\u00C1ngulo inicial (\u03B8\u2080)', x0Unit: 'rad', v0: 'Vel. angular inicial', v0Unit: 'rad/s', eq: "mL\u00B2\u00B7\u03B8'' + c\u00B7\u03B8' + mgL\u00B7sin\u03B8 = M\u2080cos(\u03c9t),  L = 1 m" },
    coulomb: { k: 'Rigidez (k)', alpha: 'Fuerza de fricci\u00F3n (\u03BCN)', alphaUnit: 'N', F0: 'Amplitud fuerza (F\u2080)', F0Unit: 'N', c: 'Amortiguamiento viscoso (c)', cUnit: 'N\u00B7s/m', x: 'x (m)', v: "x' (m/s)", eq: "m\u00B7x'' + c\u00B7x' + k\u00B7x + \u03BCN\u00B7sgn(x') = F\u2080cos(\u03c9t)" },
  };
  const DEFAULT_LABELS = { x0: 'Posicion inicial (x\u2080)', x0Unit: 'm', v0: 'Velocidad inicial (v\u2080)', v0Unit: 'm/s' };

  function setLabel(id, text, unit) {
    const input = document.getElementById(id);
    if (!input) return;
    const ctrl = input.closest('.control');
    ctrl.querySelector('.control__label').textContent = text;
    if (unit !== undefined) {
      const val = document.getElementById(`${id}-val`);
      const num = val.textContent.split(' ')[0];
      val.textContent = `${num} ${unit}`;
      // keep the unit when the slider moves
      input.dataset.unit = unit;
    }
  }
  function showControl(id, visible) {
    const input = document.getElementById(id);
    if (input) input.closest('.control').style.display = visible ? '' : 'none';
  }
  ['p-c', 'p-alpha', 'p-F0', 'p-x0', 'p-v0'].forEach(id => {
    const input = document.getElementById(id);
    input.addEventListener('input', () => {
      if (input.dataset.unit === undefined) return;
      const val = document.getElementById(`${id}-val`);
      val.textContent = `${val.textContent.split(' ')[0]} ${input.dataset.unit}`;
    });
  });

  function updateLabels(type) {
    const L = { ...DEFAULT_LABELS, ...LABELS[type] };
    setLabel('p-c', L.c, L.cUnit);
    setLabel('p-F0', L.F0, L.F0Unit);
    setLabel('p-x0', L.x0, L.x0Unit);
    setLabel('p-v0', L.v0, L.v0Unit);
    if (L.k) setLabel('p-k', L.k);
    if (L.alpha) setLabel('p-alpha', L.alpha, L.alphaUnit);
    showControl('p-k', type !== 'pendulum');
    showControl('p-alpha', type !== 'pendulum');
    document.querySelector('.simulator__equation').textContent = L.eq;
    return L;
  }

  function simulate() {
    const type = document.getElementById('p-type').value;
    const L = updateLabels(type);
    const m = getValue('p-m');
    const c = getValue('p-c');
    const k = getValue('p-k');
    const alpha = getValue('p-alpha');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');
    const x0 = getValue('p-x0');
    const v0 = getValue('p-v0');
    const params = { m, c, k, alpha, F0, w };

    const wn = naturalFrequency(type, params);
    const Texc = (2 * Math.PI) / w;
    const Tn = (2 * Math.PI) / wn;
    // A forced run lasts at least 100 forcing periods so the Poincaré map has
    // enough points to tell a periodic response (a few dots) from chaos (a cloud)
    const tWanted = Math.max(30 * Math.max(Texc, Tn), F0 > 0 && type !== 'coulomb' ? 100 * Texc : 0);

    // Amplitude estimate for the stiffening Duffing spring (tangent stiffness k + 3αx²)
    const E0 = 0.5 * m * v0 * v0 + 0.5 * k * x0 * x0 + (alpha > 0 ? 0.25 * alpha * x0 ** 4 : 0);
    // Static deflection under F0: k·A + α·A³ = F0 for a stiffening spring
    let Astat = F0 / k;
    if (type === 'duffing' && alpha > 0) {
      for (let i = 0; i < 60; i++) Astat -= (k * Astat + alpha * Astat ** 3 - F0) / (k + 3 * alpha * Astat ** 2);
    }
    let A = Math.max(Math.abs(x0), Math.sqrt(2 * E0 / k), Astat);

    let sol, xArr, vArr, step;
    for (let attempt = 0; attempt < 2; attempt++) {
      const wMax = Math.max(w, maxFrequency(type, params, A));
      step = chooseTimeStep({ omegaMax: wMax, Texc, tEnd: tWanted });
      if (type === 'coulomb') {
        sol = solveCoulomb({ m, c, k, muN: Math.abs(alpha), F0, w }, [x0, v0], step.tEnd, step.dt);
      } else {
        sol = solve(nonlinearRhs(type, params), [x0, v0], [0, step.tEnd], step.dt);
      }
      xArr = extractComponent(sol.y, 0);
      vArr = extractComponent(sol.y, 1);
      const reached = xArr.reduce((mx, v) => Math.max(mx, Number.isFinite(v) ? Math.abs(v) : 0), 0);
      if (type !== 'duffing' || alpha <= 0 || reached <= 1.3 * A) break;
      A = reached; // the step was too coarse for the amplitude reached: repeat once
    }
    let tArr = sol.t;

    // Softening spring (α < 0) can escape over the potential barrier.
    const divIdx = divergenceIndex(xArr);
    const diverged = divIdx >= 0;
    if (diverged) {
      tArr = tArr.slice(0, divIdx);
      xArr = xArr.slice(0, divIdx);
      vArr = vArr.slice(0, divIdx);
    }

    // Linear reference for comparison
    const solLin = solve(linearReferenceRhs(type, params), [x0, v0], [0, step.tEnd], step.dt);
    const xLin = extractComponent(solLin.y, 0).slice(0, xArr.length);
    const vLin = extractComponent(solLin.y, 1).slice(0, xArr.length);

    // Poincaré map: dt divides Texc exactly, so samples fall on grid points
    const perPeriod = Math.round(Texc / step.dt);
    const nPeriods = Math.floor((xArr.length - 1) / perPeriod);
    // Skip the transient: about four decay times 2m/c, at least ten periods,
    // and never more than half of the run
    const zetaLin = dampingRatio(type, params);
    const tDecay = zetaLin > 0 ? 4 / (zetaLin * wn) : Infinity;
    const skipPeriods = Math.min(Math.max(10, Math.ceil(tDecay / Texc)), Math.floor(nPeriods / 2));
    const poincareX = [];
    const poincareV = [];
    for (let p = skipPeriods; p <= nPeriods; p++) {
      poincareX.push(xArr[p * perPeriod]);
      poincareV.push(vArr[p * perPeriod]);
    }

    // Info chips
    const xMax = xArr.reduce((mx, v) => Math.max(mx, Math.abs(v)), 0);
    const zetaEq = dampingRatio(type, params);
    const unitX = type === 'pendulum' ? 'rad' : 'm';
    let info = `<span class="badge badge--ok">${{ duffing: alpha >= 0 ? 'Duffing (resorte que se endurece)' : 'Duffing (resorte que se ablanda)', pendulum: 'P\u00E9ndulo no lineal', coulomb: 'Fricci\u00F3n de Coulomb' }[type]}</span>`;
    if (diverged) info += `<span class="badge badge--warn">La respuesta escapa en t = ${tArr[tArr.length - 1].toFixed(2)} s: el resorte que se ablanda pierde rigidez con la amplitud</span>`;
    if (step.shortened) info += `<span class="badge badge--warn">Simulaci\u00F3n acortada a ${step.tEnd.toFixed(1)} s para mantener la precisi\u00F3n</span>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03c9\u2099 (lineal) =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03b6 (lineal) =</span><span class="info-chip__value">${zetaEq.toFixed(4)}</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">|${type === 'pendulum' ? '\u03B8' : 'x'}|max =</span><span class="info-chip__value">${xMax.toFixed(4)} ${unitX}</span></div>`;
    if (type === 'coulomb') info += `<div class="info-chip"><span class="info-chip__label">Zona muerta \u00B1\u03BCN/k =</span><span class="info-chip__value">\u00B1${(Math.abs(alpha) / k).toFixed(4)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">Puntos de Poincar\u00E9 =</span><span class="info-chip__value">${poincareX.length}</span></div>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Time plot =====
    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'No lineal', color: '#00d4ff' },
      { x: tArr, y: xLin, name: 'Modelo lineal', color: '#ff5252', dash: 'dash' },
    ], 'Respuesta Temporal', 'Tiempo (s)', L.x);

    // ===== Phase portrait =====
    plotGeneric('plot-phase', [
      { x: xArr, y: vArr, name: 'No lineal', color: '#00d4ff' },
      { x: xLin, y: vLin, name: 'Lineal', color: '#ff5252', dash: 'dash' },
    ], {
      title: 'Diagrama de Fase',
      xLabel: L.x,
      yLabel: L.v,
      parametric: true,
    });

    // ===== Poincare map =====
    plotGeneric('plot-poincare', [
      { x: poincareX, y: poincareV, name: 'Mapa de Poincar\u00E9', color: '#00e676', mode: 'markers', size: 5 },
    ], {
      title: 'Mapa de Poincar\u00E9 (una muestra por periodo de excitaci\u00F3n)',
      xLabel: L.x,
      yLabel: L.v,
    });

    // Animation
    animator.setSolution(tArr, xArr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-poincare');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-poincare');
  };
}
