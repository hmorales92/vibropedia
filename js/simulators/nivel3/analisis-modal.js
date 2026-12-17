// ===== Simulador: Analisis Modal (Superposicion Modal) =====
// Ecuacion: {x(t)} = [Phi]{q(t)}, cada q_r desacoplado

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { participationPercent } from '../../engine/modal.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { buildChainMatricesN, solveEigenNxN, matVecMul } from '../../engine/eigenNdof.js';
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
        <h1 class="simulator__title">Analisis Modal</h1>
        <p class="simulator__subtitle">Descomposicion en coordenadas modales y superposicion</p>
        <div class="simulator__equation">{x(t)} = [\u03A6]{q(t)} — Cada q\u1D63 desacoplado</div>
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
          <button class="chart-tab active" data-chart="physical">Respuesta Fisica</button>
          <button class="chart-tab" data-chart="modal">Coords Modales</button>
          <button class="chart-tab" data-chart="error">Error Truncamiento</button>
        </div>
        <div class="plot-container" id="plot-physical"></div>
        <div class="plot-container" id="plot-modal" style="display:none"></div>
        <div class="plot-container" id="plot-error" style="display:none"></div>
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
      updateModesSelector();
      liveUpdate();
    },
  }));

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa uniforme (m)', min: 0.5, max: 20, value: 2, step: 0.5, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez uniforme (k)', min: 10, max: 1000, value: 200, step: 10, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0, max: 100, value: 10, step: 1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-wexc', label: 'Frec. excitacion (\u03c9\u2091)', min: 0.1, max: 50, value: 5, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-x10', label: 'Desplazamiento inicial x\u2081\u2080', min: -1, max: 1, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));

  // Modes to include selector
  const modesWrap = document.createElement('div');
  modesWrap.id = 'modes-selector-wrap';
  grid.appendChild(modesWrap);

  function updateModesSelector() {
    const N = parseInt(document.getElementById('p-N').value);
    const wrap = document.getElementById('modes-selector-wrap');
    wrap.innerHTML = '';
    wrap.appendChild(createSelect({
      id: 'p-nmodes', label: 'Modos incluidos (truncamiento)',
      options: Array.from({ length: N }, (_, i) => ({
        value: String(i + 1),
        text: `${i + 1} de ${N}`,
      })),
      value: String(N),
      onChange: liveUpdate,
    }));
  }
  updateModesSelector();

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-physical').style.display = chart === 'physical' ? '' : 'none';
    document.getElementById('plot-modal').style.display = chart === 'modal' ? '' : 'none';
    document.getElementById('plot-error').style.display = chart === 'error' ? '' : 'none';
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
    const F0 = getValue('p-F0');
    const wExc = getValue('p-wexc');
    const x10 = getValue('p-x10');
    const nModes = parseInt(document.getElementById('p-nmodes')?.value || String(N));

    // Rebuild animator if N changed
    if (N !== currentN) {
      currentN = N;
      animator.destroy();
      animator = createAnimatorNDOF(canvas, { N });
      document.getElementById('btn-play').onclick = () => animator.play();
      document.getElementById('btn-pause').onclick = () => animator.pause();
    }

    // Build matrices (fixed-free)
    const masses = new Array(N).fill(m);
    const stiffnesses = new Array(N + 1);
    stiffnesses[0] = k;
    for (let i = 1; i < N; i++) stiffnesses[i] = k;
    stiffnesses[N] = 0; // free end

    const { M, K } = buildChainMatricesN(masses, stiffnesses);
    const { omega, phi } = solveEigenNxN(M, K);

    // Modal masses: M_r = phi_r^T M phi_r
    const modalMasses = [];
    for (let r = 0; r < N; r++) {
      let mr = 0;
      for (let i = 0; i < N; i++) mr += phi[r][i] * M[i][i] * phi[r][i];
      modalMasses.push(mr);
    }

    // Modal stiffnesses: K_r = omega_r^2 * M_r
    const modalStiffnesses = omega.map((w, r) => w * w * modalMasses[r]);

    // External force vector: F applied on mass 0 (top floor hit analogy)
    // F(t) = F0 * cos(wExc * t) applied to DOF 0
    // Modal force: f_r(t) = phi_r^T * F(t) = phi_r[0] * F0 * cos(wExc*t)
    const modalForceFactors = phi.map(p => p[0] * F0);

    // Initial conditions in modal coordinates
    // q_r(0) = (1/M_r) * phi_r^T * M * x0
    // x0 = [x10, 0, ..., 0]
    const x0 = new Array(N).fill(0);
    x0[0] = x10;

    const q0 = [];
    const dq0 = [];
    for (let r = 0; r < N; r++) {
      let qr = 0;
      for (let i = 0; i < N; i++) qr += phi[r][i] * M[i][i] * x0[i];
      q0.push(qr / modalMasses[r]);
      dq0.push(0);
    }

    // Participation factors
    const participations = [];
    for (let r = 0; r < N; r++) {
      let Lr = 0;
      for (let i = 0; i < N; i++) Lr += phi[r][i] * M[i][i];
      const gamma = Lr / modalMasses[r];
      participations.push(gamma);
    }

    // Time integration
    const minOmega = omega.find(w => w > 0.01) || 1;
    const maxPeriod = (2 * Math.PI) / minOmega;
    const step = chooseTimeStep({ omegaMax: Math.max(...omega, wExc), tEnd: Math.max(5 * maxPeriod, 8), maxSteps: 40000 });
    const tEnd = step.tEnd;
    const dt = step.dt;

    // ===== Full solution (all N modes) via direct ODE =====
    const f_full = (t, y) => {
      const dydt = new Array(2 * N);
      const Ft = F0 * Math.cos(wExc * t);
      for (let i = 0; i < N; i++) {
        dydt[2 * i] = y[2 * i + 1];
        let force = i === 0 ? Ft : 0;
        for (let j = 0; j < N; j++) force -= K[i][j] * y[2 * j];
        dydt[2 * i + 1] = force / M[i][i];
      }
      return dydt;
    };

    const y0Full = new Array(2 * N).fill(0);
    y0Full[0] = x10;
    const solFull = solve(f_full, y0Full, [0, tEnd], dt);
    const tArr = solFull.t;
    const nSteps = tArr.length;

    const xFull = []; // xFull[dof][step]
    for (let i = 0; i < N; i++) {
      xFull.push(extractComponent(solFull.y, 2 * i));
    }

    // ===== Modal solution (integrate each modal ODE independently) =====
    // q_r'' + omega_r^2 * q_r = f_r(t) / M_r
    const qArrays = []; // qArrays[mode][step]
    for (let r = 0; r < N; r++) {
      const wr = omega[r];
      const fr = modalForceFactors[r] / modalMasses[r];
      const fModal = (t, y) => [
        y[1],
        -wr * wr * y[0] + fr * Math.cos(wExc * t),
      ];
      const solR = solve(fModal, [q0[r], dq0[r]], [0, tEnd], dt);
      qArrays.push(extractComponent(solR.y, 0));
    }

    // Reconstruct physical response from truncated modal superposition
    const xTrunc = []; // xTrunc[dof][step]
    for (let i = 0; i < N; i++) {
      const xi = new Array(nSteps).fill(0);
      for (let r = 0; r < nModes; r++) {
        for (let s = 0; s < nSteps; s++) {
          xi[s] += phi[r][i] * qArrays[r][s];
        }
      }
      xTrunc.push(xi);
    }

    // ===== Info chips =====
    let infoHTML = '';
    const pctArr = participationPercent(phi, masses);
    for (let r = 0; r < N; r++) {
      const pct = pctArr[r].toFixed(1);
      infoHTML += `<div class="info-chip"><span class="info-chip__label">Modo ${r+1}</span><span class="info-chip__value">\u0393=${participations[r].toFixed(3)}, masa efectiva ${pct} %</span></div>`;
    }

    // Truncation error (RMS)
    let errSum = 0, fullSum = 0;
    for (let i = 0; i < N; i++) {
      for (let s = 0; s < nSteps; s++) {
        const diff = xFull[i][s] - xTrunc[i][s];
        errSum += diff * diff;
        fullSum += xFull[i][s] * xFull[i][s];
      }
    }
    const rmsError = fullSum > 0 ? Math.sqrt(errSum / fullSum) * 100 : 0;
    infoHTML += `<div class="info-chip"><span class="info-chip__label">Error RMS</span><span class="info-chip__value">${rmsError.toFixed(2)}%</span></div>`;
    infoHTML += `<div class="info-chip"><span class="info-chip__label">Modos usados</span><span class="info-chip__value">${nModes} de ${N}</span></div>`;

    infoHTML += `<p class="sim-note">Masa modal efectiva = \u0393\u00B2\u00B7M\u1D63: parte de la masa total que se mueve con cada modo cuando se excita la base. No depende de c\u00F3mo se escalen los modos y la suma de todos los modos es 100 %.</p>`;
    document.getElementById('sim-info').innerHTML = infoHTML;

    // ===== Plot physical response: exact vs truncated =====
    const physTraces = [];
    for (let i = 0; i < N; i++) {
      physTraces.push({
        x: tArr, y: xFull[i],
        name: `x${sub(i+1)} exacto`,
        color: COLORS[i % COLORS.length],
      });
      if (nModes < N) {
        physTraces.push({
          x: tArr, y: xTrunc[i],
          name: `x${sub(i+1)} truncado`,
          color: COLORS[i % COLORS.length],
          dash: 'dash',
        });
      }
    }
    plotTimeSeries('plot-physical', physTraces, nModes < N ? 'Respuesta Fisica: Exacta vs Truncada' : 'Respuesta Fisica (todos los modos)');

    // ===== Plot modal coordinates q_r(t) =====
    const modalTraces = [];
    for (let r = 0; r < N; r++) {
      modalTraces.push({
        x: tArr, y: qArrays[r],
        name: `q${sub(r+1)}(t)`,
        color: COLORS[r % COLORS.length],
        dash: r >= nModes ? 'dot' : 'solid',
      });
    }
    plotTimeSeries('plot-modal', modalTraces, 'Coordenadas Modales q\u1D63(t)', 'Tiempo (s)', 'q(t)');

    // ===== Plot truncation error vs number of modes =====
    const errVsModes = [];
    for (let nm = 1; nm <= N; nm++) {
      // Reconstruct with nm modes
      let eSum = 0, fSum = 0;
      for (let i = 0; i < N; i++) {
        for (let s = 0; s < nSteps; s++) {
          let xt = 0;
          for (let r = 0; r < nm; r++) xt += phi[r][i] * qArrays[r][s];
          const diff = xFull[i][s] - xt;
          eSum += diff * diff;
          fSum += xFull[i][s] * xFull[i][s];
        }
      }
      errVsModes.push(fSum > 0 ? Math.sqrt(eSum / fSum) * 100 : 0);
    }

    const errData = [{
      x: Array.from({ length: N }, (_, i) => i + 1),
      y: errVsModes,
      type: 'bar',
      marker: {
        color: Array.from({ length: N }, (_, i) => i < nModes ? '#00e676' : '#ff5252'),
      },
      text: errVsModes.map(e => e.toFixed(2) + '%'),
      textposition: 'auto',
      textfont: { color: '#e0e0e0', size: 11 },
    }];

    const errLayout = {
      paper_bgcolor: '#12122a',
      plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Error de Truncamiento vs Modos Incluidos', font: { size: 14 } },
      xaxis: { title: 'Numero de modos', dtick: 1 },
      yaxis: { title: 'Error RMS (%)' },
    };

    Plotly.newPlot('plot-error', errData, errLayout, { responsive: true, displayModeBar: false });

    // ===== Animation (full response) =====
    animator.setSolution(tArr, xFull);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-physical');
    purge('plot-modal');
    purge('plot-error');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-physical');
    purge('plot-modal');
    purge('plot-error');
  };
}

function sub(n) {
  const subs = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  return String(n).split('').map(d => subs[parseInt(d)]).join('');
}
