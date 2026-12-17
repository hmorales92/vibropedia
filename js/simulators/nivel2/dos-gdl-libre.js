// ===== Simulador: Vibracion Libre 2-GDL =====
// Ecuacion: [M]{x''} + [K]{x} = {0}

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { solveEigen2x2, buildChainMatrices } from '../../engine/eigen2dof.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator2DOF } from '../../ui/animator-2dof.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Vibracion Libre 2-GDL</h1>
        <p class="simulator__subtitle">Sistemas acoplados de dos grados de libertad — Vibracion libre</p>
        <div class="simulator__equation">[M]{x''} + [K]{x} = {0}</div>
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
          <button class="chart-tab" data-chart="modes">Modos</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-phase" style="display:none"></div>
        <div class="plot-container" id="plot-modes" style="display:none"></div>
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
  grid.appendChild(createSlider({ id: 'p-k3', label: 'Rigidez 3 (k\u2083)', min: 0, max: 500, value: 0, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x10', label: 'Pos. inicial x\u2081\u2080', min: -1, max: 1, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));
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
    document.getElementById('plot-modes').style.display = chart === 'modes' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator2DOF(canvas, { showDampers: false, showK3: false });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const m1 = getValue('p-m1');
    const m2 = getValue('p-m2');
    const k1 = getValue('p-k1');
    const k2 = getValue('p-k2');
    const k3 = getValue('p-k3');
    const x10 = getValue('p-x10');
    const x20 = getValue('p-x20');
    const v10 = getValue('p-v10');
    const v20 = getValue('p-v20');

    // Update animator for k3
    animator.destroy();
    animator = createAnimator2DOF(canvas, { showDampers: false, showK3: k3 > 0 });
    document.getElementById('btn-play').onclick = () => animator.play();
    document.getElementById('btn-pause').onclick = () => animator.pause();

    // Build matrices and solve eigenvalues
    const { M, K } = buildChainMatrices(m1, m2, k1, k2, k3);
    const eigen = solveEigen2x2(M, K);
    const [w1, w2] = eigen.omega;
    const [phi1, phi2] = eigen.phi;

    const f1 = w1 / (2 * Math.PI);
    const f2 = w2 / (2 * Math.PI);
    const T1 = w1 > 0 ? 1 / f1 : Infinity;
    const T2 = w2 > 0 ? 1 / f2 : Infinity;

    // Info chips
    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2081 =</span><span class="info-chip__value">${w1.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2082 =</span><span class="info-chip__value">${w2.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">f\u2081 =</span><span class="info-chip__value">${f1.toFixed(3)} Hz</span></div>
      <div class="info-chip"><span class="info-chip__label">f\u2082 =</span><span class="info-chip__value">${f2.toFixed(3)} Hz</span></div>
      <div class="info-chip"><span class="info-chip__label">T\u2081 =</span><span class="info-chip__value">${T1 === Infinity ? '\u221e' : T1.toFixed(3) + ' s'}</span></div>
      <div class="info-chip"><span class="info-chip__label">T\u2082 =</span><span class="info-chip__value">${T2 === Infinity ? '\u221e' : T2.toFixed(3) + ' s'}</span></div>
      <div class="info-chip"><span class="info-chip__label">Modo 1</span><span class="info-chip__value">{1, ${phi1[1].toFixed(3)}}</span></div>
      <div class="info-chip"><span class="info-chip__label">Modo 2</span><span class="info-chip__value">{1, ${phi2[1].toFixed(3)}}</span></div>
    `;

    // ODE: state = [x1, v1, x2, v2]
    // x1'' = (-K[0][0]*x1 - K[0][1]*x2) / m1
    // x2'' = (-K[1][0]*x1 - K[1][1]*x2) / m2
    const f_ode = (t, y) => [
      y[1],
      (-K[0][0] * y[0] - K[0][1] * y[2]) / m1,
      y[3],
      (-K[1][0] * y[0] - K[1][1] * y[2]) / m2,
    ];

    // Long enough for five slow periods and, with close frequencies, two beats
    const beat = w2 - w1 > 1e-9 ? 2 * (2 * Math.PI) / (w2 - w1) : 0;
    const tEnd = w1 > 0 ? Math.min(Math.max(5 * T1, 5, beat), 60) : 10;
    const dt = 0.005;
    const sol = solve(f_ode, [x10, v10, x20, v20], [0, tEnd], dt);

    const tArr = sol.t;
    const x1Arr = extractComponent(sol.y, 0);
    const v1Arr = extractComponent(sol.y, 1);
    const x2Arr = extractComponent(sol.y, 2);
    const v2Arr = extractComponent(sol.y, 3);

    // Plot time response
    plotTimeSeries('plot-time', [
      { x: tArr, y: x1Arr, name: 'x\u2081(t)', color: '#00d4ff' },
      { x: tArr, y: x2Arr, name: 'x\u2082(t)', color: '#ff6b35' },
    ], 'Respuesta Temporal');

    // Plot phase diagrams
    plotGeneric('plot-phase', [
      { x: x1Arr, y: v1Arr, name: 'Masa 1 (x\u2081, v\u2081)', color: '#00d4ff' },
      { x: x2Arr, y: v2Arr, name: 'Masa 2 (x\u2082, v\u2082)', color: '#ff6b35' },
    ], {
      title: 'Diagramas de Fase',
      xLabel: 'x (m)',
      yLabel: "x' (m/s)",
    });

    // Plot mode shapes
    const positions = [0, 1, 2]; // node positions: wall, m1, m2
    const mode1Shape = [0, phi1[0], phi1[1]];
    const mode2Shape = [0, phi2[0], phi2[1]];
    plotGeneric('plot-modes', [
      { x: positions, y: mode1Shape, name: `Modo 1 (\u03c9\u2081=${w1.toFixed(2)})`, color: '#00d4ff' },
      { x: positions, y: mode2Shape, name: `Modo 2 (\u03c9\u2082=${w2.toFixed(2)})`, color: '#ff6b35' },
    ], {
      title: 'Modos de Vibracion',
      xLabel: 'Posicion (nodo)',
      yLabel: 'Amplitud normalizada',
      shapes: [{
        type: 'line', x0: 0, x1: 2, y0: 0, y1: 0,
        line: { color: '#333', width: 1, dash: 'dash' },
      }],
    });

    // Animation
    animator.setSolution(tArr, x1Arr, x2Arr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-modes');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-phase');
    purge('plot-modes');
  };
}
