// ===== Simulador: Masa-Resorte Simple (Vibracion Libre sin Amortiguamiento) =====
// Ecuacion: m·x'' + k·x = 0

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotPhase, purge } from '../../ui/plotter.js';
import { createAnimator } from '../../ui/animator.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Masa-Resorte Simple</h1>
        <p class="simulator__subtitle">Vibracion libre sin amortiguamiento — 1 GDL</p>
        <div class="simulator__equation">m &middot; x'' + k &middot; x = 0</div>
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
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update with debounce
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  // Controls
  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez (k)', min: 1, max: 500, value: 50, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x0', label: 'Pos. inicial (x\u2080)', min: -1, max: 1, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v0', label: 'Vel. inicial (v\u2080)', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-phase').style.display = chart === 'phase' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator(canvas, { showDamper: false });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const x0 = getValue('p-x0');
    const v0 = getValue('p-v0');

    const wn = Math.sqrt(k / m);
    const Tn = (2 * Math.PI) / wn;

    // Info chips
    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">f\u2099 =</span><span class="info-chip__value">${(wn / (2 * Math.PI)).toFixed(3)} Hz</span></div>
      <div class="info-chip"><span class="info-chip__label">T\u2099 =</span><span class="info-chip__value">${Tn.toFixed(3)} s</span></div>
    `;

    // ODE: y = [x, v], y' = [v, -k/m * x]
    const f = (t, y) => [y[1], -(k / m) * y[0]];
    const tEnd = Math.max(5 * Tn, 5);
    const dt = 0.005;
    const sol = solve(f, [x0, v0], [0, tEnd], dt);

    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0);
    const vArr = extractComponent(sol.y, 1);

    // Analytical solution
    const A = Math.sqrt(x0 * x0 + (v0 / wn) * (v0 / wn));
    const phi = Math.atan2(v0 / wn, x0);
    const xAnalytic = tArr.map(t => A * Math.cos(wn * t - phi));

    // Plot time
    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'Numerica (RK4)' },
      { x: tArr, y: xAnalytic, name: 'Analitica', dash: 'dash', color: '#ff6b35' },
    ], 'Respuesta Temporal x(t)');

    // Plot phase
    plotPhase('plot-phase', xArr, vArr);

    // Animation
    animator.setSolution(tArr, xArr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-phase');
    document.getElementById('sim-info').innerHTML = '';
  }

  // Auto-simulate on load
  simulate();

  // Cleanup function
  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-phase');
  };
}
