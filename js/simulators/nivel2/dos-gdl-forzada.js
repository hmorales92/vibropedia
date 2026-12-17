// ===== Simulador: Vibracion Forzada 2-GDL =====
// Ecuacion: [M]{x''} + [C]{x'} + [K]{x} = {F0*cos(wt), 0}

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { solveEigen2x2, buildChainMatrices } from '../../engine/eigen2dof.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator2DOF } from '../../ui/animator-2dof.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Vibracion Forzada 2-GDL</h1>
        <p class="simulator__subtitle">Respuesta a excitacion armonica — 2 GDL</p>
        <div class="simulator__equation">[M]{x''} + [C]{x'} + [K]{x} = {F\u2080 cos(\u03c9t), 0}</div>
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
          <button class="chart-tab" data-chart="frf">FRF</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
        <div class="plot-container" id="plot-frf" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  // Controls
  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m1', label: 'Masa 1 (m\u2081)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-m2', label: 'Masa 2 (m\u2082)', min: 0.1, max: 20, value: 1, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k1', label: 'Rigidez 1 (k\u2081)', min: 1, max: 500, value: 100, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k2', label: 'Rigidez 2 (k\u2082)', min: 1, max: 500, value: 50, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c1', label: 'Amort. 1 (c\u2081)', min: 0, max: 50, value: 1, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c2', label: 'Amort. 2 (c\u2082)', min: 0, max: 50, value: 0.5, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-w', label: 'Frec. excitacion (\u03c9)', min: 0.1, max: 30, value: 5, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x10', label: 'Pos. inicial x\u2081\u2080', min: -1, max: 1, value: 0, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x20', label: 'Pos. inicial x\u2082\u2080', min: -1, max: 1, value: 0, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v10', label: 'Vel. inicial v\u2081\u2080', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-v20', label: 'Vel. inicial v\u2082\u2080', min: -5, max: 5, value: 0, step: 0.1, unit: 'm/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-phase').style.display = chart === 'phase' ? '' : 'none';
    document.getElementById('plot-frf').style.display = chart === 'frf' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator2DOF(canvas, { showDampers: true, showK3: false });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  /**
   * Compute FRF via complex impedance matrix:
   * Z(w) = -w^2*M + j*w*C + K
   * X = Z^{-1} * F
   */
  function computeFRF(m1, m2, k1, k2, c1, c2, F0, wArray) {
    const mag1 = [];
    const mag2 = [];
    for (const w of wArray) {
      const w2 = w * w;
      // Z matrix (complex): Z[i][j] = {re, im}
      const z11re = (k1 + k2) - m1 * w2;
      const z11im = (c1 + c2) * w;
      const z12re = -k2;
      const z12im = -c2 * w;
      const z21re = -k2;
      const z21im = -c2 * w;
      const z22re = k2 - m2 * w2;
      const z22im = c2 * w;

      // det(Z) = z11*z22 - z12*z21 (complex multiplication)
      const detRe = z11re * z22re - z11im * z22im - (z12re * z21re - z12im * z21im);
      const detIm = z11re * z22im + z11im * z22re - (z12re * z21im + z12im * z21re);
      const detMag2 = detRe * detRe + detIm * detIm;

      if (detMag2 < 1e-30) {
        mag1.push(1e6);
        mag2.push(1e6);
        continue;
      }

      // X1 = (z22 * F0) / det(Z)  (F = [F0, 0])
      const x1re = (z22re * F0 * detRe + z22im * F0 * detIm) / detMag2;
      const x1im = (z22im * F0 * detRe - z22re * F0 * detIm) / detMag2;
      mag1.push(Math.sqrt(x1re * x1re + x1im * x1im));

      // X2 = (-z21 * F0) / det(Z)
      const x2re = (-z21re * F0 * detRe - z21im * F0 * detIm) / detMag2;
      const x2im = (-z21im * F0 * detRe + z21re * F0 * detIm) / detMag2;
      mag2.push(Math.sqrt(x2re * x2re + x2im * x2im));
    }
    return { mag1, mag2 };
  }

  function simulate() {
    const m1 = getValue('p-m1');
    const m2 = getValue('p-m2');
    const k1 = getValue('p-k1');
    const k2 = getValue('p-k2');
    const c1 = getValue('p-c1');
    const c2 = getValue('p-c2');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');
    const x10 = getValue('p-x10');
    const x20 = getValue('p-x20');
    const v10 = getValue('p-v10');
    const v20 = getValue('p-v20');

    // Eigenvalues (undamped)
    const { M, K } = buildChainMatrices(m1, m2, k1, k2, 0);
    const eigen = solveEigen2x2(M, K);
    const [w1, w2] = eigen.omega;

    // Damping matrix C = [[c1+c2, -c2], [-c2, c2]]
    const C = [[c1 + c2, -c2], [-c2, c2]];

    // Info chips
    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2081 =</span><span class="info-chip__value">${w1.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2082 =</span><span class="info-chip__value">${w2.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9 =</span><span class="info-chip__value">${w.toFixed(2)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9/\u03c9\u2081 =</span><span class="info-chip__value">${(w / w1).toFixed(3)}</span></div>
    `;

    // ODE: state = [x1, v1, x2, v2]
    const f_ode = (t, y) => [
      y[1],
      (F0 * Math.cos(w * t) - K[0][0] * y[0] - K[0][1] * y[2] - C[0][0] * y[1] - C[0][1] * y[3]) / m1,
      y[3],
      (-K[1][0] * y[0] - K[1][1] * y[2] - C[1][0] * y[1] - C[1][1] * y[3]) / m2,
    ];

    // Gershgorin bounds on M⁻¹K (ω²) and M⁻¹C (damping rate) give the fastest
    // rate in the solution; a fixed 0.005 s step diverges with light masses and
    // heavy dampers (c/m up to 1000 1/s)
    const ms = [m1, m2];
    const kRate = Math.max(...[0, 1].map(i => (Math.abs(K[i][0]) + Math.abs(K[i][1])) / ms[i]));
    const cRate = Math.max(...[0, 1].map(i => (Math.abs(C[i][0]) + Math.abs(C[i][1])) / ms[i]));
    const step = chooseTimeStep({
      omegaMax: Math.max(Math.sqrt(kRate), cRate, w),
      Texc: 2 * Math.PI / w,
      tEnd: Math.min(Math.max(15, 6 * Math.PI / w), 120),
      maxSteps: 30000,
    });
    const { dt, tEnd } = step;
    const sol = solve(f_ode, [x10, v10, x20, v20], [0, tEnd], dt);

    const tArr = sol.t;
    const x1Arr = extractComponent(sol.y, 0);
    const v1Arr = extractComponent(sol.y, 1);
    const x2Arr = extractComponent(sol.y, 2);
    const v2Arr = extractComponent(sol.y, 3);

    // Plot time
    plotTimeSeries('plot-time', [
      { x: tArr, y: x1Arr, name: 'x\u2081(t)', color: '#00d4ff' },
      { x: tArr, y: x2Arr, name: 'x\u2082(t)', color: '#ff6b35' },
    ], 'Respuesta Temporal');

    // Plot phase
    plotGeneric('plot-phase', [
      { x: x1Arr, y: v1Arr, name: 'Masa 1 (x\u2081, v\u2081)', color: '#00d4ff' },
      { x: x2Arr, y: v2Arr, name: 'Masa 2 (x\u2082, v\u2082)', color: '#ff6b35' },
    ], {
      title: 'Diagramas de Fase',
      xLabel: 'x (m)',
      yLabel: "x' (m/s)",
    });

    // FRF sweep
    const wMax = Math.max(w2 * 2, 30);
    const wArr = [];
    for (let wi = 0.1; wi <= wMax; wi += 0.1) wArr.push(wi);
    const frf = computeFRF(m1, m2, k1, k2, c1, c2, F0, wArr);

    // Current operating point
    const frfCurrent = computeFRF(m1, m2, k1, k2, c1, c2, F0, [w]);

    plotGeneric('plot-frf', [
      { x: wArr, y: frf.mag1, name: '|X\u2081(\u03c9)|', color: '#00d4ff' },
      { x: wArr, y: frf.mag2, name: '|X\u2082(\u03c9)|', color: '#ff6b35' },
      { x: [w], y: [frfCurrent.mag1[0]], name: 'Actual X\u2081', color: '#ffd740', mode: 'markers', size: 11 },
    ], {
      title: 'Respuesta en Frecuencia (FRF)',
      xLabel: '\u03c9 (rad/s)',
      yLabel: 'Amplitud (m)',
      yType: 'log',
    });

    // Animation
    animator.setSolution(tArr, x1Arr, x2Arr);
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
