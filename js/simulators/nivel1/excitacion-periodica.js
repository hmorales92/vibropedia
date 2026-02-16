// ===== Simulador: Excitacion Periodica General (Series de Fourier) =====
// Descomposicion de ondas periodicas y respuesta del sistema

import { solve, extractComponent } from '../../engine/ode-solver.js';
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
        </div>
        <div class="plot-container" id="plot-signal"></div>
        <div class="plot-container" id="plot-response" style="display:none"></div>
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

    // Time array (5 periods)
    const T = 1 / freq;
    const tEnd = 5 * T;
    const dt = 0.001;
    const steps = Math.ceil(tEnd / dt);
    const tArr = Array.from({ length: steps + 1 }, (_, i) => i * dt);

    // Fourier reconstruction
    const coeffs = fourierCoefficients(type, amp);
    const reconstructed = reconstructSignal(coeffs, freq, N, tArr);
    const exact = exactWaveform(type, amp, freq, tArr);

    // Plot signal
    plotTimeSeries('plot-signal', [
      { x: tArr, y: exact, name: 'Senal exacta', color: '#888' },
      { x: tArr, y: reconstructed, name: `Fourier (N=${N})`, color: '#00d4ff' },
    ], 'Senal de Excitacion F(t)', 'Tiempo (s)', 'F(t) (N)');

    // System response with Fourier-reconstructed forcing
    const omega = 2 * Math.PI * freq;
    const forceFunc = (t) => {
      let val = coeffs.a0 / 2;
      for (let n = 1; n <= N; n++) {
        val += coeffs.an(n) * Math.cos(n * omega * t);
        val += coeffs.bn(n) * Math.sin(n * omega * t);
      }
      return val;
    };

    const f = (t, y) => [y[1], (forceFunc(t) - c * y[1] - k * y[0]) / m];
    const sol = solve(f, [0, 0], [0, tEnd], dt);
    const xArr = extractComponent(sol.y, 0);

    plotTimeSeries('plot-response', [
      { x: sol.t, y: xArr, name: 'Respuesta x(t)' },
    ], 'Respuesta del Sistema x(t)');
  }

  function reset() {
    purge('plot-signal');
    purge('plot-response');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    purge('plot-signal');
    purge('plot-response');
  };
}
