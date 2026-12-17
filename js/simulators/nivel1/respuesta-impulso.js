// ===== Simulador: Respuesta a Impulso (Duhamel) =====
// Funcion de respuesta a impulso h(t) e integral de convolucion

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { impulseResponse, duhamel } from '../../engine/sdof.js';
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
      { value: 'impulse', text: 'Impulso (golpe)' },
      { value: 'step', text: 'Escal\u00F3n' },
      { value: 'ramp', text: 'Rampa' },
    ],
    value: 'impulse',
    onChange: liveUpdate
  }));
  gridInput.appendChild(createSlider({ id: 'p-F0', label: 'Magnitud del impulso (\u00CE)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'N\u00B7s', onChange: liveUpdate }));

  // Label and unit of the magnitude slider depend on the input type
  const INPUT_LABELS = {
    impulse: ['Magnitud del impulso (\u00CE)', 'N\u00B7s'],
    step: ['Magnitud del escal\u00F3n (F\u2080)', 'N'],
    ramp: ['Pendiente de la rampa (F\u2080)', 'N/s'],
  };
  const f0Input = document.getElementById('p-F0');
  function updateInputLabel(type) {
    const [label, unit] = INPUT_LABELS[type];
    f0Input.closest('.control').querySelector('.control__label').textContent = label;
    f0Input.dataset.unit = unit;
    const val = document.getElementById('p-F0-val');
    val.textContent = `${val.textContent.split(' ')[0]} ${unit}`;
  }
  f0Input.addEventListener('input', () => {
    const val = document.getElementById('p-F0-val');
    val.textContent = `${val.textContent.split(' ')[0]} ${f0Input.dataset.unit}`;
  });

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

    updateInputLabel(type);
    const wn = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    const wd = wn * Math.sqrt(Math.abs(1 - zeta * zeta));
    const Tn = (2 * Math.PI) / wn;

    // Long enough to see several oscillations and most of the decay
    const tWanted = zeta > 0 ? Math.max(8 * Tn, Math.min(6 / (zeta * wn), 40 * Tn)) : 40 * Tn;
    const step = chooseTimeStep({ omegaMax: wn, tEnd: tWanted, maxSteps: 3000 });
    const dt = Math.min(step.dt, tWanted / 600);
    const tEnd = Math.round(tWanted / dt) * dt;
    const tArr = Array.from({ length: Math.round(tEnd / dt) + 1 }, (_, i) => i * dt);

    const chip = (label, value) => `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;
    document.getElementById('sim-info').innerHTML =
      chip('\u03c9\u2099 =', `${wn.toFixed(3)} rad/s`) +
      chip('\u03b6 =', `${zeta.toFixed(4)} ${zeta < 1 ? '(subamortiguado)' : zeta === 1 ? '(cr\u00EDtico)' : '(sobreamortiguado)'}`) +
      (zeta < 1 ? chip('\u03c9_d =', `${wd.toFixed(3)} rad/s`) : '');

    // Input. The impulse is drawn as a short rectangular pulse of area Î,
    // much shorter than the natural period, so it acts as a true impulse.
    const impWidth = Math.min(0.05, Tn / 50);
    let forceFunc;
    switch (type) {
      case 'impulse': forceFunc = t => (t < impWidth ? F0 / impWidth : 0); break;
      case 'step': forceFunc = () => F0; break;
      case 'ramp': forceFunc = t => F0 * t; break;
    }
    const inputY = tArr.map(forceFunc);

    plotTimeSeries('plot-input', [
      { x: tArr, y: inputY, name: 'F(t)' },
    ], 'Entrada F(t)', 'Tiempo (s)', 'F (N)');

    // Impulse response function h(t), exact for any damping
    const hArr = tArr.map(t => impulseResponse(m, c, k, t));
    plotTimeSeries('plot-impulse', [
      { x: tArr, y: hArr, name: 'h(t)' },
    ], 'Respuesta impulsiva h(t)', 'Tiempo (s)', 'h(t) (m/(N\u00B7s))');

    // Response: Duhamel's integral and, for comparison, direct integration
    const xDuhamel = type === 'impulse' ? hArr.map(h => F0 * h) : duhamel(inputY, hArr, dt);
    // An ideal impulse Î gives the mass an initial velocity Î/m from rest
    const isImpulse = type === 'impulse';
    const f = (t, y) => [y[1], ((isImpulse ? 0 : forceFunc(t)) - c * y[1] - k * y[0]) / m];
    const rate = zeta <= 1 ? wn : wn * (zeta + Math.sqrt(zeta * zeta - 1));
    const sub = Math.max(1, Math.ceil(dt / (0.1 / rate)));
    const sol = solve(f, [0, isImpulse ? F0 / m : 0], [0, tEnd], dt / sub);
    const xOde = extractComponent(sol.y, 0).filter((_, i) => i % sub === 0);

    plotTimeSeries('plot-response', [
      { x: tArr, y: xDuhamel, name: type === 'impulse' ? 'x(t) = \u00CE\u00B7h(t)' : 'x(t) por la integral de Duhamel', color: '#00d4ff' },
      { x: tArr, y: xOde, name: 'x(t) por integraci\u00F3n num\u00E9rica (RK4)', color: '#ff6b35', dash: 'dash' },
    ], 'Respuesta del sistema x(t)', 'Tiempo (s)', 'x (m)');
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
