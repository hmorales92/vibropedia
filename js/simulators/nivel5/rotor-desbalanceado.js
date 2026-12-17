// ===== Simulador: Rotor Desbalanceado =====
// mx'' + cx' + kx = m₀eω²sin(ωt)
// my'' + cy' + ky = m₀eω²cos(ωt)
// Orbita del centro del rotor en plano x-y

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { rotorTimeStep } from '../../engine/timestep.js';
import { speedRegion } from '../../engine/rotor.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, plotTimeSeries, purge } from '../../ui/plotter.js';

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

export default function mount(container) {
  let orbitAnimFrame = null;
  let orbitPlaying = false;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Rotor Desbalanceado</h1>
        <p class="simulator__subtitle">Vibraciones por desbalanceo en maquinas rotativas</p>
        <div class="simulator__equation">m\u00B7x'' + c\u00B7x' + k\u00B7x = m\u2080e\u03c9\u00B2sin(\u03c9t)</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Orbita del Rotor</div>
        <div class="simulator__canvas-wrap">
          <canvas id="orbit-canvas"></canvas>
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
          <button class="chart-tab active" data-chart="bode">Bode</button>
          <button class="chart-tab" data-chart="time">Tiempo</button>
          <button class="chart-tab" data-chart="orbit">Orbita</button>
        </div>
        <div class="plot-container" id="plot-bode"></div>
        <div class="plot-container" id="plot-time" style="display:none"></div>
        <div class="plot-container" id="plot-orbit" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa del rotor (m)', min: 1, max: 100, value: 10, step: 1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez cojinetes (k)', min: 100, max: 50000, value: 10000, step: 100, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 200, value: 20, step: 1, unit: 'N\u00B7s/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-me', label: 'Desbalanceo (m\u2080e)', min: 0.001, max: 1, value: 0.05, step: 0.001, unit: 'kg\u00B7m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad (\u03c9)', min: 10, max: 3000, value: 500, step: 10, unit: 'RPM', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-bode').style.display = chart === 'bode' ? '' : 'none';
    document.getElementById('plot-time').style.display = chart === 'time' ? '' : 'none';
    document.getElementById('plot-orbit').style.display = chart === 'orbit' ? '' : 'none';
  });

  // Orbit canvas animator
  const orbitCanvas = document.getElementById('orbit-canvas');
  const octx = orbitCanvas.getContext('2d');
  let orbitSolution = null;
  let orbitStartTime = 0;
  let orbitPausedAt = 0;

  function resizeOrbit() {
    const rect = orbitCanvas.getBoundingClientRect();
    orbitCanvas.width = rect.width * window.devicePixelRatio;
    orbitCanvas.height = rect.height * window.devicePixelRatio;
    octx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }
  resizeOrbit();
  const resizeObs = new ResizeObserver(resizeOrbit);
  resizeObs.observe(orbitCanvas);

  document.getElementById('btn-play').addEventListener('click', () => playOrbit());
  document.getElementById('btn-pause').addEventListener('click', () => pauseOrbit());

  function getOrbitPos(elapsed) {
    if (!orbitSolution) return { x: 0, y: 0, angle: 0 };
    const sol = orbitSolution;
    const tMax = sol.t[sol.t.length - 1];
    const t = (elapsed * 0.5) % tMax; // slow down
    let lo = 0, hi = sol.t.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (sol.t[mid] <= t) lo = mid; else hi = mid;
    }
    const frac = (sol.t[hi] - sol.t[lo]) > 0 ? (t - sol.t[lo]) / (sol.t[hi] - sol.t[lo]) : 0;
    const x = sol.x[lo] + frac * (sol.x[hi] - sol.x[lo]);
    const y = sol.y[lo] + frac * (sol.y[hi] - sol.y[lo]);
    const angle = sol.omega * t;
    return { x, y, angle };
  }

  function drawOrbit(timestamp) {
    if (!orbitPlaying) return;
    const w = orbitCanvas.getBoundingClientRect().width;
    const h = orbitCanvas.getBoundingClientRect().height;
    octx.clearRect(0, 0, w, h);

    const elapsed = (timestamp - orbitStartTime) / 1000;
    const { x, y, angle } = getOrbitPos(elapsed);

    // Scale
    let maxDisp = 0.001;
    if (orbitSolution) {
      for (let i = 0; i < orbitSolution.x.length; i++) {
        const a = Math.sqrt(orbitSolution.x[i] ** 2 + orbitSolution.y[i] ** 2);
        if (a > maxDisp) maxDisp = a;
      }
    }
    const scale = Math.min(w, h) * 0.25 / maxDisp;
    const cx = w / 2;
    const cy = h / 2;

    const px = cx + x * scale;
    const py = cy - y * scale;

    // Draw orbit trail (last portion)
    if (orbitSolution) {
      octx.beginPath();
      octx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
      octx.lineWidth = 1;
      for (let i = 0; i < orbitSolution.x.length; i++) {
        const ox = cx + orbitSolution.x[i] * scale;
        const oy = cy - orbitSolution.y[i] * scale;
        if (i === 0) octx.moveTo(ox, oy); else octx.lineTo(ox, oy);
      }
      octx.stroke();
    }

    // Draw bearing housing (outer ring)
    octx.beginPath();
    octx.arc(cx, cy, Math.min(w, h) * 0.35, 0, 2 * Math.PI);
    octx.strokeStyle = '#2a2a4a';
    octx.lineWidth = 3;
    octx.stroke();

    // Draw center crosshairs
    octx.setLineDash([3, 3]);
    octx.strokeStyle = '#333';
    octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(cx - 40, cy);
    octx.lineTo(cx + 40, cy);
    octx.moveTo(cx, cy - 40);
    octx.lineTo(cx, cy + 40);
    octx.stroke();
    octx.setLineDash([]);

    // Draw rotor disk
    const diskR = 20;
    octx.beginPath();
    octx.arc(px, py, diskR, 0, 2 * Math.PI);
    octx.fillStyle = 'rgba(0, 212, 255, 0.15)';
    octx.fill();
    octx.strokeStyle = '#00d4ff';
    octx.lineWidth = 2;
    octx.stroke();

    // Draw unbalance mass indicator
    const ubX = px + diskR * 0.7 * Math.cos(angle);
    const ubY = py - diskR * 0.7 * Math.sin(angle);
    octx.beginPath();
    octx.arc(ubX, ubY, 4, 0, 2 * Math.PI);
    octx.fillStyle = '#ff6b35';
    octx.fill();

    // Rotation line
    octx.beginPath();
    octx.moveTo(px, py);
    octx.lineTo(ubX, ubY);
    octx.strokeStyle = '#ff6b35';
    octx.lineWidth = 1.5;
    octx.stroke();

    // Labels
    octx.fillStyle = '#888';
    octx.font = '10px Consolas, monospace';
    octx.textAlign = 'center';
    octx.fillText(`x=${x.toFixed(5)} m`, px, py + diskR + 16);
    octx.fillText(`y=${y.toFixed(5)} m`, px, py + diskR + 28);

    orbitAnimFrame = requestAnimationFrame(drawOrbit);
  }

  function playOrbit() {
    if (orbitPlaying) return;
    orbitPlaying = true;
    orbitStartTime = performance.now() - orbitPausedAt * 1000;
    orbitAnimFrame = requestAnimationFrame(drawOrbit);
  }

  function pauseOrbit() {
    orbitPlaying = false;
    if (orbitAnimFrame) cancelAnimationFrame(orbitAnimFrame);
    orbitPausedAt = (performance.now() - orbitStartTime) / 1000;
  }

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const c = getValue('p-c');
    const me = getValue('p-me');
    const rpm = getValue('p-rpm');

    const omega = rpm * 2 * Math.PI / 60; // rad/s
    const wn = Math.sqrt(k / m);
    const zeta = c / (2 * m * wn);
    const wnRPM = wn * 60 / (2 * Math.PI);
    const r = omega / wn;

    // Steady-state amplitude: X = m₀eω² / √((k-mω²)² + (cω)²)
    const Xss = me * omega * omega / Math.sqrt((k - m * omega * omega) ** 2 + (c * omega) ** 2);
    // Phase
    const phaseAngle = Math.atan2(c * omega, k - m * omega * omega);

    // ===== Bode diagram: amplitude and phase vs RPM =====
    const rpmMax = wnRPM * 3;
    const nPts = 500;
    const rpmArr = Array.from({ length: nPts }, (_, i) => ((i + 1) / nPts) * rpmMax);
    const ampArr = [];
    const phaseArr = [];

    for (const rpm_i of rpmArr) {
      const wi = rpm_i * 2 * Math.PI / 60;
      const denom = Math.sqrt((k - m * wi * wi) ** 2 + (c * wi) ** 2);
      const Xi = denom > 1e-15 ? me * wi * wi / denom : 1e6;
      ampArr.push(Xi);
      phaseArr.push(-Math.atan2(c * wi, k - m * wi * wi) * 180 / Math.PI);
    }

    // Info chips
    let info = '';
    info += `<div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(2)} rad/s (${wnRPM.toFixed(0)} RPM)</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">\u03B6 =</span><span class="info-chip__value">${zeta.toFixed(4)}</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">r = \u03c9/\u03c9\u2099 =</span><span class="info-chip__value">${r.toFixed(3)}</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">X\u209B\u209B =</span><span class="info-chip__value">${Xss.toFixed(6)} m</span></div>`;
    info += `<div class="info-chip"><span class="info-chip__label">Fase =</span><span class="info-chip__value">${(phaseAngle * 180 / Math.PI).toFixed(1)}\u00B0</span></div>`;
    info += `<span class="badge ${Math.abs(r - 1) < 0.1 ? 'badge--warn' : 'badge--ok'}">${{ critica: 'Cerca de vel. critica!', subcritico: 'Subcritico', supercritico: 'Supercritico' }[speedRegion(r)]}</span>`;
    document.getElementById('sim-info').innerHTML = info;

    // ===== Plot Bode =====
    // Two subplots via separate traces
    plotGeneric('plot-bode', [
      { x: rpmArr, y: ampArr, name: 'Amplitud |X|', color: '#00d4ff' },
    ], {
      title: `Respuesta al Desbalanceo vs RPM (vel. critica = ${wnRPM.toFixed(0)} RPM)`,
      xLabel: 'Velocidad (RPM)',
      yLabel: '|X| (m)',
      shapes: [{
        type: 'line', x0: wnRPM, x1: wnRPM, y0: 0, y1: Math.max(...ampArr) * 0.95,
        line: { color: '#ff5252', width: 2, dash: 'dash' },
      }],
    });

    // ===== Time response (ODE for x and y) =====
    // state = [x, vx, y, vy]
    const f_ode = (t, s) => [
      s[1],
      (me * omega * omega * Math.sin(omega * t) - c * s[1] - k * s[0]) / m,
      s[3],
      (me * omega * omega * Math.cos(omega * t) - c * s[3] - k * s[2]) / m,
    ];

    const Texc = omega > 0 ? (2 * Math.PI) / omega : 1;
    const tEnd = Math.max(20 * Texc, 5);
    const dt = rotorTimeStep(omega, wn);
    const sol = solve(f_ode, [0, 0, 0, 0], [0, tEnd], dt);

    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0);
    const yArr = extractComponent(sol.y, 2);

    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'x(t)', color: '#00d4ff' },
      { x: tArr, y: yArr, name: 'y(t)', color: '#ff6b35' },
    ], 'Respuesta Temporal del Rotor');

    // ===== Orbit plot (steady-state portion) =====
    const skipIdx = Math.round(tArr.length * 0.5);
    const xSS = xArr.slice(skipIdx);
    const ySS = yArr.slice(skipIdx);

    plotGeneric('plot-orbit', [
      { x: xSS, y: ySS, name: 'Orbita', color: '#00d4ff' },
    ], {
      title: 'Orbita del Rotor (estado estacionario)',
      xLabel: 'x (m)',
      yLabel: 'y (m)',
    });

    // Orbit animation
    orbitSolution = { t: tArr, x: xArr, y: yArr, omega };
    orbitPausedAt = 0;
    playOrbit();
  }

  function reset() {
    pauseOrbit();
    orbitPausedAt = 0;
    const w = orbitCanvas.getBoundingClientRect().width;
    const h = orbitCanvas.getBoundingClientRect().height;
    octx.clearRect(0, 0, w, h);
    purge('plot-bode');
    purge('plot-time');
    purge('plot-orbit');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    pauseOrbit();
    resizeObs.disconnect();
    purge('plot-bode');
    purge('plot-time');
    purge('plot-orbit');
  };
}
