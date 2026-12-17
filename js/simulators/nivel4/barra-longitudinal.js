// ===== Simulador: Vibracion Longitudinal de Barras =====
// EA · d²u/dx² = ρA · d²u/dt²  →  d²u/dt² = c² d²u/dx², c = √(E/ρ)
// Modal solution: u(x,t) = Σ φn(x) [An cos(ωn t) + Bn sin(ωn t)]
// Golpe (impulso I) en x₀:      Bn = I·φn(x₀) / (ρA·Mn·ωn),  An = 0
// Fuerza P en x₀ que se suelta: An = P·φn(x₀) / (Mn·ωn²·ρA),  Bn = 0
// con Mn = ∫φn² dx = L/2 para los modos seno/coseno.

import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimatorContinuous } from '../../ui/animator-continuous.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

/**
 * Mode shapes and frequencies for longitudinal bar vibration.
 *
 * Fixed-Free: φn(x) = sin((2n-1)πx/(2L)), ωn = (2n-1)πc/(2L)
 * Fixed-Fixed: φn(x) = sin(nπx/L), ωn = nπc/L
 * Free-Free: φn(x) = cos(nπx/L), ωn = nπc/L  (n=0 is rigid body)
 */
function getBarMode(bcType, n, L, c) {
  switch (bcType) {
    case 'fixed-free': {
      const betaL = (2 * n - 1) * Math.PI / 2;
      const omega = betaL * c / L;
      const phi = x => Math.sin(betaL * x / L);
      return { omega, phi };
    }
    case 'fixed-fixed': {
      const omega = n * Math.PI * c / L;
      const phi = x => Math.sin(n * Math.PI * x / L);
      return { omega, phi };
    }
    case 'free-free': {
      if (n === 0) {
        return { omega: 0, phi: () => 1 }; // rigid body mode
      }
      const omega = n * Math.PI * c / L;
      const phi = x => Math.cos(n * Math.PI * x / L);
      return { omega, phi };
    }
    default:
      return getBarMode('fixed-free', n, L, c);
  }
}

function getBCConfig(bcType) {
  switch (bcType) {
    case 'fixed-free': return { bcLeft: 'fixed', bcRight: 'free' };
    case 'fixed-fixed': return { bcLeft: 'fixed', bcRight: 'fixed' };
    case 'free-free': return { bcLeft: 'free', bcRight: 'free' };
    default: return { bcLeft: 'fixed', bcRight: 'free' };
  }
}

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Vibracion Longitudinal de Barras</h1>
        <p class="simulator__subtitle">Vibracion axial de barras elasticas — ecuacion de onda 1D</p>
        <div class="simulator__equation">\u2202\u00B2u/\u2202t\u00B2 = c\u00B2 \u00B7 \u2202\u00B2u/\u2202x\u00B2, &nbsp; c = \u221A(E/\u03C1)</div>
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
          <button class="chart-tab active" data-chart="modes">Modos Longitudinales</button>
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
      { value: 'fixed-free', text: 'Fija-Libre' },
      { value: 'fixed-fixed', text: 'Fija-Fija' },
      { value: 'free-free', text: 'Libre-Libre' },
    ],
    value: 'fixed-free',
    onChange: () => {
      rebuildAnimator();
      liveUpdate();
    },
  }));

  grid.appendChild(createSlider({ id: 'p-L', label: 'Longitud (L)', min: 0.5, max: 5, value: 1, step: 0.1, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-E', label: 'Modulo de Young (E)', min: 1, max: 210, value: 70, step: 1, unit: 'GPa', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rho', label: 'Densidad (\u03C1)', min: 500, max: 10000, value: 2700, step: 100, unit: 'kg/m\u00B3', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-Nmodes', label: 'Modos (N)', min: 1, max: 8, value: 4, step: 1, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSelect({
    id: 'p-ic', label: 'Condici\u00F3n inicial',
    options: [
      { value: 'impulse', text: 'Golpe de martillo en x\u2080 (velocidad inicial)' },
      { value: 'release', text: 'Fuerza en x\u2080 que se suelta (desplazamiento inicial)' },
    ],
    value: 'impulse',
    onChange: liveUpdate,
  }));
  grid.appendChild(createSlider({ id: 'p-A', label: 'Desplazamiento m\u00E1ximo', min: 0.001, max: 0.1, value: 0.01, step: 0.001, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-xp', label: 'Posici\u00F3n del golpe o fuerza (x\u2080/L)', min: 0.1, max: 0.9, value: 0.8, step: 0.05, unit: '', onChange: liveUpdate }));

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
    animator = createAnimatorContinuous(canvas, { type: 'bar', bcLeft, bcRight, label: 'u(x,t)' });
    document.getElementById('btn-play').onclick = () => animator.play();
    document.getElementById('btn-pause').onclick = () => animator.pause();
  }

  rebuildAnimator();

  function simulate() {
    const bcType = document.getElementById('p-bc').value;
    const L = getValue('p-L');
    const E = getValue('p-E') * 1e9;
    let ic = document.getElementById('p-ic').value;
    const rho = getValue('p-rho');
    const Nmodes = Math.round(getValue('p-Nmodes'));
    const A = getValue('p-A');
    const xp = getValue('p-xp') * L;

    const c = Math.sqrt(E / rho);

    // Compute modes (skip rigid body for free-free)
    const startN = bcType === 'free-free' ? 1 : 1;
    const modes = [];
    for (let n = startN; n < startN + Nmodes; n++) {
      modes.push(getBarMode(bcType, n, L, c));
    }

    // Spatial discretization
    const Nx = 200;
    const xArr = Array.from({ length: Nx + 1 }, (_, i) => (i / Nx) * L);

    // Evaluate mode shapes on grid
    const phiGrid = [];
    for (let n = 0; n < Nmodes; n++) {
      const vals = xArr.map(x => modes[n].phi(x));
      const maxAbs = Math.max(...vals.map(Math.abs), 1e-15);
      phiGrid.push(vals.map(v => v / maxAbs));
    }

    // Modal coefficients from the initial condition (shapes have unit peak, Mn = L/2).
    // Free-free bars have no static equilibrium under a point force, so only the
    // impulse makes sense there; the rigid-body drift is left out of the plot.
    if (bcType === 'free-free') ic = 'impulse';
    const ixp = Math.round((xp / L) * Nx);
    const An = [], Bn = [];
    for (let n = 0; n < Nmodes; n++) {
      const w = modes[n].omega;
      const shapeAtXp = phiGrid[n][ixp];
      if (ic === 'impulse') { An.push(0); Bn.push(shapeAtXp / w); }
      else { An.push(shapeAtXp / (w * w)); Bn.push(0); }
    }

    // Time: three periods of mode 1
    const T1 = modes[0].omega > 0 ? (2 * Math.PI) / modes[0].omega : 1;
    const tEnd = 3 * T1;
    const Nt = Math.max(500, Math.min(2000, 25 * 3 * Math.ceil(modes[Nmodes - 1].omega / modes[0].omega)));
    const tArr = Array.from({ length: Nt }, (_, i) => (i / (Nt - 1)) * tEnd);

    // Compute u(x,t), then scale so the largest displacement equals A
    const uMatrix = [];
    let uPeak = 1e-300;
    for (let xi = 0; xi <= Nx; xi++) {
      const row = new Array(Nt);
      for (let ti = 0; ti < Nt; ti++) {
        let u = 0;
        for (let n = 0; n < Nmodes; n++) {
          const wt = modes[n].omega * tArr[ti];
          u += phiGrid[n][xi] * (An[n] * Math.cos(wt) + Bn[n] * Math.sin(wt));
        }
        row[ti] = u;
        if (Math.abs(u) > uPeak) uPeak = Math.abs(u);
      }
      uMatrix.push(row);
    }
    const scaleU = A / uPeak;
    for (const row of uMatrix) for (let ti = 0; ti < Nt; ti++) row[ti] *= scaleU;

    // Info chips
    const slow = T1 / 2; // animation: one period of mode 1 every 2 s
    let info = `<div class="info-chip"><span class="info-chip__label">c = \u221A(E/\u03C1) =</span><span class="info-chip__value">${c.toFixed(0)} m/s</span></div>`;
    for (let n = 0; n < Nmodes; n++) {
      const fn = modes[n].omega / (2 * Math.PI);
      info += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(n+1)} =</span><span class="info-chip__value">${modes[n].omega.toFixed(1)} rad/s</span></div>`;
      info += `<div class="info-chip"><span class="info-chip__label">f${sub(n+1)} =</span><span class="info-chip__value">${fn.toFixed(1)} Hz</span></div>`;
    }
    info += `<p class="sim-note">${ic === 'impulse' ? 'Golpe de martillo: velocidad inicial concentrada en x\u2080, cada modo arranca con B\u2099 \u221D \u03C6\u2099(x\u2080)/\u03c9\u2099.' : 'Fuerza que se suelta: desplazamiento est\u00E1tico inicial, cada modo arranca con A\u2099 \u221D \u03C6\u2099(x\u2080)/\u03c9\u2099\u00B2.'}${bcType === 'free-free' ? ' En la barra libre-libre el golpe tambi\u00E9n desplaza la barra entera; aqu\u00ED solo se muestra la vibraci\u00F3n.' : ''} La animaci\u00F3n va ${(1 / slow).toExponential(1)} veces m\u00E1s lenta que la realidad (un periodo del modo 1 cada 2 s).</p>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Plot mode shapes =====
    const modeTraces = [];
    for (let n = 0; n < Nmodes; n++) {
      modeTraces.push({
        x: xArr, y: phiGrid[n],
        name: `Modo ${n+1} (\u03c9=${modes[n].omega.toFixed(0)})`,
        color: COLORS[n % COLORS.length],
      });
    }
    plotGeneric('plot-modes', modeTraces, {
      title: 'Modos Longitudinales \u03C6\u2099(x)',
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
        name: `t = ${(tArr[ti] * 1000).toFixed(3)} ms`,
        color: COLORS[s % COLORS.length],
      });
    }
    plotGeneric('plot-snapshots', snapTraces, {
      title: 'Desplazamiento Longitudinal u(x,t)',
      xLabel: 'x (m)',
      yLabel: 'u(x,t) (m)',
    });

    // ===== Frequency spectrum =====
    const omegas = modes.map(m => m.omega);
    const specData = [{
      x: omegas.map((_, i) => `\u03c9${sub(i+1)}`),
      y: omegas,
      type: 'bar',
      marker: { color: omegas.map((_, i) => COLORS[i % COLORS.length]) },
      text: omegas.map(w => w.toFixed(0)),
      textposition: 'auto',
      textfont: { color: '#e0e0e0', size: 11 },
    }];
    const specLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Frecuencias Naturales Longitudinales', font: { size: 14 } },
      xaxis: { title: 'Modo' },
      yaxis: { title: '\u03c9 (rad/s)' },
    };
    Plotly.newPlot('plot-spectrum', specData, specLayout, { responsive: true, displayModeBar: false });

    // Animation
    const { bcLeft, bcRight } = getBCConfig(bcType);
    if (animator) animator.destroy();
    animator = createAnimatorContinuous(canvas, { type: 'bar', bcLeft, bcRight, label: 'u(x,t)' });
    document.getElementById('btn-play').onclick = () => animator.play();
    document.getElementById('btn-pause').onclick = () => animator.pause();

    animator.setSolution(xArr, tArr, uMatrix);
    animator.setSpeed(slow);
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
