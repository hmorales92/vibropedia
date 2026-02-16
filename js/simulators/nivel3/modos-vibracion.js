// ===== Simulador: Modos de Vibracion =====
// Ecuacion: det([K] - omega^2[M]) = 0

import { buildChainMatricesN, solveEigenNxN } from '../../engine/eigenNdof.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimatorNDOF } from '../../ui/animator-ndof.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252',
                '#00bcd4', '#ff9800'];

export default function mount(container) {
  let animator = null;
  let currentN = 3;
  let eigenResult = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Modos de Vibracion</h1>
        <p class="simulator__subtitle">Formas modales y frecuencias naturales de sistemas N-GDL</p>
        <div class="simulator__equation">det([K] - \u03c9\u00B2[M]) = 0</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Animacion del Modo Seleccionado</div>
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
          <button class="chart-tab active" data-chart="all-modes">Todos los Modos</button>
          <button class="chart-tab" data-chart="single-mode">Modo Individual</button>
          <button class="chart-tab" data-chart="ortho">Ortogonalidad</button>
        </div>
        <div class="plot-container" id="plot-all-modes"></div>
        <div class="plot-container" id="plot-single-mode" style="display:none"></div>
        <div class="plot-container" id="plot-ortho" style="display:none"></div>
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
    onChange: () => {
      updateModeSelector();
      liveUpdate();
    },
  }));

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa uniforme (m)', min: 0.5, max: 20, value: 2, step: 0.5, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez uniforme (k)', min: 10, max: 1000, value: 200, step: 10, unit: 'N/m', onChange: liveUpdate }));

  // Mode selector (will be rebuilt when N changes)
  const modeWrap = document.createElement('div');
  modeWrap.id = 'mode-selector-wrap';
  grid.appendChild(modeWrap);

  function updateModeSelector() {
    const N = parseInt(document.getElementById('p-N').value);
    const wrap = document.getElementById('mode-selector-wrap');
    wrap.innerHTML = '';
    wrap.appendChild(createSelect({
      id: 'p-mode', label: 'Modo a visualizar',
      options: Array.from({ length: N }, (_, i) => ({ value: String(i + 1), text: `Modo ${i + 1}` })),
      value: '1',
      onChange: liveUpdate,
    }));
  }
  updateModeSelector();

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-all-modes').style.display = chart === 'all-modes' ? '' : 'none';
    document.getElementById('plot-single-mode').style.display = chart === 'single-mode' ? '' : 'none';
    document.getElementById('plot-ortho').style.display = chart === 'ortho' ? '' : 'none';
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
    const modeIdx = parseInt(document.getElementById('p-mode')?.value || '1') - 1;

    // Rebuild animator if N changed
    if (N !== currentN) {
      currentN = N;
      animator.destroy();
      animator = createAnimatorNDOF(canvas, { N });
      document.getElementById('btn-play').onclick = () => animator.play();
      document.getElementById('btn-pause').onclick = () => animator.pause();
    }

    // Build matrices (fixed-free: left wall, right free)
    const masses = new Array(N).fill(m);
    const stiffnesses = new Array(N + 1);
    stiffnesses[0] = k;
    for (let i = 1; i < N; i++) stiffnesses[i] = k;
    stiffnesses[N] = 0; // free end

    const { M, K } = buildChainMatricesN(masses, stiffnesses);
    const eigen = solveEigenNxN(M, K);
    eigenResult = eigen;
    const { omega, phi } = eigen;

    // Clamp mode index
    const safeMode = Math.min(modeIdx, N - 1);

    // Info chips
    let infoHTML = `<div class="info-chip"><span class="info-chip__label">Modo</span><span class="info-chip__value">${safeMode + 1} de ${N}</span></div>`;
    infoHTML += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(safeMode+1)} =</span><span class="info-chip__value">${omega[safeMode].toFixed(3)} rad/s</span></div>`;
    infoHTML += `<div class="info-chip"><span class="info-chip__label">f${sub(safeMode+1)} =</span><span class="info-chip__value">${(omega[safeMode]/(2*Math.PI)).toFixed(3)} Hz</span></div>`;
    for (let i = 0; i < N; i++) {
      if (i === safeMode) continue;
      infoHTML += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(i+1)} =</span><span class="info-chip__value">${omega[i].toFixed(3)} rad/s</span></div>`;
    }
    document.getElementById('sim-info').innerHTML = infoHTML;

    // ===== Plot all mode shapes =====
    const positions = Array.from({ length: N + 1 }, (_, i) => i);
    const modeTraces = [];
    for (let j = 0; j < N; j++) {
      const shape = [0, ...phi[j]]; // wall node = 0
      modeTraces.push({
        x: positions, y: shape,
        name: `Modo ${j + 1} (\u03c9=${omega[j].toFixed(2)})`,
        color: COLORS[j % COLORS.length],
        dash: j === safeMode ? 'solid' : 'dot',
        width: j === safeMode ? 3 : 1.5,
      });
    }
    plotGeneric('plot-all-modes', modeTraces, {
      title: 'Formas Modales',
      xLabel: 'Nodo (0=pared)',
      yLabel: 'Amplitud normalizada',
      shapes: [{
        type: 'line', x0: 0, x1: N, y0: 0, y1: 0,
        line: { color: '#333', width: 1, dash: 'dash' },
      }],
    });

    // ===== Plot single mode (animated sine shape) =====
    // Show the mode shape as a function plotted at multiple time snapshots
    const phiMode = phi[safeMode];
    const snapshots = 8;
    const singleTraces = [];
    for (let s = 0; s < snapshots; s++) {
      const phase = (s / snapshots) * 2 * Math.PI;
      const amp = Math.cos(phase);
      const shape = [0, ...phiMode.map(v => v * amp)];
      singleTraces.push({
        x: positions, y: shape,
        name: s === 0 ? `Modo ${safeMode + 1}` : '',
        color: COLORS[safeMode % COLORS.length],
        dash: 'solid',
        width: s === 0 ? 2.5 : 0.8,
      });
    }
    plotGeneric('plot-single-mode', singleTraces, {
      title: `Modo ${safeMode + 1} — Envolvente (\u03c9=${omega[safeMode].toFixed(3)} rad/s)`,
      xLabel: 'Nodo',
      yLabel: 'Amplitud',
      shapes: [{
        type: 'line', x0: 0, x1: N, y0: 0, y1: 0,
        line: { color: '#333', width: 1, dash: 'dash' },
      }],
    });

    // ===== Orthogonality matrix: phi_i^T M phi_j =====
    plotOrthogonality('plot-ortho', phi, M, N);

    // ===== Animate selected mode =====
    const w = omega[safeMode] > 0.01 ? omega[safeMode] : 1;
    const T = (2 * Math.PI) / w;
    const nSteps = 500;
    const dt = (3 * T) / nSteps;
    const tArr = Array.from({ length: nSteps }, (_, i) => i * dt);
    const xMatrix = [];
    for (let i = 0; i < N; i++) {
      xMatrix.push(tArr.map(t => phiMode[i] * 0.5 * Math.cos(w * t)));
    }

    animator.setSolution(tArr, xMatrix);
    animator.play();
  }

  function plotOrthogonality(divId, phi, M, N) {
    // Compute phi_i^T * M * phi_j
    const orthoMatrix = [];
    const labels = [];
    for (let i = 0; i < N; i++) {
      labels.push(`${i + 1}`);
      const row = [];
      for (let j = 0; j < N; j++) {
        let val = 0;
        for (let d = 0; d < N; d++) {
          val += phi[i][d] * M[d][d] * phi[j][d];
        }
        row.push(val);
      }
      orthoMatrix.push(row);
    }

    const data = [{
      z: [...orthoMatrix].reverse(),
      x: labels,
      y: [...labels].reverse(),
      type: 'heatmap',
      colorscale: [
        [0, '#0a0a1a'],
        [0.5, '#1e1e3a'],
        [1, '#00e676'],
      ],
      showscale: true,
      colorbar: { tickfont: { color: '#e0e0e0' } },
      text: [...orthoMatrix].reverse().map(row => row.map(v => Math.abs(v) < 1e-6 ? '~0' : v.toFixed(3))),
      texttemplate: '%{text}',
      textfont: { color: '#e0e0e0', size: 11 },
    }];

    const layout = {
      paper_bgcolor: '#12122a',
      plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: '\u03A6\u1D40 [M] \u03A6 — Ortogonalidad modal', font: { size: 14 } },
      xaxis: { title: 'Modo j', dtick: 1 },
      yaxis: { title: 'Modo i', dtick: 1 },
    };

    Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
  }

  function reset() {
    animator.reset();
    purge('plot-all-modes');
    purge('plot-single-mode');
    purge('plot-ortho');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-all-modes');
    purge('plot-single-mode');
    purge('plot-ortho');
  };
}

function sub(n) {
  const subs = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  return String(n).split('').map(d => subs[parseInt(d)]).join('');
}
