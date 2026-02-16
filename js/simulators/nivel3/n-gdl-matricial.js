// ===== Simulador: Analisis Matricial N-GDL =====
// Ecuacion: [M]{x''} + [K]{x} = {0}

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { buildChainMatricesN, solveEigenNxN } from '../../engine/eigenNdof.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimatorNDOF } from '../../ui/animator-ndof.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252',
                '#00bcd4', '#ff9800'];

export default function mount(container) {
  let animator = null;
  let currentN = 3;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Analisis Matricial N-GDL</h1>
        <p class="simulator__subtitle">Formulacion matricial de sistemas con N grados de libertad</p>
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
          <button class="chart-tab" data-chart="spectrum">Espectro</button>
          <button class="chart-tab" data-chart="matrices">Matrices</button>
        </div>
        <div class="plot-container" id="plot-time"></div>
        <div class="plot-container" id="plot-spectrum" style="display:none"></div>
        <div class="plot-container" id="plot-matrices" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  // Controls
  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSelect({
    id: 'p-N', label: 'Grados de libertad (N)',
    options: [2,3,4,5,6,7,8].map(n => ({ value: String(n), text: `${n} GDL` })),
    value: '3',
    onChange: liveUpdate,
  }));

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa uniforme (m)', min: 0.5, max: 20, value: 2, step: 0.5, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez uniforme (k)', min: 10, max: 1000, value: 200, step: 10, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x10', label: 'Desplazamiento inicial x\u2081\u2080', min: -1, max: 1, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));

  grid.appendChild(createSelect({
    id: 'p-bc', label: 'Condicion frontera derecha',
    options: [
      { value: 'free', text: 'Libre' },
      { value: 'fixed', text: 'Empotrado' },
    ],
    value: 'free',
    onChange: liveUpdate,
  }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-spectrum').style.display = chart === 'spectrum' ? '' : 'none';
    document.getElementById('plot-matrices').style.display = chart === 'matrices' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimatorNDOF(canvas, { N: currentN });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const N = parseInt(document.getElementById('p-N').value);
    const m = getValue('p-m');
    const k = getValue('p-k');
    const x10 = getValue('p-x10');
    const bc = document.getElementById('p-bc').value;

    // Rebuild animator if N changed
    if (N !== currentN) {
      currentN = N;
      animator.destroy();
      animator = createAnimatorNDOF(canvas, { N });
      document.getElementById('btn-play').onclick = () => animator.play();
      document.getElementById('btn-pause').onclick = () => animator.pause();
    }

    // Build matrices
    const masses = new Array(N).fill(m);
    const stiffnesses = new Array(N + 1);
    stiffnesses[0] = k; // left wall
    for (let i = 1; i < N; i++) stiffnesses[i] = k;
    stiffnesses[N] = bc === 'fixed' ? k : 0; // right boundary

    const { M, K } = buildChainMatricesN(masses, stiffnesses);

    // Solve eigenvalue problem
    const eigen = solveEigenNxN(M, K);
    const { omega, phi } = eigen;

    // Info chips
    let infoHTML = '';
    for (let i = 0; i < N; i++) {
      infoHTML += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(i+1)} =</span><span class="info-chip__value">${omega[i].toFixed(3)} rad/s</span></div>`;
    }
    // Matrix display
    infoHTML += `<div class="info-chip" style="grid-column: 1/-1;"><span class="info-chip__label">[M]</span><span class="info-chip__value" style="font-size:10px">${matrixToString(M)}</span></div>`;
    infoHTML += `<div class="info-chip" style="grid-column: 1/-1;"><span class="info-chip__label">[K]</span><span class="info-chip__value" style="font-size:10px">${matrixToString(K)}</span></div>`;
    document.getElementById('sim-info').innerHTML = infoHTML;

    // ODE: state = [x0, v0, x1, v1, ..., xN-1, vN-1]
    // x_i'' = (1/m_i) * sum_j(-K[i][j] * x_j)
    const f_ode = (t, y) => {
      const dydt = new Array(2 * N);
      for (let i = 0; i < N; i++) {
        dydt[2 * i] = y[2 * i + 1]; // dx_i/dt = v_i
        let force = 0;
        for (let j = 0; j < N; j++) {
          force -= K[i][j] * y[2 * j];
        }
        dydt[2 * i + 1] = force / M[i][i]; // dv_i/dt = F_i/m_i
      }
      return dydt;
    };

    // Initial conditions: only x1 displaced
    const y0 = new Array(2 * N).fill(0);
    y0[0] = x10;

    const minOmega = omega.find(w => w > 0.01) || 1;
    const maxPeriod = (2 * Math.PI) / minOmega;
    const tEnd = Math.max(5 * maxPeriod, 5);
    const dt = 0.005;
    const sol = solve(f_ode, y0, [0, tEnd], dt);

    const tArr = sol.t;

    // Extract displacements for each mass
    const xArrays = [];
    for (let i = 0; i < N; i++) {
      xArrays.push(extractComponent(sol.y, 2 * i));
    }

    // Plot time response
    const traces = xArrays.map((x, i) => ({
      x: tArr, y: x,
      name: `x${sub(i+1)}(t)`,
      color: COLORS[i % COLORS.length],
    }));
    plotTimeSeries('plot-time', traces, 'Respuesta Temporal');

    // Plot frequency spectrum (bar chart of natural frequencies)
    plotSpectrum('plot-spectrum', omega, N);

    // Plot matrix visualization
    plotMatrices('plot-matrices', M, K, N);

    // Animation
    animator.setSolution(tArr, xArrays);
    animator.play();
  }

  function plotSpectrum(divId, omega, N) {
    const data = [{
      x: omega.map((_, i) => `\u03c9${sub(i+1)}`),
      y: omega,
      type: 'bar',
      marker: {
        color: omega.map((_, i) => COLORS[i % COLORS.length]),
      },
      text: omega.map(w => w.toFixed(3)),
      textposition: 'auto',
      textfont: { color: '#e0e0e0', size: 11 },
    }];

    const layout = {
      paper_bgcolor: '#12122a',
      plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Frecuencias Naturales', font: { size: 14 } },
      xaxis: { gridcolor: '#1e1e3a', title: 'Modo' },
      yaxis: { gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a', title: '\u03c9 (rad/s)' },
    };

    Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
  }

  function plotMatrices(divId, M, K, N) {
    // Heatmap of K matrix
    const Kvals = [];
    const labels = [];
    for (let i = 0; i < N; i++) {
      labels.push(`${i + 1}`);
      const row = [];
      for (let j = 0; j < N; j++) row.push(K[i][j]);
      Kvals.push(row);
    }

    const data = [{
      z: Kvals.reverse(),
      x: labels,
      y: [...labels].reverse(),
      type: 'heatmap',
      colorscale: [
        [0, '#0a0a4a'],
        [0.5, '#12122a'],
        [1, '#00d4ff'],
      ],
      showscale: true,
      colorbar: { tickfont: { color: '#e0e0e0' } },
      text: Kvals.map(row => row.map(v => v.toFixed(0))),
      texttemplate: '%{text}',
      textfont: { color: '#e0e0e0', size: 11 },
    }];

    const layout = {
      paper_bgcolor: '#12122a',
      plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Matriz de Rigidez [K]', font: { size: 14 } },
      xaxis: { title: 'Columna', dtick: 1 },
      yaxis: { title: 'Fila', dtick: 1 },
    };

    Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
  }

  function reset() {
    animator.reset();
    purge('plot-time');
    purge('plot-spectrum');
    purge('plot-matrices');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-time');
    purge('plot-spectrum');
    purge('plot-matrices');
  };
}

// Subscript helper
function sub(n) {
  const subs = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  return String(n).split('').map(d => subs[parseInt(d)]).join('');
}

// Format matrix to compact string
function matrixToString(A) {
  const N = A.length;
  const rows = [];
  for (let i = 0; i < N; i++) {
    const vals = [];
    for (let j = 0; j < N; j++) {
      const v = A[i][j];
      vals.push(Math.abs(v) < 1e-10 ? '0' : Number(v).toFixed(1));
    }
    rows.push('[' + vals.join(', ') + ']');
  }
  return rows.join(' ');
}
