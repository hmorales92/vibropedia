// ===== Simulador: Vibracion No Lineal =====
// Duffing: mx'' + cx' + kx + αx³ = F₀cos(ωt)
// Pendulo: mLθ'' + cθ' + mgsin(θ) = F₀cos(ωt)
// Coulomb: mx'' + μN·sign(x') + kx = F₀cos(ωt)

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { nonlinearTimeStep } from '../../engine/timestep.js';
import { linearReferenceRhs, naturalFrequency } from '../../engine/nonlinear.js';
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
      { value: 'duffing', text: 'Duffing (x + \u03B1x\u00B3)' },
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

  function simulate() {
    const type = document.getElementById('p-type').value;
    const m = getValue('p-m');
    const c = getValue('p-c');
    const k = getValue('p-k');
    const alpha = getValue('p-alpha');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');
    const x0 = getValue('p-x0');
    const v0 = getValue('p-v0');

    // Build ODE: y = [x, x']
    let f_ode;
    let eqLabel = '';

    switch (type) {
      case 'duffing':
        // mx'' + cx' + kx + αx³ = F₀cos(ωt)
        f_ode = (t, y) => [
          y[1],
          (F0 * Math.cos(w * t) - c * y[1] - k * y[0] - alpha * y[0] * y[0] * y[0]) / m,
        ];
        eqLabel = `Duffing: \u03B1=${alpha}`;
        break;
      case 'pendulum':
        // mL²θ'' + cθ' + mgLsin(θ) = F₀cos(ωt)
        // Normalize: L=1, so θ'' + (c/m)θ' + (g/L)sin(θ) = (F₀/m)cos(ωt)
        {
          const g = 9.81;
          f_ode = (t, y) => [
            y[1],
            (F0 * Math.cos(w * t) - c * y[1] - m * g * Math.sin(y[0])) / m,
          ];
          eqLabel = 'Pendulo no lineal';
        }
        break;
      case 'coulomb':
        // mx'' + μN·sign(x') + kx = F₀cos(ωt)
        // α acts as μN (friction force magnitude)
        {
          const muN = Math.abs(alpha);
          f_ode = (t, y) => {
            const friction = y[1] !== 0 ? muN * Math.sign(y[1]) : 0;
            return [
              y[1],
              (F0 * Math.cos(w * t) - friction - k * y[0]) / m,
            ];
          };
          eqLabel = `Coulomb: \u03BCN=${muN.toFixed(1)}`;
        }
        break;
    }

    // Determine simulation time
    const wn = naturalFrequency(type, { m, k });
    const T = Math.max(2 * Math.PI / w, 2 * Math.PI / (wn || 1));
    const tEnd = 30 * T;
    const dt = nonlinearTimeStep(w, wn);
    const sol = solve(f_ode, [x0, v0], [0, tEnd], dt);

    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0);
    const vArr = extractComponent(sol.y, 1);

    // Also compute linear reference for comparison
    const f_lin = linearReferenceRhs(type, { m, c, k, F0, w });
    const solLin = solve(f_lin, [x0, v0], [0, tEnd], dt);
    const xLin = extractComponent(solLin.y, 0);

    // Poincare map: sample at every forcing period T_exc = 2π/ω
    const Texc = (2 * Math.PI) / w;
    const poincareX = [];
    const poincareV = [];
    // Skip first 10 periods (transient)
    const skipPeriods = 10;
    for (let pIdx = skipPeriods; ; pIdx++) {
      const tSample = pIdx * Texc;
      if (tSample > tEnd) break;
      // Find closest time index
      let closest = 0;
      let minDiff = Infinity;
      for (let i = 0; i < tArr.length; i++) {
        const diff = Math.abs(tArr[i] - tSample);
        if (diff < minDiff) { minDiff = diff; closest = i; }
        if (tArr[i] > tSample + dt) break;
      }
      poincareX.push(xArr[closest]);
      poincareV.push(vArr[closest]);
    }

    // Info chips
    const xMax = Math.max(...xArr.map(Math.abs));
    const zetaEq = c / (2 * Math.sqrt(k * m));
    let info = `<span class="badge badge--ok">${eqLabel}</span>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03b6\u2091q =</span><span class="info-chip__value">${zetaEq.toFixed(4)}</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">|x|max =</span><span class="info-chip__value">${xMax.toFixed(4)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">Poincare pts =</span><span class="info-chip__value">${poincareX.length}</span></div>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Time plot =====
    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'No lineal', color: '#00d4ff' },
      { x: tArr, y: xLin, name: 'Lineal ref.', color: '#ff5252', dash: 'dash' },
    ], 'Respuesta Temporal');

    // ===== Phase portrait =====
    plotGeneric('plot-phase', [
      { x: xArr, y: vArr, name: 'No lineal', color: '#00d4ff' },
      { x: extractComponent(solLin.y, 0), y: extractComponent(solLin.y, 1), name: 'Lineal', color: '#ff5252', dash: 'dash' },
    ], {
      title: 'Diagrama de Fase',
      xLabel: type === 'pendulum' ? '\u03B8 (rad)' : 'x (m)',
      yLabel: type === 'pendulum' ? "\u03B8' (rad/s)" : "x' (m/s)",
    });

    // ===== Poincare map =====
    const poincareData = [{
      x: poincareX,
      y: poincareV,
      type: 'scatter',
      mode: 'markers',
      name: 'Mapa de Poincare',
      marker: { color: '#00e676', size: 4, opacity: 0.8 },
    }];
    const poincareLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Mapa de Poincar\u00E9 (muestreo cada T\u2091xc)', font: { size: 14 } },
      xaxis: { title: type === 'pendulum' ? '\u03B8' : 'x', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      yaxis: { title: type === 'pendulum' ? "\u03B8'" : "x'", gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
    };
    Plotly.newPlot('plot-poincare', poincareData, poincareLayout, { responsive: true, displayModeBar: false });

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
