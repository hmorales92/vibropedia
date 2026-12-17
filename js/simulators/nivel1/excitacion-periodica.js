// ===== Simulador: Excitacion Periodica General (Series de Fourier) =====
// Descomposicion de ondas periodicas y respuesta del sistema

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { fourierCoefficients, reconstructSignal, exactWaveform } from '../../engine/fourier.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, purge } from '../../ui/plotter.js';

export default function mount(container) {
  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Excitacion Periodica General</h1>
        <p class="simulator__subtitle">Series de Fourier aplicadas a vibraciones — 1 GDL</p>
        <div class="simulator__equation">m &middot; x'' + c &middot; x' + k &middot; x = F(t)  [periodica]</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Parametros del Sistema</div>
        <div class="controls-grid" id="controls-sys"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Parametros de la Excitacion</div>
        <div class="controls-grid" id="controls-exc"></div>
        <div id="actions" style="margin-top:16px"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Graficas</div>
        <div class="chart-tabs" id="chart-tabs">
          <button class="chart-tab active" data-chart="signal">Senal</button>
          <button class="chart-tab" data-chart="response">Respuesta</button>
          <button class="chart-tab" data-chart="spectrum">Espectro</button>
        </div>
        <div class="plot-container" id="plot-signal"></div>
        <div class="plot-container" id="plot-response" style="display:none"></div>
        <div class="plot-container" id="plot-spectrum" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update with debounce
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  const gridSys = document.getElementById('controls-sys');
  gridSys.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 20, value: 2, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  gridSys.appendChild(createSlider({ id: 'p-k', label: 'Rigidez (k)', min: 1, max: 500, value: 50, step: 1, unit: 'N/m', onChange: liveUpdate }));
  gridSys.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 50, value: 2, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));

  const gridExc = document.getElementById('controls-exc');
  gridExc.appendChild(createSelect({
    id: 'p-type', label: 'Tipo de onda',
    options: [
      { value: 'square', text: 'Cuadrada' },
      { value: 'triangle', text: 'Triangular' },
      { value: 'sawtooth', text: 'Diente de sierra' },
    ],
    value: 'square',
    onChange: liveUpdate
  }));
  gridExc.appendChild(createSlider({ id: 'p-amp', label: 'Amplitud (F\u2080)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));
  gridExc.appendChild(createSlider({ id: 'p-freq', label: 'Frec. fundamental', min: 0.1, max: 10, value: 1, step: 0.1, unit: 'Hz', onChange: liveUpdate }));
  gridExc.appendChild(createSlider({ id: 'p-N', label: 'N armonicos', min: 1, max: 50, value: 5, step: 1, unit: '', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-signal').style.display = chart === 'signal' ? '' : 'none';
    document.getElementById('plot-response').style.display = chart === 'response' ? '' : 'none';
    document.getElementById('plot-spectrum').style.display = chart === 'spectrum' ? '' : 'none';
  });

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const c = getValue('p-c');
    const amp = getValue('p-amp');
    const freq = getValue('p-freq');
    const N = getValue('p-N');
    const type = document.getElementById('p-type').value;

    const wn = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));

    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03b6 =</span><span class="info-chip__value">${zeta.toFixed(4)}</span></div>
      <div class="info-chip"><span class="info-chip__label">N =</span><span class="info-chip__value">${N} armonicos</span></div>
    `;

    const T = 1 / freq;
    const omega = 2 * Math.PI * freq;
    const coeffs = fourierCoefficients(type, amp);

    // Harmonic content and steady-state response of each harmonic:
    // F_n(t) = an cos(nωt) + bn sin(nωt)  →  x_n(t) = |H(nω)|·[an cos(nωt − θn) + bn sin(nωt − θn)]
    const harm = [];
    for (let n = 1; n <= N; n++) {
      const wnN = n * omega;
      const re = k - m * wnN * wnN, im = c * wnN;
      const Hn = 1 / Math.hypot(re, im);
      const theta = Math.atan2(im, re);
      const Fn = Math.hypot(coeffs.an(n), coeffs.bn(n));
      harm.push({ n, w: wnN, an: coeffs.an(n), bn: coeffs.bn(n), Fn, Hn, theta, Xn: Fn * Hn });
    }
    const steady = t => {
      let x = coeffs.a0 / (2 * k);
      for (const h of harm) {
        if (h.Fn === 0) continue;
        const ph = h.w * t - h.theta;
        x += h.Hn * (h.an * Math.cos(ph) + h.bn * Math.sin(ph));
      }
      return x;
    };

    // Simulation from rest: long enough to see the transient die out (τ = 2m/c)
    const tau = c > 0 ? (2 * m) / c : Infinity;
    const nPer = Math.min(50, Math.max(5, Math.ceil((3 * tau) / T)));
    const step = chooseTimeStep({ omegaMax: Math.max(wn, N * omega), Texc: T, tEnd: nPer * T, maxSteps: 60000, pointsPerPeriod: Math.max(40, 20 * N) });
    const tEnd = step.tEnd;
    const dt = step.dt;
    const tArr = Array.from({ length: step.nSteps + 1 }, (_, i) => i * dt);

    // Fourier reconstruction (first 5 periods are enough to see it)
    const tSig = tArr.filter(t => t <= 5 * T + 1e-12);
    const reconstructed = reconstructSignal(coeffs, freq, N, tSig);
    const exact = exactWaveform(type, amp, freq, tSig);

    // Dominant harmonic in the response
    const dom = harm.reduce((a, b) => (b.Xn > a.Xn ? b : a), harm[0]);
    const chip = (label, value) => `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;
    document.getElementById('sim-info').innerHTML =
      chip('\u03c9\u2099 =', `${wn.toFixed(3)} rad/s (${(wn / (2 * Math.PI)).toFixed(3)} Hz)`) +
      chip('\u03b6 =', zeta.toFixed(4)) +
      chip('N =', `${N} arm\u00F3nicos`) +
      chip('Arm\u00F3nico dominante en x =', `${dom.n}\u00B7f = ${(dom.n * freq).toFixed(2)} Hz`) +
      chip('|x| estacionario m\u00E1x =', `${Math.max(...tArr.slice(0, Math.round(T / dt) + 1).map(t => Math.abs(steady(t)))).toExponential(3)} m`);

    plotTimeSeries('plot-signal', [
      { x: tSig, y: exact, name: 'Se\u00F1al exacta', color: '#888' },
      { x: tSig, y: reconstructed, name: `Fourier (N=${N})`, color: '#00d4ff' },
    ], 'Se\u00F1al de excitaci\u00F3n F(t)', 'Tiempo (s)', 'F(t) (N)');

    // System response with the Fourier-reconstructed forcing
    const forceFunc = t => {
      let val = coeffs.a0 / 2;
      for (const h of harm) val += h.an * Math.cos(h.w * t) + h.bn * Math.sin(h.w * t);
      return val;
    };
    const f = (t, y) => [y[1], (forceFunc(t) - c * y[1] - k * y[0]) / m];
    const sol = solve(f, [0, 0], [0, tEnd], dt);
    const xArr = extractComponent(sol.y, 0);

    plotTimeSeries('plot-response', [
      { x: sol.t, y: xArr, name: 'x(t) desde el reposo', color: '#00d4ff' },
      { x: tArr, y: tArr.map(steady), name: 'Estado estacionario (suma de arm\u00F3nicos)', color: '#ff6b35', dash: 'dash' },
    ], 'Respuesta del sistema x(t)', 'Tiempo (s)', 'x (m)');

    // Harmonic spectrum of force and response (normalised to their largest line)
    const fMax = Math.max(...harm.map(h => h.Fn)) || 1;
    const xMaxH = Math.max(...harm.map(h => h.Xn)) || 1;
    const fr = harm.map(h => h.n * freq);
    Plotly.newPlot('plot-spectrum', [
      { x: fr, y: harm.map(h => h.Fn / fMax), type: 'bar', name: '|F\u2099| (relativa)', marker: { color: '#ff6b35' } },
      { x: fr, y: harm.map(h => h.Xn / xMaxH), type: 'bar', name: '|X\u2099| (relativa)', marker: { color: '#00d4ff' } },
    ], {
      paper_bgcolor: '#12122a', plot_bgcolor: '#0a0a1a',
      font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
      margin: { t: 40, r: 20, b: 50, l: 60 },
      title: { text: 'Espectro de arm\u00F3nicos: fuerza y respuesta', font: { size: 14 } },
      barmode: 'group',
      xaxis: { title: 'Frecuencia (Hz)', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      yaxis: { title: 'Amplitud relativa', gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      shapes: [{ type: 'line', x0: wn / (2 * Math.PI), x1: wn / (2 * Math.PI), yref: 'paper', y0: 0, y1: 1, line: { color: '#ff5252', dash: 'dash', width: 1.5 } }],
      legend: { bgcolor: 'rgba(18,18,42,0.8)', bordercolor: '#1e1e3a', font: { size: 11 } },
    }, { responsive: true, displayModeBar: false });
  }

  function reset() {
    purge('plot-signal');
    purge('plot-response');
    purge('plot-spectrum');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    purge('plot-signal');
    purge('plot-response');
    purge('plot-spectrum');
  };
}
