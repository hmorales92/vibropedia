// ===== Simulador: Respuesta a Impulso (Duhamel) =====
// Funcion de respuesta a impulso h(t) e integral de convolucion

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { createSlider, createSelect, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, purge } from '../../ui/plotter.js';

export default function mount(container) {
  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Respuesta a Impulso</h1>
        <p class="simulator__subtitle">Funcion de respuesta impulsiva y integral de Duhamel — 1 GDL</p>
        <div class="simulator__equation">x(t) = \u222B h(t-\u03C4) &middot; F(\u03C4) d\u03C4</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Parametros del Sistema</div>
        <div class="controls-grid" id="controls-sys"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Entrada</div>
        <div class="controls-grid" id="controls-input"></div>
        <div id="actions" style="margin-top:16px"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Graficas</div>
        <div class="chart-tabs" id="chart-tabs">
          <button class="chart-tab active" data-chart="input">Entrada F(t)</button>
          <button class="chart-tab" data-chart="impulse">h(t) Impulso</button>
          <button class="chart-tab" data-chart="response">Respuesta x(t)</button>
        </div>
        <div class="plot-container" id="plot-input"></div>
        <div class="plot-container" id="plot-impulse" style="display:none"></div>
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
  gridSys.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 50, value: 4, step: 0.5, unit: 'Ns/m', onChange: liveUpdate }));

  const gridInput = document.getElementById('controls-input');
  gridInput.appendChild(createSelect({
    id: 'p-type', label: 'Tipo de entrada',
    options: [
      { value: 'impulse', text: 'Impulso unitario' },
      { value: 'step', text: 'Escalon unitario' },
      { value: 'ramp', text: 'Rampa' },
    ],
    value: 'impulse',
    onChange: liveUpdate
  }));
  gridInput.appendChild(createSlider({ id: 'p-F0', label: 'Magnitud (F\u2080)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-input').style.display = chart === 'input' ? '' : 'none';
    document.getElementById('plot-impulse').style.display = chart === 'impulse' ? '' : 'none';
    document.getElementById('plot-response').style.display = chart === 'response' ? '' : 'none';
  });

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const c = getValue('p-c');
    const F0 = getValue('p-F0');
    const type = document.getElementById('p-type').value;

    const wn = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    const wd = wn * Math.sqrt(Math.abs(1 - zeta * zeta));

    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03b6 =</span><span class="info-chip__value">${zeta.toFixed(4)}</span></div>
      <div class="info-chip"><span class="info-chip__label">\u03c9_d =</span><span class="info-chip__value">${wd.toFixed(3)} rad/s</span></div>
    `;

    const tEnd = 10;
    const dt = 0.005;
    const steps = Math.ceil(tEnd / dt);
    const tArr = Array.from({ length: steps + 1 }, (_, i) => i * dt);

    // Input function
    let forceFunc;
    let inputY;
    const impWidth = 0.05; // approximate impulse width
    switch (type) {
      case 'impulse':
        forceFunc = (t) => t < impWidth ? F0 / impWidth : 0;
        inputY = tArr.map(t => t < impWidth ? F0 / impWidth : 0);
        break;
      case 'step':
        forceFunc = (t) => t >= 0 ? F0 : 0;
        inputY = tArr.map(() => F0);
        break;
      case 'ramp':
        forceFunc = (t) => F0 * t;
        inputY = tArr.map(t => F0 * t);
        break;
    }

    // Plot input
    plotTimeSeries('plot-input', [
      { x: tArr, y: inputY, name: 'F(t)' },
    ], 'Entrada F(t)', 'Tiempo (s)', 'F (N)');

    // Impulse response function h(t)
    let hArr;
    if (zeta < 1) {
      hArr = tArr.map(t => t >= 0
        ? (1 / (m * wd)) * Math.exp(-zeta * wn * t) * Math.sin(wd * t)
        : 0);
    } else {
      // Overdamped or critically damped: use numerical
      const fImpulse = (t, y) => [y[1], -(c / m) * y[1] - (k / m) * y[0] + (t < impWidth ? 1 / (m * impWidth) : 0)];
      const solH = solve(fImpulse, [0, 0], [0, tEnd], dt);
      hArr = extractComponent(solH.y, 0);
    }

    plotTimeSeries('plot-impulse', [
      { x: tArr, y: hArr, name: 'h(t)' },
    ], 'Respuesta Impulsiva h(t)', 'Tiempo (s)', 'h(t)');

    // System response via ODE solver
    const f = (t, y) => [y[1], (forceFunc(t) - c * y[1] - k * y[0]) / m];
    const sol = solve(f, [0, 0], [0, tEnd], dt);
    const xArr = extractComponent(sol.y, 0);

    plotTimeSeries('plot-response', [
      { x: sol.t, y: xArr, name: 'x(t) (Numerica)' },
    ], 'Respuesta del Sistema x(t)');
  }

  function reset() {
    purge('plot-input');
    purge('plot-impulse');
    purge('plot-response');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    purge('plot-input');
    purge('plot-impulse');
    purge('plot-response');
  };
}
