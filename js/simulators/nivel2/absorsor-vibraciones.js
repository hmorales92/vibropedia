// ===== Simulador: Absorsor Dinamico de Vibraciones =====
// Sistema principal m1-k1 + absorsor m2-k2-c2

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { denHartogOptimum, absorberAmplitudes } from '../../engine/absorber.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotTimeSeries, plotGeneric, purge } from '../../ui/plotter.js';
import { createAnimator2DOF } from '../../ui/animator-2dof.js';

export default function mount(container) {
  let animator = null;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Absorsor Dinamico de Vibraciones</h1>
        <p class="simulator__subtitle">Diseno de TMD (Tuned Mass Damper) — 2 GDL</p>
        <div class="simulator__equation">[pared]–k₁–[m₁]–(k₂, c₂)–[m₂], &nbsp; F₀cos(ωt) sobre m₁</div>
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
          <button class="chart-tab active" data-chart="frf">FRF</button>
          <button class="chart-tab" data-chart="time">Tiempo</button>
          <button class="chart-tab" data-chart="compare">Comparacion</button>
        </div>
        <div class="plot-container" id="plot-frf"></div>
        <div class="plot-container" id="plot-time" style="display:none"></div>
        <div class="plot-container" id="plot-compare" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  // Controls
  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m1', label: 'Masa principal (m\u2081)', min: 0.5, max: 50, value: 10, step: 0.5, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k1', label: 'Rigidez principal (k\u2081)', min: 10, max: 2000, value: 1000, step: 10, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-m2', label: 'Masa absorsor (m\u2082)', min: 0.1, max: 10, value: 1, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k2', label: 'Rigidez absorsor (k\u2082)', min: 1, max: 500, value: 100, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c2', label: 'Amortiguamiento absorsor (c\u2082)', min: 0, max: 20, value: 0, step: 0.01, unit: 'N\u00B7s/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-F0', label: 'Amplitud fuerza (F\u2080)', min: 0.1, max: 100, value: 10, step: 0.1, unit: 'N', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-w', label: 'Frec. excitacion (\u03c9)', min: 0.1, max: 30, value: 10, step: 0.1, unit: 'rad/s', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Button that applies Den Hartog's optimum (k2 and c2) to the sliders
  const btnOpt = document.createElement('button');
  btnOpt.className = 'btn';
  btnOpt.id = 'btn-denhartog';
  btnOpt.textContent = 'Aplicar \u00F3ptimo de Den Hartog';
  btnOpt.addEventListener('click', () => {
    const opt = denHartogOptimum(getValue('p-m1'), getValue('p-k1'), getValue('p-m2'));
    setSlider('p-k2', opt.k2);
    setSlider('p-c2', opt.c2);
    simulate();
  });
  document.querySelector('#actions .controls__actions').appendChild(btnOpt);

  function setSlider(id, value) {
    const el = document.getElementById(id);
    const v = Math.min(+el.max, Math.max(+el.min, value));
    el.value = v;
    el.dispatchEvent(new Event('input'));
  }

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-frf').style.display = chart === 'frf' ? '' : 'none';
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-compare').style.display = chart === 'compare' ? '' : 'none';
  });

  // Animator
  const canvas = document.getElementById('anim-canvas');
  animator = createAnimator2DOF(canvas, { showDampers: false, showK3: false });

  document.getElementById('btn-play').addEventListener('click', () => animator.play());
  document.getElementById('btn-pause').addEventListener('click', () => animator.pause());

  function simulate() {
    const m1 = getValue('p-m1');
    const k1 = getValue('p-k1');
    const m2 = getValue('p-m2');
    const k2 = getValue('p-k2');
    const c2 = getValue('p-c2');
    const F0 = getValue('p-F0');
    const w = getValue('p-w');

    const omega1 = Math.sqrt(k1 / m1);       // main system alone
    const omegaA = Math.sqrt(k2 / m2);       // absorber alone
    const mu = m2 / m1;
    const tuningRatio = omegaA / omega1;
    const opt = denHartogOptimum(m1, k1, m2);
    const zeta2 = c2 / (2 * m2 * omega1);    // Den Hartog's ζ (referred to ω1)

    // Undamped absorber cancels X1 when ωa equals the excitation frequency.
    const tunedToForcing = Math.abs(omegaA - w) / w < 0.05;
    const current = absorberAmplitudes(m1, k1, m2, k2, c2, F0, w);
    const alone = F0 / Math.abs(k1 - m1 * w * w);
    const Xst = F0 / k1;

    const chip = (label, value) => `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;
    let badge;
    if (c2 === 0 && tunedToForcing) badge = '<span class="badge badge--ok">Sintonizado con la excitaci\u00F3n: x\u2081 casi se anula</span>';
    else if (Math.abs(k2 - opt.k2) / opt.k2 < 0.05 && Math.abs(c2 - opt.c2) / opt.c2 < 0.1) badge = '<span class="badge badge--ok">Dise\u00F1o \u00F3ptimo de Den Hartog</span>';
    else badge = `<span class="badge badge--warn">\u03c9\u2090 = ${omegaA.toFixed(2)} rad/s frente a \u03c9 = ${w.toFixed(2)} rad/s</span>`;
    document.getElementById('sim-info').innerHTML = badge +
      chip('\u03c9\u2081 =', `${omega1.toFixed(3)} rad/s`) +
      chip('\u03c9\u2090 =', `${omegaA.toFixed(3)} rad/s`) +
      chip('f = \u03c9\u2090/\u03c9\u2081 =', tuningRatio.toFixed(3)) +
      chip('\u03bc = m\u2082/m\u2081 =', mu.toFixed(3)) +
      chip('\u03b6\u2082 = c\u2082/(2m\u2082\u03c9\u2081) =', zeta2.toFixed(4)) +
      chip('|X\u2081| con absorsor =', `${current.X1.toExponential(3)} m`) +
      chip('|X\u2081| sin absorsor =', Number.isFinite(alone) ? `${alone.toExponential(3)} m` : '\u221E (resonancia)') +
      chip('Den Hartog: k\u2082 =', `${opt.k2.toFixed(1)} N/m`) +
      chip('Den Hartog: c\u2082 =', `${opt.c2.toFixed(3)} N\u00B7s/m`) +
      chip('Pico \u00F3ptimo |X\u2081|/X_est =', opt.peak.toFixed(2)) +
      `<p class="sim-note">Sin amortiguamiento el absorsor anula x\u2081 a la frecuencia \u03c9 = \u03c9\u2090 pero crea dos picos cercanos. ` +
      `El \u00F3ptimo de Den Hartog (f = 1/(1+\u03bc), \u03b6\u2082 = \u221A(3\u03bc/(8(1+\u03bc)\u00B3))) iguala esos picos y los baja a \u221A(1+2/\u03bc)\u00B7X_est.</p>`;

    // ===== FRF Plot =====
    const wMax = Math.max(omega1 * 3, w * 1.2);
    const wArr = [];
    for (let i = 1; i <= 1500; i++) wArr.push((i / 1500) * wMax);
    const noAbs = wArr.map(wi => Math.min(F0 / Math.abs(k1 - m1 * wi * wi), 1e6 * Xst) / Xst);
    const withAbs = wArr.map(wi => absorberAmplitudes(m1, k1, m2, k2, c2, F0, wi));
    const optAbs = wArr.map(wi => absorberAmplitudes(m1, k1, m2, opt.k2, opt.c2, F0, wi).X1 / Xst);

    plotGeneric('plot-frf', [
      { x: wArr, y: noAbs, name: 'Sin absorsor', color: '#ff5252', dash: 'dash' },
      { x: wArr, y: withAbs.map(v => Math.min(v.X1 / Xst, 1e6)), name: '|X\u2081| con absorsor', color: '#00d4ff' },
      { x: wArr, y: withAbs.map(v => Math.min(v.X2 / Xst, 1e6)), name: '|X\u2082| absorsor', color: '#ff6b35', dash: 'dot' },
      { x: wArr, y: optAbs, name: '|X\u2081| \u00F3ptimo Den Hartog', color: '#00e676', dash: 'dashdot' },
      { x: [w], y: [current.X1 / Xst], name: 'Excitaci\u00F3n actual', color: '#ffd740', mode: 'markers' },
    ], {
      title: 'Respuesta en frecuencia (normalizada por X_est = F\u2080/k\u2081)',
      xLabel: '\u03c9 (rad/s)',
      yLabel: '|X| / X_est',
      yType: 'log',
    });

    // ===== Time Response =====
    // M = diag(m1, m2), K = [[k1+k2, -k2], [-k2, k2]], C = c2·[[1, -1], [-1, 1]]
    const odeFor = (kk2, cc2) => (t, y) => [
      y[1],
      (F0 * Math.cos(w * t) - (k1 + kk2) * y[0] + kk2 * y[2] - cc2 * (y[1] - y[3])) / m1,
      y[3],
      (kk2 * (y[0] - y[2]) + cc2 * (y[1] - y[3])) / m2,
    ];
    // Upper bound of the highest natural frequency (Gershgorin on M⁻¹K)
    const wBound = Math.sqrt(Math.max((k1 + 2 * Math.max(k2, opt.k2)) / m1, (2 * Math.max(k2, opt.k2)) / m2));
    const step = chooseTimeStep({ omegaMax: Math.max(wBound, w), Texc: (2 * Math.PI) / w, tEnd: 15 });
    const tEnd = step.tEnd, dt = step.dt;

    const sol = solve(odeFor(k2, c2), [0, 0, 0, 0], [0, tEnd], dt);
    const tArr = sol.t;
    const x1Arr = extractComponent(sol.y, 0);
    const x2Arr = extractComponent(sol.y, 2);

    plotTimeSeries('plot-time', [
      { x: tArr, y: x1Arr, name: 'x\u2081(t) principal', color: '#00d4ff' },
      { x: tArr, y: x2Arr, name: 'x\u2082(t) absorsor', color: '#ff6b35' },
    ], 'Respuesta temporal desde el reposo', 'Tiempo (s)', 'x (m)');

    // ===== Comparison: no absorber / current / Den Hartog optimum =====
    const f_no = (t, y) => [y[1], (F0 * Math.cos(w * t) - k1 * y[0]) / m1];
    const solNo = solve(f_no, [0, 0], [0, tEnd], dt);
    const solOpt = solve(odeFor(opt.k2, opt.c2), [0, 0, 0, 0], [0, tEnd], dt);

    plotGeneric('plot-compare', [
      { x: solNo.t, y: extractComponent(solNo.y, 0), name: 'Sin absorsor', color: '#ff5252', dash: 'dash' },
      { x: tArr, y: x1Arr, name: 'Con absorsor actual', color: '#00d4ff' },
      { x: solOpt.t, y: extractComponent(solOpt.y, 0), name: '\u00D3ptimo de Den Hartog', color: '#00e676', dash: 'dot' },
    ], {
      title: 'Comparaci\u00F3n de x\u2081(t) en el sistema principal',
      xLabel: 'Tiempo (s)',
      yLabel: 'x\u2081 (m)',
    });

    // Animation
    animator.setSolution(tArr, x1Arr, x2Arr);
    animator.play();
  }

  function reset() {
    animator.reset();
    purge('plot-frf');
    purge('plot-time');
    purge('plot-compare');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    if (animator) animator.destroy();
    purge('plot-frf');
    purge('plot-time');
    purge('plot-compare');
  };
}
