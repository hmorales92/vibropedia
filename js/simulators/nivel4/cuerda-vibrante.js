// ===== Simulador: Cuerda Vibrante =====
// Ecuacion de onda: d²u/dt² = c² · d²u/dx², c = sqrt(T/rho)
// Solucion por superposicion modal (serie de Fourier)

import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, plotTimeSeries, purge } from '../../ui/plotter.js';
import { createAnimatorContinuous } from '../../ui/animator-continuous.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252',
                '#00bcd4', '#ff9800'];

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Cuerda Vibrante</h1>
        <p class="simulator__subtitle">Ecuacion de onda en una cuerda tensa con extremos fijos</p>
        <div class="simulator__equation">\u2202\u00B2u/\u2202t\u00B2 = c\u00B2 \u00B7 \u2202\u00B2u/\u2202x\u00B2, &nbsp; c = \u221A(T/\u03C1)</div>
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
          <button class="chart-tab active" data-chart="snapshots">Forma de la Cuerda</button>
          <button class="chart-tab" data-chart="modes">Modos</button>
          <button class="chart-tab" data-chart="spectrum">Espectro</button>
        </div>
        <div class="plot-container" id="plot-snapshots"></div>
        <div class="plot-container" id="plot-modes" style="display:none"></div>
        <div class="plot-container" id="plot-spectrum" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-L', label: 'Longitud (L)', min: 0.5, max: 5, value: 1, step: 0.1, unit: 'm', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-T', label: 'Tension (T)', min: 1, max: 500, value: 100, step: 1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rho', label: 'Densidad lineal (\u03C1)', min: 0.01, max: 5, value: 0.5, step: 0.01, unit: 'kg/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-Nmodes', label: 'Modos en la serie (N)', min: 1, max: 20, value: 8, step: 1, unit: '', onChange: liveUpdate }));

  grid.appendChild(createSelect({
    id: 'p-ic', label: 'Condicion inicial',
    options: [
      { value: 'plucked', text: 'Punteada (triangulo)' },
      { value: 'struck', text: 'Golpeada (impulso vel.)' },
      { value: 'sine', text: 'Sinusoidal (modo 1)' },
    ],
    value: 'plucked',
    onChange: liveUpdate,
  }));

  grid.appendChild(createSlider({ id: 'p-xp', label: 'Posicion del pulso (x\u2080/L)', min: 0.1, max: 0.9, value: 0.5, step: 0.05, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-A', label: 'Amplitud inicial (A)', min: 0.01, max: 0.5, value: 0.1, step: 0.01, unit: 'm', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-snapshots').style.display = chart === 'snapshots' ? '' : 'none';
    document.getElementById('plot-modes').style.display = chart === 'modes' ? '' : 'none';
    document.getElementById('plot-spectrum').style.display = chart === 'spectrum' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');
  animator = createAnimatorContinuous(canvas, { type: 'string', bcLeft: 'fixed', bcRight: 'fixed', label: 'u(x,t)' });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const L = getValue('p-L');
    const T = getValue('p-T');
    const rho = getValue('p-rho');
    const Nmodes = Math.round(getValue('p-Nmodes'));
    const icType = document.getElementById('p-ic').value;
    const xp = getValue('p-xp') * L;
    const A = getValue('p-A');

    const c = Math.sqrt(T / rho);

    // Natural frequencies: omega_n = n*pi*c/L
    const omegas = [];
    for (let n = 1; n <= Nmodes; n++) omegas.push(n * Math.PI * c / L);

    const f1 = omegas[0] / (2 * Math.PI);

    // Fourier coefficients for initial conditions
    // u(x,0) = sum An * sin(n*pi*x/L) with velocity = 0 (plucked)
    // or u(x,0) = 0 with du/dt(x,0) = v(x) (struck)
    const An = new Array(Nmodes).fill(0); // displacement coefficients
    const Bn = new Array(Nmodes).fill(0); // velocity coefficients

    if (icType === 'plucked') {
      // Triangular pluck at position xp with amplitude A
      // An = (2*A*L^2) / (n^2 * pi^2 * xp * (L-xp)) * sin(n*pi*xp/L)
      for (let n = 1; n <= Nmodes; n++) {
        An[n - 1] = (2 * A * L * L) / (n * n * Math.PI * Math.PI * xp * (L - xp)) * Math.sin(n * Math.PI * xp / L);
      }
    } else if (icType === 'struck') {
      // Impulse velocity at xp: v(x,0) = V0*delta-like around xp
      // Bn = (2/(n*pi*c/L)) * integral of v(x)*sin(n*pi*x/L)dx
      // Approximate: narrow Gaussian pulse
      const sigma = L * 0.05;
      const V0 = A * omegas[0]; // scale so displacement is comparable to A
      for (let n = 1; n <= Nmodes; n++) {
        // Numerical integration
        const Nx = 200;
        const dx = L / Nx;
        let integral = 0;
        for (let i = 0; i <= Nx; i++) {
          const x = i * dx;
          const v = V0 * Math.exp(-0.5 * ((x - xp) / sigma) ** 2);
          integral += v * Math.sin(n * Math.PI * x / L) * dx;
        }
        Bn[n - 1] = (2 / (L * omegas[n - 1])) * integral;
      }
    } else {
      // Pure mode 1
      An[0] = A;
    }

    // Spatial discretization
    const Nx = 200;
    const xArr = Array.from({ length: Nx + 1 }, (_, i) => (i / Nx) * L);

    // Time discretization
    const T1 = (2 * Math.PI) / omegas[0];
    const tEnd = 3 * T1;
    const Nt = 500;
    const tArr = Array.from({ length: Nt }, (_, i) => (i / (Nt - 1)) * tEnd);

    // Compute u(x,t) = sum [An*cos(wn*t) + Bn*sin(wn*t)] * sin(n*pi*x/L)
    const uMatrix = []; // uMatrix[xi][ti]
    for (let xi = 0; xi <= Nx; xi++) {
      const row = new Array(Nt);
      const x = xArr[xi];
      for (let ti = 0; ti < Nt; ti++) {
        const t = tArr[ti];
        let u = 0;
        for (let n = 1; n <= Nmodes; n++) {
          const phi = Math.sin(n * Math.PI * x / L);
          u += (An[n - 1] * Math.cos(omegas[n - 1] * t) + Bn[n - 1] * Math.sin(omegas[n - 1] * t)) * phi;
        }
        row[ti] = u;
      }
      uMatrix.push(row);
    }

    // Info chips
    let info = '';
    info += `<div class="info-chip"><span class="info-chip__label">c =</span><span class="info-chip__value">${c.toFixed(2)} m/s</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">f\u2081 =</span><span class="info-chip__value">${f1.toFixed(3)} Hz</span></div>`;
    for (let n = 0; n < Math.min(Nmodes, 6); n++) {
      info += `<div class="info-chip"><span class="info-chip__label">\u03c9${sub(n+1)} =</span><span class="info-chip__value">${omegas[n].toFixed(2)} rad/s</span></div>`;
    }
    if (T1 < 2) info += `<p class="sim-note">La animaci\u00F3n va ${(2 / T1).toFixed(1)} veces m\u00E1s lenta que la realidad (un periodo del modo 1 cada 2 s).</p>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Plot snapshots at different times =====
    const nSnaps = 5;
    const snapTraces = [];
    for (let s = 0; s < nSnaps; s++) {
      const ti = Math.round((s / (nSnaps - 1)) * (Nt - 1));
      const t = tArr[ti];
      const uSnap = xArr.map((_, xi) => uMatrix[xi][ti]);
      snapTraces.push({
        x: xArr, y: uSnap,
        name: `t = ${t.toFixed(4)} s`,
        color: COLORS[s % COLORS.length],
      });
    }
    plotGeneric('plot-snapshots', snapTraces, {
      title: 'Forma de la Cuerda en distintos instantes',
      xLabel: 'x (m)',
      yLabel: 'u(x,t) (m)',
    });

    // ===== Plot mode shapes =====
    const modeTraces = [];
    for (let n = 1; n <= Math.min(Nmodes, 6); n++) {
      const modeShape = xArr.map(x => Math.sin(n * Math.PI * x / L));
      modeTraces.push({
        x: xArr, y: modeShape,
        name: `n=${n} (\u03c9=${omegas[n-1].toFixed(1)})`,
        color: COLORS[(n - 1) % COLORS.length],
      });
    }
    plotGeneric('plot-modes', modeTraces, {
      title: 'Modos Normales \u03C6\u2099(x) = sin(n\u03C0x/L)',
      xLabel: 'x (m)',
      yLabel: 'Amplitud',
    });

    // ===== Frequency spectrum (bar chart of coefficients) =====
    const coeffMags = [];
    const labels = [];
    for (let n = 1; n <= Nmodes; n++) {
      coeffMags.push(Math.sqrt(An[n-1]**2 + Bn[n-1]**2));
      labels.push(`n=${n}`);
    }

    const specData = [{
      x: labels, y: coeffMags, type: 'bar',
      marker: { color: coeffMags.map((_, i) => COLORS[i % COLORS.length]) },
      text: coeffMags.map(v => v.toFixed(4)),
      textposition: 'auto',
      textfont: { color: '#e0e0e0', size: 10 },
    }];

    const specLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Espectro de Coeficientes Modales', font: { size: 14 } },
      xaxis: { title: 'Modo' },
      yaxis: { title: 'Amplitud |C\u2099|' },
    };
    Plotly.newPlot('plot-spectrum', specData, specLayout, { responsive: true, displayModeBar: false });

    // Animation
    animator.setSolution(xArr, tArr, uMatrix);
    animator.setSpeed(Math.min(1, T1 / 2));
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-snapshots');
    purge('plot-modes');
    purge('plot-spectrum');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-snapshots');
    purge('plot-modes');
    purge('plot-spectrum');
  };
}

function sub(n) {
  const subs = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  return String(n).split('').map(d => subs[parseInt(d)]).join('');
}
