// ===== Simulador: Absorsor Dinamico de Vibraciones =====
// Sistema principal m1-k1 + absorsor m2-k2

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator2DOF } from '../../ui/animator-2dof.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Absorsor Dinamico de Vibraciones</h1>
        <p class="simulator__subtitle">Diseno de TMD (Tuned Mass Damper) — 2 GDL</p>
        <div class="simulator__equation">Sistema principal + masa absorsora sintonizada</div>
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
          <button class="chart-tab active" data-chart="frf">FRF</button>
          <button class="chart-tab" data-chart="time">Tiempo</button>
          <button class="chart-tab" data-chart="compare">Comparacion</button>
        </div>
        <div class="plot-container" id="plot-frf"></div>
        <div class="plot-container" id="plot-time" style="display:none"></div>
        <div class="plot-container" id="plot-compare" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  // Controls
  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m1', label: 'Masa principal (m\u2081)', min: 0.5, max: 50, value: 10, step: 0.5, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k1', label: 'Rigidez principal (k\u2081)', min: 10, max: 2000, value: 1000, step: 10, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-m2', label: 'Masa absorsor (m\u2082)', min: 0.1, max: 10, value: 1, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k2', label: 'Rigidez absorsor (k\u2082)', min: 1, max: 500, value: 100, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0.1, max: 100, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-w', label: 'Frec. excitacion (\u03c9)', min: 0.1, max: 30, value: 10, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-frf').style.display = chart === 'frf' ? '' : 'none';
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-compare').style.display = chart === 'compare' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator2DOF(canvas, { showDampers: false, showK3: false });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  /**
   * Compute FRF magnitude for |X1| of absorber system (undamped).
   * Z(w) = [[-w^2*m1 + k1 + k2, -k2], [-k2, -w^2*m2 + k2]]
   * X1 = z22 * F0 / det(Z)
   */
  function computeAbsorberFRF(m1, m2, k1, k2, F0, wArray) {
    const mag1 = [];
    const mag2 = [];
    for (const w of wArray) {
      const w2 = w * w;
      const z11 = k1 + k2 - m1 * w2;
      const z12 = -k2;
      const z22 = k2 - m2 * w2;
      const det = z11 * z22 - z12 * z12;

      if (Math.abs(det) < 1e-10) {
        mag1.push(1e6);
        mag2.push(1e6);
      } else {
        mag1.push(Math.abs(z22 * F0 / det));
        mag2.push(Math.abs(-z12 * F0 / det));
      }
    }
    return { mag1, mag2 };
  }

  /** FRF of single-DOF system without absorber: X1 = F0 / (k1 - m1*w^2) */
  function computeSingleFRF(m1, k1, F0, wArray) {
    return wArray.map(w => {
      const den = k1 - m1 * w * w;
      return Math.abs(den) < 1e-10 ? 1e6 : Math.abs(F0 / den);
    });
  }

  function simulate() {
    const m1 = getValue('p-m1');
    const k1 = getValue('p-k1');
    const m2 = getValue('p-m2');
    const k2 = getValue('p-k2');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');

    const omega1 = Math.sqrt(k1 / m1);       // Natural freq of main system
    const omegaA = Math.sqrt(k2 / m2);       // Natural freq of absorber
    const mu = m2 / m1;                       // Mass ratio
    const tuningRatio = omegaA / omega1;

    // Den Hartog optimal design
    const muOpt = mu; // use current mass ratio
    const fOpt = 1 / (1 + muOpt);            // Optimal tuning ratio
    const omegaAOpt = fOpt * omega1;
    const k2Opt = m2 * omegaAOpt * omegaAOpt;

    const isTuned = Math.abs(tuningRatio - 1) < 0.05;

    // Info chips
    document.getElementById('sim-info').innerHTML = `
      <span class="badge ${isTuned ? 'badge--ok' : 'badge--warn'}">${isTuned ? 'Sintonizado' : 'Desintonizado'}</span>
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2081 =</span><span class="info-chip__value">${omega1.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2090 =</span><span class="info-chip__value">${omegaA.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2090/\u03c9\u2081 =</span><span class="info-chip__value">${tuningRatio.toFixed(3)}</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03bc = m\u2082/m\u2081 =</span><span class="info-chip__value">${mu.toFixed(3)}</span></div>
      <div class="info-chip"><span class="info-chip__label">Den Hartog f* =</span><span class="info-chip__value">${fOpt.toFixed(4)}</span></div>
      <div class="info-chip"><span class="info-chip__label">k\u2082 optimo =</span><span class="info-chip__value">${k2Opt.toFixed(1)} N/m</span></div>
    `;

    // ===== FRF Plot =====
    const wMax = omega1 * 3;
    const wArr = [];
    for (let wi = 0.1; wi <= wMax; wi += 0.05) wArr.push(wi);

    const noAbsorber = computeSingleFRF(m1, k1, F0, wArr);
    const withAbsorber = computeAbsorberFRF(m1, m2, k1, k2, F0, wArr);

    const Xst = F0 / k1; // static deflection for normalization

    plotGeneric('plot-frf', [
      { x: wArr, y: noAbsorber.map(v => v / Xst), name: 'Sin absorsor', color: '#ff5252', dash: 'dash' },
      { x: wArr, y: withAbsorber.mag1.map(v => v / Xst), name: '|X\u2081| con absorsor', color: '#00d4ff' },
      { x: wArr, y: withAbsorber.mag2.map(v => v / Xst), name: '|X\u2082| absorsor', color: '#ff6b35', dash: 'dot' },
    ], {
      title: 'Respuesta en Frecuencia (normalizada por X_est)',
      xLabel: '\u03c9 (rad/s)',
      yLabel: '|X| / X_est',
      yType: 'log',
    });

    // ===== Time Response =====
    // ODE: [wall]--k1--[m1]--k2--[m2], F on m1
    // K = [[k1+k2, -k2],[-k2, k2]], M = diag(m1,m2)
    const K00 = k1 + k2;
    const K01 = -k2;
    const K11 = k2;

    const f_ode = (t, y) => [
      y[1],
      (F0 * Math.cos(w * t) - K00 * y[0] - K01 * y[2]) / m1,
      y[3],
      (-K01 * y[0] - K11 * y[2]) / m2,
    ];

    const tEnd = 15;
    const dt = 0.005;
    const sol = solve(f_ode, [0, 0, 0, 0], [0, tEnd], dt);

    const tArr = sol.t;
    const x1Arr = extractComponent(sol.y, 0);
    const x2Arr = extractComponent(sol.y, 2);

    plotTimeSeries('plot-time', [
      { x: tArr, y: x1Arr, name: 'x\u2081(t) principal', color: '#00d4ff' },
      { x: tArr, y: x2Arr, name: 'x\u2082(t) absorsor', color: '#ff6b35' },
    ], 'Respuesta Temporal');

    // ===== Comparison Plot: no absorber / current / Den Hartog optimal =====
    // Without absorber
    const f_no = (t, y) => [y[1], (F0 * Math.cos(w * t) - k1 * y[0]) / m1];
    const solNo = solve(f_no, [0, 0], [0, tEnd], dt);
    const x1NoAbs = extractComponent(solNo.y, 0);

    // With Den Hartog optimal
    const K00opt = k1 + k2Opt;
    const K01opt = -k2Opt;
    const K11opt = k2Opt;
    const f_opt = (t, y) => [
      y[1],
      (F0 * Math.cos(w * t) - K00opt * y[0] - K01opt * y[2]) / m1,
      y[3],
      (-K01opt * y[0] - K11opt * y[2]) / m2,
    ];
    const solOpt = solve(f_opt, [0, 0, 0, 0], [0, tEnd], dt);
    const x1Opt = extractComponent(solOpt.y, 0);

    plotGeneric('plot-compare', [
      { x: tArr, y: x1NoAbs, name: 'Sin absorsor', color: '#ff5252', dash: 'dash' },
      { x: tArr, y: x1Arr, name: 'Con absorsor actual', color: '#00d4ff' },
      { x: solOpt.t, y: x1Opt, name: 'Den Hartog optimo', color: '#00e676', dash: 'dot' },
    ], {
      title: 'Comparacion x\u2081(t) — Sistema Principal',
      xLabel: 'Tiempo (s)',
      yLabel: 'x\u2081 (m)',
    });

    // Animation
    animator.setSolution(tArr, x1Arr, x2Arr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-frf');
    purge('plot-time');
    purge('plot-compare');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-frf');
    purge('plot-time');
    purge('plot-compare');
  };
}
