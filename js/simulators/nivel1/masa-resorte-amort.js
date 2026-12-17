// ===== Simulador: Masa-Resorte-Amortiguador (Vibracion Libre Amortiguada) =====
// Ecuacion: m·x'' + c·x' + k·x = 0

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { sdofFreeWindow, sdofMaxRate } from '../../engine/sdof.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotPhase, purge } from '../../ui/plotter.js';
import { createAnimator } from '../../ui/animator.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Masa-Resorte-Amortiguador</h1>
        <p class="simulator__subtitle">Vibracion libre amortiguada — 1 GDL (3 casos de amortiguamiento)</p>
        <div class="simulator__equation">m &middot; x'' + c &middot; x' + k &middot; x = 0</div>
      </div>

      <div id="damping-badge"></div>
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
          <button class="chart-tab" data-chart="compare">Comparacion</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
        <div class="plot-container" id="plot-compare" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update with debounce
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez (k)', min: 1, max: 500, value: 50, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 100, value: 4, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x0', label: 'Pos. inicial (x\u2080)', min: -1, max: 1, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v0', label: 'Vel. inicial (v\u2080)', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-phase').style.display = chart === 'phase' ? '' : 'none';
    document.getElementById('plot-compare').style.display = chart === 'compare' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator(canvas, { showDamper: true });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const c = getValue('p-c');
    const x0 = getValue('p-x0');
    const v0 = getValue('p-v0');

    const wn = Math.sqrt(k / m);
    const cc = 2 * Math.sqrt(k * m); // critical damping
    const zeta = c / cc;
    const wd = wn * Math.sqrt(Math.abs(1 - zeta * zeta));

    // Damping type
    let dampType, dampClass, dampLabel;
    if (zeta < 0.999) {
      dampType = 'under'; dampClass = 'damping-indicator--under';
      dampLabel = `Subamortiguado (\u03b6 = ${zeta.toFixed(4)})`;
    } else if (zeta <= 1.001) {
      dampType = 'critical'; dampClass = 'damping-indicator--critical';
      dampLabel = `Criticamente amortiguado (\u03b6 = ${zeta.toFixed(4)})`;
    } else {
      dampType = 'over'; dampClass = 'damping-indicator--over';
      dampLabel = `Sobreamortiguado (\u03b6 = ${zeta.toFixed(4)})`;
    }

    document.getElementById('damping-badge').innerHTML =
      `<div class="damping-indicator ${dampClass}">${dampLabel}</div>`;

    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03b6 =</span><span class="info-chip__value">${zeta.toFixed(4)}</span></div>
      <div class="info-chip"><span class="info-chip__label">c_cr =</span><span class="info-chip__value">${cc.toFixed(2)} Ns/m</span></div>
      ${zeta < 1 ? `<div class="info-chip"><span class="info-chip__label">\u03c9_d =</span><span class="info-chip__value">${wd.toFixed(3)} rad/s</span></div>` : ''}
    `;

    // Solve
    const f = (t, y) => [y[1], -(c / m) * y[1] - (k / m) * y[0]];
    // dt limited by the fastest root (overdamped systems are stiff) and a
    // window long enough for slow systems; the three comparison cases have ζ ≤ 2
    const win = sdofFreeWindow(m, c, k);
    const dt = Math.min(win.dt, 0.1 / sdofMaxRate(m, 2 * cc, k));
    const tEnd = Math.min(win.tEnd, 20000 * dt);
    const sol = solve(f, [x0, v0], [0, tEnd], dt);

    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0);
    const vArr = extractComponent(sol.y, 1);

    // Envelope for underdamped
    const traces = [{ x: tArr, y: xArr, name: `Respuesta (\u03b6=${zeta.toFixed(2)})` }];

    if (zeta < 1) {
      const A = Math.sqrt(x0 * x0 + ((v0 + zeta * wn * x0) / wd) ** 2);
      const envUp = tArr.map(t => A * Math.exp(-zeta * wn * t));
      const envDown = tArr.map(t => -A * Math.exp(-zeta * wn * t));
      traces.push({ x: tArr, y: envUp, name: 'Envolvente +', dash: 'dash', color: '#ff6b35' });
      traces.push({ x: tArr, y: envDown, name: 'Envolvente -', dash: 'dash', color: '#ff6b35' });
    }

    plotTimeSeries('plot-time', traces, 'Respuesta Temporal x(t)');
    plotPhase('plot-phase', xArr, vArr);

    // Compare 3 damping cases
    const zetaValues = [0.1, 1.0, 2.0];
    const compareTraces = zetaValues.map((z, i) => {
      const cVal = z * cc;
      const fComp = (t, y) => [y[1], -(cVal / m) * y[1] - (k / m) * y[0]];
      const solComp = solve(fComp, [x0, v0], [0, tEnd], dt);
      const labels = ['Subamortiguado (\u03b6=0.1)', 'Critico (\u03b6=1.0)', 'Sobreamortiguado (\u03b6=2.0)'];
      return { x: solComp.t, y: extractComponent(solComp.y, 0), name: labels[i] };
    });
    plotTimeSeries('plot-compare', compareTraces, 'Comparacion de Amortiguamiento');

    animator.setSolution(tArr, xArr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-compare');
    document.getElementById('sim-info').innerHTML = '';
    document.getElementById('damping-badge').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-compare');
  };
}
