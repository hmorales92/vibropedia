// ===== Simulador: Excitacion Armonica Forzada =====
// Ecuacion: m·x'' + c·x' + k·x = F0·cos(ωt)

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { sdofMaxRate } from '../../engine/sdof.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotPhase, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator } from '../../ui/animator.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Excitacion Armonica Forzada</h1>
        <p class="simulator__subtitle">Respuesta a fuerza armonica — 1 GDL</p>
        <div class="simulator__equation">m &middot; x'' + c &middot; x' + k &middot; x = F\u2080 &middot; cos(\u03c9t)</div>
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
          <button class="chart-tab" data-chart="frf">Resonancia</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
        <div class="plot-container" id="plot-frf" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update with debounce
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez (k)', min: 1, max: 500, value: 50, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 50, value: 2, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-w', label: 'Frec. excitacion (\u03c9)', min: 0.1, max: 30, value: 5, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x0', label: 'Pos. inicial (x\u2080)', min: -1, max: 1, value: 0, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v0', label: 'Vel. inicial (v\u2080)', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-phase').style.display = chart === 'phase' ? '' : 'none';
    document.getElementById('plot-frf').style.display = chart === 'frf' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator(canvas, { showDamper: true });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const c = getValue('p-c');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');
    const x0 = getValue('p-x0');
    const v0 = getValue('p-v0');

    const wn = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    const r = w / wn;

    // Steady-state amplitude
    const Xst = F0 / k; // static deflection
    const H = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
    const Xss = Xst * H;
    const phi = Math.atan2(2 * zeta * r, 1 - r * r);

    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03b6 =</span><span class="info-chip__value">${zeta.toFixed(4)}</span></div>
      <div class="info-chip"><span class="info-chip__label">r = \u03c9/\u03c9\u2099 =</span><span class="info-chip__value">${r.toFixed(3)}</span></div>
      <div class="info-chip"><span class="info-chip__label">|H(r)| =</span><span class="info-chip__value">${H.toFixed(3)}</span></div>
      <div class="info-chip"><span class="info-chip__label">X_ss =</span><span class="info-chip__value">${Xss.toFixed(5)} m</span></div>
    `;

    // Solve total response
    const f = (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - k * y[0]) / m];
    // dt from the fastest root (stiff when heavily overdamped) and the forcing;
    // long enough to see the transient die out or at least a few periods
    const Tn = 2 * Math.PI / wn;
    const step = chooseTimeStep({
      omegaMax: Math.max(sdofMaxRate(m, c, k), w),
      Texc: 2 * Math.PI / w,
      tEnd: Math.min(Math.max(15, 3 * Tn, 6 * Math.PI / w), 120),
      maxSteps: 30000,
    });
    const { dt, tEnd } = step;
    const sol = solve(f, [x0, v0], [0, tEnd], dt);

    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0);
    const vArr = extractComponent(sol.y, 1);

    // Steady-state component
    const xSteady = tArr.map(t => Xss * Math.cos(w * t - phi));

    // Transient = total - steady state
    const xTransient = xArr.map((x, i) => x - xSteady[i]);

    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'Total' },
      { x: tArr, y: xSteady, name: 'Estacionaria', dash: 'dash', color: '#ff6b35' },
      { x: tArr, y: xTransient, name: 'Transitoria', dash: 'dot', color: '#00e676' },
    ], 'Respuesta Temporal x(t)');

    plotPhase('plot-phase', xArr, vArr);

    // FRF: magnitude vs frequency ratio for multiple zeta values
    const rArr = [];
    for (let ri = 0.01; ri <= 4; ri += 0.02) rArr.push(ri);

    const zetaValues = [0.05, 0.1, 0.2, 0.5, 0.7, 1.0];
    const frfTraces = zetaValues.map(z => ({
      x: rArr,
      y: rArr.map(ri => 1 / Math.sqrt((1 - ri * ri) ** 2 + (2 * z * ri) ** 2)),
      name: `\u03b6 = ${z}`,
    }));

    // Mark current operating point
    frfTraces.push({
      x: [r],
      y: [H],
      name: `Actual (r=${r.toFixed(2)})`,
      color: '#ffd740',
      mode: 'markers',
      size: 11,
    });

    plotGeneric('plot-frf', frfTraces, {
      title: 'Curva de Resonancia |H(r)|',
      xLabel: 'r = \u03c9/\u03c9\u2099',
      yLabel: '|H(r)|',
      yType: 'log',
    });

    animator.setSolution(tArr, xArr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-frf');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-frf');
  };
}
