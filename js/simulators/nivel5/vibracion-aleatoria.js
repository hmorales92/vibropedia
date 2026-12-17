// ===== Simulador: Vibracion Aleatoria =====
// Sxx(ω) = |H(ω)|² · SFF(ω),  H(ω) = 1 / (k - mω² + icω)
// PSD bilateral por rad/s (Rao): σ² = ∫ S dω de -∞ a ∞

import {
  receptance2, sigmaWhiteAnalytic, sigmaNumeric, synthesizeStationary, oneSidedHz,
} from '../../engine/random-vibration.js';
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

  grid.appendChild(createSlider({ id: 'p-S0', label: 'Nivel PSD (S\u2080)', min: 0.001, max: 1, value: 0.1, step: 0.001, unit: 'N\u00B2\u00B7s/rad', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-bw', label: 'Frecuencia de corte (banda limitada)', min: 1, max: 100, value: 50, step: 1, unit: 'rad/s', onChange: liveUpdate }));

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

  let seed = 12345;
  const btnNew = document.createElement('button');
  btnNew.className = 'btn';
  btnNew.id = 'btn-realizacion';
  btnNew.textContent = 'Nueva realizaci\u00F3n';
  btnNew.addEventListener('click', () => { seed = (seed * 1103515245 + 12345) >>> 0; simulate(); });
  document.querySelector('#actions .controls__actions').appendChild(btnNew);

  function simulate() {
    const wn = getValue('p-wn');
    const zeta = getValue('p-zeta');
    const m = getValue('p-m');
    const psdType = document.getElementById('p-psd-type').value;
    const S0 = getValue('p-S0');
    const bw = getValue('p-bw');

    const k = m * wn * wn;
    const c = 2 * m * wn * zeta;

    // Input PSD, two-sided per rad/s (Rao). White noise is synthesised up to 5ωn,
    // well past the resonance; the tail above it adds < 0.1 % to σx².
    const wTop = psdType === 'white' ? 5 * wn : bw;
    const SffFn = w => (w <= wTop ? S0 : 0);

    // ===== PSD curves =====
    const wMaxPlot = Math.max(5 * wn, psdType === 'band' ? 1.2 * bw : 0);
    const Nw = 800;
    const wArr = Array.from({ length: Nw }, (_, i) => ((i + 1) / Nw) * wMaxPlot);
    // add points around the peak so its height is drawn correctly
    for (let i = -20; i <= 20; i++) wArr.push(wn * (1 + i * zeta / 10));
    wArr.sort((a, b) => a - b);
    const Sff = wArr.map(w => (psdType === 'white' || w <= bw ? S0 : 0));
    const Hmag2 = wArr.map(w => receptance2(m, k, c, w));
    const Sxx = wArr.map((_, i) => Hmag2[i] * Sff[i]);

    // ===== RMS =====
    const sigmaX = sigmaNumeric(SffFn, m, k, c, wTop);
    const sigmaWhite = sigmaWhiteAnalytic(S0, m, k, c);
    const sigmaF = Math.sqrt(2 * S0 * wTop);

    // ===== Stationary realisation (spectral representation, no transient) =====
    const dt = Math.min(0.01, (2 * Math.PI) / (wTop * 12));
    const tauCorr = 1 / (zeta * wn); // correlation time of the response
    let tEnd = Math.min(300, Math.max(20, 40 * (2 * Math.PI / wn), 20 * tauCorr));
    const real = synthesizeStationary({ m, k, c, Sff: SffFn, wMax: wTop, tEnd: 1, dt, seed });
    // keep the work bounded (cosines × samples)
    tEnd = Math.min(tEnd, Math.max(10, (2.5e7 / real.nFreqs) * dt));
    const { t: tArr, F: fArr, x: xArr, nFreqs } = synthesizeStationary({ m, k, c, Sff: SffFn, wMax: wTop, tEnd, dt, seed });

    let sumX2 = 0;
    for (const v of xArr) sumX2 += v * v;
    const sampleRMS = Math.sqrt(sumX2 / xArr.length);

    // Info chips
    const chip = (label, value) => `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;
    let info = '';
    info += chip('\u03c3\u2093 te\u00F3rico =', `${sigmaX.toExponential(3)} m`);
    if (psdType === 'white') info += chip('\u03c3\u2093 = \u221A(\u03c0S\u2080/kc) =', `${sigmaWhite.toExponential(3)} m`);
    info += chip('\u03c3\u2093 de la muestra =', `${sampleRMS.toExponential(3)} m`);
    info += chip('3\u03c3\u2093 =', `${(3 * sigmaX).toExponential(3)} m`);
    info += chip('\u03c3_F =', `${sigmaF.toFixed(3)} N`);
    info += chip('G(f) unilateral =', `${oneSidedHz(S0).toFixed(3)} N\u00B2/Hz`);
    info += chip('k =', `${k.toFixed(1)} N/m`);
    info += chip('c =', `${c.toFixed(3)} N\u00B7s/m`);
    document.getElementById('sim-info').innerHTML = info +
      `<p class="sim-note">S\u2080 es una PSD bilateral por rad/s (convenci\u00F3n de Rao): \u03c3\u00B2 = \u222B S d\u03c9 de \u2212\u221E a \u221E. ` +
      `Un analizador muestra la PSD unilateral en Hz, G(f) = 4\u03c0S\u2080. La muestra dura ${tEnd.toFixed(0)} s (${nFreqs} componentes); ` +
      `su \u03c3 se acerca al te\u00F3rico cuanto m\u00E1s larga es frente a 1/(\u03b6\u03c9\u2099) = ${tauCorr.toFixed(1)} s.</p>`;

    // ===== Plot PSD =====
    plotGeneric('plot-psd', [
      { x: wArr, y: Sff.map(v => Math.max(v, 1e-20)), name: 'S_FF entrada (N\u00B2\u00B7s/rad)', color: '#ff6b35', dash: 'dash' },
      { x: wArr, y: Sxx.map(v => Math.max(v, 1e-30)), name: 'S_xx salida (m\u00B2\u00B7s/rad)', color: '#00d4ff' },
    ], {
      title: 'Densidad espectral de potencia (bilateral, por rad/s)',
      xLabel: '\u03c9 (rad/s)',
      yLabel: 'PSD',
      yType: 'log',
    });

    // ===== Time realization =====
    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'x(t) respuesta', color: '#00d4ff' },
      { x: tArr, y: fArr.map(f => f / k), name: 'F(t)/k (desplazamiento est\u00E1tico)', color: '#ff6b35', dash: 'dot' },
      { x: [0, tEnd], y: [3 * sigmaX, 3 * sigmaX], name: '\u00B13\u03c3\u2093', color: '#ff5252', dash: 'dash', width: 1 },
      { x: [0, tEnd], y: [-3 * sigmaX, -3 * sigmaX], name: '', color: '#ff5252', dash: 'dash', width: 1, showlegend: false },
    ], 'Realizaci\u00F3n estacionaria de la respuesta', 'Tiempo (s)', 'x (m)');

    // ===== Histogram of response =====
    const nBins = 40;
    let xMin = Infinity, xMax2 = -Infinity;
    for (const v of xArr) { if (v < xMin) xMin = v; if (v > xMax2) xMax2 = v; }
    const binW = (xMax2 - xMin) / nBins || 1;
    const bins = new Array(nBins).fill(0);
    const binCenters = Array.from({ length: nBins }, (_, i) => xMin + (i + 0.5) * binW);
    for (const val of xArr) bins[Math.min(Math.floor((val - xMin) / binW), nBins - 1)]++;
    const density = bins.map(b => b / (xArr.length * binW));

    // Gaussian with the theoretical σ (what the histogram should approach)
    const gaussX = Array.from({ length: 100 }, (_, i) => -4 * sigmaX + (i / 99) * 8 * sigmaX);
    const gaussY = gaussX.map(x => (1 / (sigmaX * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * (x / sigmaX) ** 2));

    const histData = [
      { x: binCenters, y: density, type: 'bar', marker: { color: 'rgba(0,212,255,0.5)' }, name: 'Histograma' },
      { x: gaussX, y: gaussY, type: 'scatter', mode: 'lines', line: { color: '#ff6b35', width: 2 }, name: 'Gaussiana con \u03c3 te\u00F3rico' },
    ];

    const histLayout = {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Distribuci\u00F3n de x(t) frente a la gaussiana', font: { size: 14 } },
      xaxis: { title: 'x (m)', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      yaxis: { title: 'Densidad', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      bargap: 0.05,
      legend: { bgcolor: 'rgba(18,18,42,0.8)', bordercolor: '#1e1e3a', font: { size: 11 } },
    };

    Plotly.newPlot('plot-hist', histData, histLayout, { responsive: true, displayModeBar: false });

    // Animation
    animator.setSolution(tArr, xArr);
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
