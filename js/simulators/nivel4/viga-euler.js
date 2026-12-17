// ===== Simulador: Viga Euler-Bernoulli =====
// EI * d⁴w/dx⁴ + ρA * d²w/dt² = 0
// Modal solution: w(x,t) = Σ φn(x) * [An cos(ωn t) + Bn sin(ωn t)]

import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimatorContinuous } from '../../ui/animator-continuous.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

// ===== Beam mode shape computation for different BCs =====

/**
 * Simply Supported (pinned-pinned):
 * φn(x) = sin(nπx/L), βnL = nπ, ωn = (nπ/L)² √(EI/ρA)
 */
function modesSimplySupported(n, L, EI, rhoA) {
  const betaL = n * Math.PI;
  const beta = betaL / L;
  const omega = beta * beta * Math.sqrt(EI / rhoA);
  const phi = x => Math.sin(n * Math.PI * x / L);
  return { omega, phi, betaL };
}

/**
 * Cantilever (clamped-free):
 * cos(βL)cosh(βL) = -1
 * φn(x) = cosh(βx) - cos(βx) - σ[sinh(βx) - sin(βx)]
 * σ = [cosh(βL) + cos(βL)] / [sinh(βL) + sin(βL)]
 */
const CANTILEVER_BETAL = [1.8751, 4.6941, 7.8548, 10.9955, 14.1372, 17.2788, 20.4204, 23.5619];

function modesCantilever(n, L, EI, rhoA) {
  const betaL = n <= CANTILEVER_BETAL.length
    ? CANTILEVER_BETAL[n - 1]
    : (2 * n - 1) * Math.PI / 2;
  const beta = betaL / L;
  const omega = beta * beta * Math.sqrt(EI / rhoA);

  const coshBL = Math.cosh(betaL);
  const cosBL = Math.cos(betaL);
  const sinhBL = Math.sinh(betaL);
  const sinBL = Math.sin(betaL);
  const sigma = (coshBL + cosBL) / (sinhBL + sinBL);

  const phi = x => {
    const bx = beta * x;
    return Math.cosh(bx) - Math.cos(bx) - sigma * (Math.sinh(bx) - Math.sin(bx));
  };

  return { omega, phi, betaL };
}

/**
 * Clamped-Clamped:
 * cos(βL)cosh(βL) = 1
 * φn(x) = cosh(βx) - cos(βx) - σ[sinh(βx) - sin(βx)]
 * σ = [cosh(βL) - cos(βL)] / [sinh(βL) - sin(βL)]
 */
const CLAMPED_CLAMPED_BETAL = [4.7300, 7.8532, 10.9956, 14.1372, 17.2788, 20.4204, 23.5619, 26.7035];

function modesClampedClamped(n, L, EI, rhoA) {
  const betaL = n <= CLAMPED_CLAMPED_BETAL.length
    ? CLAMPED_CLAMPED_BETAL[n - 1]
    : (2 * n + 1) * Math.PI / 2;
  const beta = betaL / L;
  const omega = beta * beta * Math.sqrt(EI / rhoA);

  const coshBL = Math.cosh(betaL);
  const cosBL = Math.cos(betaL);
  const sinhBL = Math.sinh(betaL);
  const sinBL = Math.sin(betaL);
  const sigma = (coshBL - cosBL) / (sinhBL - sinBL);

  const phi = x => {
    const bx = beta * x;
    return Math.cosh(bx) - Math.cos(bx) - sigma * (Math.sinh(bx) - Math.sin(bx));
  };

  return { omega, phi, betaL };
}

function getBeamModes(bcType, n, L, EI, rhoA) {
  switch (bcType) {
    case 'simply-supported': return modesSimplySupported(n, L, EI, rhoA);
    case 'cantilever': return modesCantilever(n, L, EI, rhoA);
    case 'clamped-clamped': return modesClampedClamped(n, L, EI, rhoA);
    default: return modesSimplySupported(n, L, EI, rhoA);
  }
}

function getBCConfig(bcType) {
  switch (bcType) {
    case 'simply-supported': return { bcLeft: 'pinned', bcRight: 'pinned' };
    case 'cantilever': return { bcLeft: 'clamped', bcRight: 'free' };
    case 'clamped-clamped': return { bcLeft: 'clamped', bcRight: 'clamped' };
    default: return { bcLeft: 'pinned', bcRight: 'pinned' };
  }
}

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Viga Euler-Bernoulli</h1>
        <p class="simulator__subtitle">Vibracion transversal de vigas con distintas condiciones de frontera</p>
        <div class="simulator__equation">EI \u00B7 \u2202\u2074w/\u2202x\u2074 + \u03C1A \u00B7 \u2202\u00B2w/\u2202t\u00B2 = 0</div>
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
          <button class="chart-tab active" data-chart="modes">Modos de Flexion</button>
          <button class="chart-tab" data-chart="snapshots">Snapshots</button>
          <button class="chart-tab" data-chart="spectrum">Espectro</button>
        </div>
        <div class="plot-container" id="plot-modes"></div>
        <div class="plot-container" id="plot-snapshots" style="display:none"></div>
        <div class="plot-container" id="plot-spectrum" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSelect({
    id: 'p-bc', label: 'Condiciones de frontera',
    options: [
      { value: 'simply-supported', text: 'Simplemente apoyada' },
      { value: 'cantilever', text: 'Voladizo (empotrada-libre)' },
      { value: 'clamped-clamped', text: 'Biempotrada' },
    ],
    value: 'simply-supported',
    onChange: () => {
      rebuildAnimator();
      liveUpdate();
    },
  }));

  grid.appendChild(createSlider({ id: 'p-L', label: 'Longitud (L)', min: 0.5, max: 5, value: 1, step: 0.1, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-EI', label: 'Rigidez flexural (EI)', min: 1, max: 1000, value: 100, step: 1, unit: 'N\u00B7m\u00B2', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rhoA', label: 'Masa por longitud (\u03C1A)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-Nmodes', label: 'Modos (N)', min: 1, max: 8, value: 4, step: 1, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-A', label: 'Flecha inicial m\u00E1xima', min: 0.01, max: 0.5, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-xp', label: 'Posicion carga (x\u2080/L)', min: 0.1, max: 0.9, value: 0.5, step: 0.05, unit: '', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-modes').style.display = chart === 'modes' ? '' : 'none';
    document.getElementById('plot-snapshots').style.display = chart === 'snapshots' ? '' : 'none';
    document.getElementById('plot-spectrum').style.display = chart === 'spectrum' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');

  function rebuildAnimator() {
    if (animator) animator.destroy();
    const bcType = document.getElementById('p-bc').value;
    const { bcLeft, bcRight } = getBCConfig(bcType);
    animator = createAnimatorContinuous(canvas, { type: 'beam', bcLeft, bcRight, label: 'w(x,t)' });
    document.getElementById('btn-play').onclick = () => animator.play();
    document.getElementById('btn-pause').onclick = () => animator.pause();
  }

  rebuildAnimator();

  function simulate() {
    const bcType = document.getElementById('p-bc').value;
    const L = getValue('p-L');
    const EI = getValue('p-EI');
    const rhoA = getValue('p-rhoA');
    const Nmodes = Math.round(getValue('p-Nmodes'));
    const A = getValue('p-A');
    const xp = getValue('p-xp') * L;

    // Compute mode shapes and frequencies
    const modes = [];
    for (let n = 1; n <= Nmodes; n++) {
      modes.push(getBeamModes(bcType, n, L, EI, rhoA));
    }

    // Spatial discretization
    const Nx = 200;
    const xArr = Array.from({ length: Nx + 1 }, (_, i) => (i / Nx) * L);

    // Evaluate mode shapes on grid and normalize
    const phiGrid = []; // phiGrid[modeIdx][xi]
    for (let n = 0; n < Nmodes; n++) {
      const vals = xArr.map(x => modes[n].phi(x));
      const maxAbs = Math.max(...vals.map(Math.abs), 1e-15);
      phiGrid.push(vals.map(v => v / maxAbs));
    }

    // Point load P at xp, released at t = 0: the static deflection expands as
    //   An = P·φn(xp) / (Mn·ωn²·ρA),  Mn = ∫φn² dx
    // Mn differs between modes for clamped and cantilever beams, so it is
    // computed on the grid. The result is then scaled so the initial
    // deflection peak equals A (the old code scaled the largest coefficient).
    const dxg = L / Nx;
    const ixp = Math.round((xp / L) * Nx);
    const An = [];
    for (let n = 0; n < Nmodes; n++) {
      let Mn = 0;
      for (let i = 0; i <= Nx; i++) Mn += (i === 0 || i === Nx ? 0.5 : 1) * phiGrid[n][i] ** 2 * dxg;
      An.push(phiGrid[n][ixp] / (Mn * modes[n].omega * modes[n].omega));
    }
    let w0Peak = 1e-300;
    for (let i = 0; i <= Nx; i++) {
      let w0 = 0;
      for (let n = 0; n < Nmodes; n++) w0 += An[n] * phiGrid[n][i];
      w0Peak = Math.max(w0Peak, Math.abs(w0));
    }
    for (let n = 0; n < Nmodes; n++) An[n] *= A / w0Peak;

    // Time
    const T1 = (2 * Math.PI) / modes[0].omega;
    const tEnd = 3 * T1;
    const Nt = 500;
    const tArr = Array.from({ length: Nt }, (_, i) => (i / (Nt - 1)) * tEnd);

    // Compute w(x,t) = Σ An * φn(x) * cos(ωn * t)
    const uMatrix = [];
    for (let xi = 0; xi <= Nx; xi++) {
      const row = new Array(Nt);
      for (let ti = 0; ti < Nt; ti++) {
        let w = 0;
        for (let n = 0; n < Nmodes; n++) {
          w += An[n] * phiGrid[n][xi] * Math.cos(modes[n].omega * tArr[ti]);
        }
        row[ti] = w;
      }
      uMatrix.push(row);
    }

    // Info chips
    let info = '';
    for (let n = 0; n < Nmodes; n++) {
      const fn = modes[n].omega / (2 * Math.PI);
      info += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(n+1)} =</span><span class="info-chip__value">${modes[n].omega.toFixed(2)} rad/s</span></div>`;
      info += `<div class="info-chip"><span class="info-chip__label">f${sub(n+1)} =</span><span class="info-chip__value">${fn.toFixed(3)} Hz</span></div>`;
    }
    // Frequency ratios
    if (Nmodes > 1) {
      info += `<div class="info-chip"><span class="info-chip__label">\u03c9\u2082/\u03c9\u2081 =</span><span class="info-chip__value">${(modes[1].omega/modes[0].omega).toFixed(2)}</span></div>`;
    }
    info += `<p class="sim-note">Carga puntual en x\u2080 que se suelta en t = 0. ${T1 < 2 ? `La animaci\u00F3n va ${(2 / T1).toFixed(1)} veces m\u00E1s lenta que la realidad (un periodo del modo 1 cada 2 s).` : 'La animaci\u00F3n va a velocidad real.'}</p>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Plot mode shapes =====
    const modeTraces = [];
    for (let n = 0; n < Nmodes; n++) {
      modeTraces.push({
        x: xArr, y: phiGrid[n],
        name: `Modo ${n+1} (\u03c9=${modes[n].omega.toFixed(1)})`,
        color: COLORS[n % COLORS.length],
      });
    }
    plotGeneric('plot-modes', modeTraces, {
      title: 'Modos de Flexion \u03C6\u2099(x)',
      xLabel: 'x (m)',
      yLabel: 'Amplitud normalizada',
      shapes: [{
        type: 'line', x0: 0, x1: L, y0: 0, y1: 0,
        line: { color: '#333', width: 1, dash: 'dash' },
      }],
    });

    // ===== Snapshots =====
    const nSnaps = 5;
    const snapTraces = [];
    for (let s = 0; s < nSnaps; s++) {
      const ti = Math.round((s / (nSnaps - 1)) * (Nt - 1));
      const uSnap = xArr.map((_, xi) => uMatrix[xi][ti]);
      snapTraces.push({
        x: xArr, y: uSnap,
        name: `t = ${tArr[ti].toFixed(4)} s`,
        color: COLORS[s % COLORS.length],
      });
    }
    plotGeneric('plot-snapshots', snapTraces, {
      title: 'Deflexion de la Viga en distintos instantes',
      xLabel: 'x (m)',
      yLabel: 'w(x,t) (m)',
    });

    // ===== Frequency spectrum =====
    const omegas = modes.map(m => m.omega);
    const specData = [{
      x: omegas.map((_, i) => `\u03c9${sub(i+1)}`),
      y: omegas,
      type: 'bar',
      marker: { color: omegas.map((_, i) => COLORS[i % COLORS.length]) },
      text: omegas.map(w => w.toFixed(2)),
      textposition: 'auto',
      textfont: { color: '#e0e0e0', size: 11 },
    }];
    const specLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Frecuencias Naturales de Flexion', font: { size: 14 } },
      xaxis: { title: 'Modo' },
      yaxis: { title: '\u03c9 (rad/s)' },
    };
    Plotly.newPlot('plot-spectrum', specData, specLayout, { responsive: true, displayModeBar: false });

    // Animation
    const { bcLeft, bcRight } = getBCConfig(bcType);
    if (animator) animator.destroy();
    animator = createAnimatorContinuous(canvas, { type: 'beam', bcLeft, bcRight, label: 'w(x,t)' });
    document.getElementById('btn-play').onclick = () => animator.play();
    document.getElementById('btn-pause').onclick = () => animator.pause();

    animator.setSolution(xArr, tArr, uMatrix);
    animator.setSpeed(Math.min(1, T1 / 2));
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-modes');
    purge('plot-snapshots');
    purge('plot-spectrum');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-modes');
    purge('plot-snapshots');
    purge('plot-spectrum');
  };
}

function sub(n) {
  const subs = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  return String(n).split('').map(d => subs[parseInt(d)]).join('');
}
