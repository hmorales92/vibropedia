// ===== Simulador: Vibracion Aleatoria =====
// Sxx(ω) = |H(ω)|² · SFF(ω)
// H(ω) = 1 / (k - mω² + icω)

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { sigmaWhiteAnalytic, sigmaNumeric, synthesisAmplitude } from '../../engine/random-vibration.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, plotTimeSeries, purge } from '../../ui/plotter.js';
import { createAnimator } from '../../ui/animator.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Vibracion Aleatoria</h1>
        <p class="simulator__subtitle">Respuesta de sistemas SDOF a excitaciones aleatorias</p>
        <div class="simulator__equation">S\u2093\u2093(\u03c9) = |H(\u03c9)|\u00B2 \u00B7 S\u1D07\u1D07(\u03c9)</div>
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
          <button class="chart-tab active" data-chart="psd">PSD</button>
          <button class="chart-tab" data-chart="time">Realizacion Temporal</button>
          <button class="chart-tab" data-chart="hist">Distribucion</button>
        </div>
        <div class="plot-container" id="plot-psd"></div>
        <div class="plot-container" id="plot-time" style="display:none"></div>
        <div class="plot-container" id="plot-hist" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 150); };

  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSlider({ id: 'p-wn', label: 'Frec. natural (\u03c9\u2099)', min: 1, max: 50, value: 10, step: 0.5, unit: 'rad/s', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-zeta', label: 'Amortiguamiento (\u03B6)', min: 0.01, max: 1, value: 0.05, step: 0.01, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 20, value: 1, step: 0.1, unit: 'kg', onChange: liveUpdate }));

  grid.appendChild(createSelect({
    id: 'p-psd-type', label: 'PSD de entrada',
    options: [
      { value: 'white', text: 'Ruido blanco' },
      { value: 'band', text: 'Banda limitada' },
    ],
    value: 'white',
    onChange: liveUpdate,
  }));

  grid.appendChild(createSlider({ id: 'p-S0', label: 'Nivel PSD (S\u2080)', min: 0.001, max: 1, value: 0.1, step: 0.001, unit: 'N\u00B2/Hz', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-bw', label: 'Ancho de banda', min: 1, max: 100, value: 50, step: 1, unit: 'rad/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-psd').style.display = chart === 'psd' ? '' : 'none';
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-hist').style.display = chart === 'hist' ? '' : 'none';
  });

  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator(canvas, { showDamper: true });
  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const wn = getValue('p-wn');
    const zeta = getValue('p-zeta');
    const m = getValue('p-m');
    const psdType = document.getElementById('p-psd-type').value;
    const S0 = getValue('p-S0');
    const bw = getValue('p-bw');

    const k = m * wn * wn;
    const c = 2 * m * wn * zeta;

    // ===== Compute PSD analytically =====
    const wMax = wn * 5;
    const Nw = 500;
    const wArr = Array.from({ length: Nw }, (_, i) => ((i + 1) / Nw) * wMax);

    // Input PSD
    const Sff = wArr.map(w => {
      if (psdType === 'white') return S0;
      // Band-limited: S0 for |ω| < bw, else 0
      return w <= bw ? S0 : 0;
    });

    // Transfer function: H(ω) = 1 / (k - mω² + icω)
    // |H(ω)|² = 1 / ((k - mω²)² + (cω)²)
    const Hmag2 = wArr.map(w => {
      const re = k - m * w * w;
      const im = c * w;
      return 1 / (re * re + im * im);
    });

    // Output PSD: Sxx(ω) = |H(ω)|² · Sff(ω)
    const Sxx = wArr.map((_, i) => Hmag2[i] * Sff[i]);

    // RMS via numerical integration: σx² = (1/π) ∫₀^∞ Sxx(ω) dω
    const SffFn = w => (psdType === 'white' || w <= bw) ? S0 : 0;
    const sigmaX = sigmaNumeric(SffFn, m, k, c, wMax, Nw);

    // Analytical RMS for white noise: σx² = πS₀/(2ζωn³m²) (well-known result)
    const sigmaXanalytic = psdType === 'white'
      ? sigmaWhiteAnalytic(S0, m, k, c)
      : sigmaX;

    // ===== Generate random time realization =====
    const tEnd = 20;
    const dt = 0.002;
    const nSteps = Math.ceil(tEnd / dt);

    // Generate band-limited random force via sum of sinusoids
    const nFreqs = 200;
    const freqMax = psdType === 'white' ? wMax : bw;
    const dwRand = freqMax / nFreqs;

    // Random phases and amplitudes
    const phases = Array.from({ length: nFreqs }, () => Math.random() * 2 * Math.PI);
    const amplitudes = Array.from({ length: nFreqs }, (_, i) => {
      const wi = (i + 1) * dwRand;
      const sf = psdType === 'white' ? S0 : (wi <= bw ? S0 : 0);
      return synthesisAmplitude(sf, dwRand); // amplitude from PSD
    });

    // Force function
    const forceFunc = t => {
      let F = 0;
      for (let i = 0; i < nFreqs; i++) {
        F += amplitudes[i] * Math.cos((i + 1) * dwRand * t + phases[i]);
      }
      return F;
    };

    // ODE integration
    const f_ode = (t, y) => [
      y[1],
      (forceFunc(t) - c * y[1] - k * y[0]) / m,
    ];

    const sol = solve(f_ode, [0, 0], [0, tEnd], dt);
    const tArr2 = sol.t;
    const xArr = extractComponent(sol.y, 0);

    // Compute force time history for plot
    const fArr = tArr2.map(t => forceFunc(t));

    // Compute sample RMS (skip first 2 seconds transient)
    const skipIdx = Math.round(2 / dt);
    let sumX2 = 0;
    let countX = 0;
    for (let i = skipIdx; i < xArr.length; i++) {
      sumX2 += xArr[i] * xArr[i];
      countX++;
    }
    const sampleRMS = Math.sqrt(sumX2 / countX);

    // Info chips
    let info = '';
    info += `<div class="info-chip"><span class="info-chip__label">\u03c3\u2093 analitico =</span><span class="info-chip__value">${sigmaXanalytic.toFixed(5)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03c3\u2093 numerico =</span><span class="info-chip__value">${sigmaX.toFixed(5)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03c3\u2093 muestra =</span><span class="info-chip__value">${sampleRMS.toFixed(5)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">k =</span><span class="info-chip__value">${k.toFixed(1)} N/m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">c =</span><span class="info-chip__value">${c.toFixed(3)} N\u00B7s/m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">3\u03c3 =</span><span class="info-chip__value">${(3*sigmaXanalytic).toFixed(5)} m</span></div>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Plot PSD =====
    plotGeneric('plot-psd', [
      { x: wArr, y: Sff.map(v => Math.max(v, 1e-20)), name: 'S_FF (entrada)', color: '#ff6b35', dash: 'dash' },
      { x: wArr, y: Sxx.map(v => Math.max(v, 1e-20)), name: 'S_xx (salida)', color: '#00d4ff' },
      { x: wArr, y: Hmag2.map(v => v * S0 * 0.1), name: '|H(\u03c9)|\u00B2 (escala)', color: '#00e676', dash: 'dot' },
    ], {
      title: 'Densidad Espectral de Potencia',
      xLabel: '\u03c9 (rad/s)',
      yLabel: 'PSD',
      yType: 'log',
    });

    // ===== Time realization =====
    plotTimeSeries('plot-time', [
      { x: tArr2, y: xArr, name: 'x(t) respuesta', color: '#00d4ff' },
      { x: tArr2, y: fArr.map(f => f / k), name: 'F(t)/k (entrada escal.)', color: '#ff6b35', dash: 'dot' },
    ], 'Realizacion Temporal de la Respuesta');

    // ===== Histogram of response =====
    const xSteady = xArr.slice(skipIdx);
    const nBins = 40;
    const xMin = Math.min(...xSteady);
    const xMax2 = Math.max(...xSteady);
    const binW = (xMax2 - xMin) / nBins;
    const bins = new Array(nBins).fill(0);
    const binCenters = Array.from({ length: nBins }, (_, i) => xMin + (i + 0.5) * binW);

    for (const val of xSteady) {
      const idx = Math.min(Math.floor((val - xMin) / binW), nBins - 1);
      bins[idx]++;
    }
    // Normalize to density
    const total = xSteady.length * binW;
    const density = bins.map(b => b / total);

    // Gaussian overlay
    const gaussX = Array.from({ length: 100 }, (_, i) => xMin + (i / 99) * (xMax2 - xMin));
    const gaussY = gaussX.map(x => (1 / (sampleRMS * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * (x / sampleRMS) ** 2));

    const histData = [
      {
        x: binCenters, y: density, type: 'bar',
        marker: { color: 'rgba(0,212,255,0.5)' },
        name: 'Histograma',
      },
      {
        x: gaussX, y: gaussY, type: 'scatter', mode: 'lines',
        line: { color: '#ff6b35', width: 2 },
        name: 'Gaussiana',
      },
    ];

    const histLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Distribucion de x(t) vs Gaussiana', font: { size: 14 } },
      xaxis: { title: 'x (m)', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      yaxis: { title: 'Densidad', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      bargap: 0.05,
      legend: { bgcolor: 'rgba(18,18,42,0.8)', bordercolor: '#1e1e3a', font: { size: 11 } },
    };

    Plotly.newPlot('plot-hist', histData, histLayout, { responsive: true, displayModeBar: false });

    // Animation
    animator.setSolution(tArr2, xArr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-psd');
    purge('plot-time');
    purge('plot-hist');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-psd');
    purge('plot-time');
    purge('plot-hist');
  };
}
