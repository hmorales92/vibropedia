// ===== Simulador: Rotor Desbalanceado (rotor de Jeffcott) =====
// m·x'' + c·x' + kx·x = m₀e·ω²·cos(ωt)
// m·y'' + c·y' + ky·y = m₀e·ω²·sin(ωt)      (giro antihorario, de x hacia y)
// Orbita del centro del disco en el plano x-y, con cojinetes isotropos o no.

import { solve, extractComponent } from '../../engine/ode-solver.js';
import { chooseTimeStep } from '../../engine/timestep.js';
import { speedRegion, unbalanceResponse, steadyOrbit } from '../../engine/rotor.js';
import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, plotTimeSeries, purge } from '../../ui/plotter.js';

const UM = 1e6; // m → µm

export default function mount(container) {
  let orbitAnimFrame = null;
  let orbitPlaying = false;

  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Rotor Desbalanceado</h1>
        <p class="simulator__subtitle">Rotor de Jeffcott: disco r\u00EDgido sobre cojinetes flexibles, con desbalanceo m\u2080e</p>
        <div class="simulator__equation">m\u00B7x'' + c\u00B7x' + k\u2093\u00B7x = m\u2080e\u03c9\u00B2cos(\u03c9t) &nbsp;&nbsp; m\u00B7y'' + c\u00B7y' + k\u1D67\u00B7y = m\u2080e\u03c9\u00B2sin(\u03c9t)</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Orbita del Rotor (estado estacionario, en c\u00E1mara lenta)</div>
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
          <button class="chart-tab" data-chart="polar">Polar</button>
          <button class="chart-tab" data-chart="time">Tiempo</button>
          <button class="chart-tab" data-chart="orbit">Orbita</button>
        </div>
        <div class="plot-container" id="plot-bode"></div>
        <div class="plot-container" id="plot-polar" style="display:none"></div>
        <div class="plot-container" id="plot-time" style="display:none"></div>
        <div class="plot-container" id="plot-orbit" style="display:none"></div>
      </div>
    </div>
  `;

  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 100); };

  const grid = document.getElementById('controls-grid');

  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa del rotor (m)', min: 1, max: 100, value: 10, step: 1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez cojinetes en x (k\u2093)', min: 100, max: 50000, value: 10000, step: 100, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-aniso', label: 'Relaci\u00F3n de rigidez k\u1D67/k\u2093', min: 0.25, max: 4, value: 1, step: 0.05, unit: '', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento (c)', min: 0, max: 200, value: 20, step: 1, unit: 'N\u00B7s/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-me', label: 'Desbalanceo (m\u2080e)', min: 0.001, max: 1, value: 0.05, step: 0.001, unit: 'kg\u00B7m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de giro', min: 10, max: 3000, value: 500, step: 10, unit: 'RPM', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  // Chart tabs
  const charts = ['bode', 'polar', 'time', 'orbit'];
  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    charts.forEach(c => { document.getElementById(`plot-${c}`).style.display = chart === c ? '' : 'none'; });
  });

  // ===== Orbit canvas =====
  const orbitCanvas = document.getElementById('orbit-canvas');
  const octx = orbitCanvas.getContext('2d');
  let orbitState = null; // { resp, orbit }
  let orbitStartTime = 0;
  let orbitPausedAt = 0;
  const VISUAL_REV_PER_S = 0.5; // slow motion: one revolution every 2 s

  function resizeOrbit() {
    const rect = orbitCanvas.getBoundingClientRect();
    orbitCanvas.width = rect.width * window.devicePixelRatio;
    orbitCanvas.height = rect.height * window.devicePixelRatio;
    octx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    if (!orbitPlaying) drawFrame(orbitPausedAt);
  }
  const resizeObs = new ResizeObserver(resizeOrbit);
  resizeObs.observe(orbitCanvas);

  document.getElementById('btn-play').addEventListener('click', () => playOrbit());
  document.getElementById('btn-pause').addEventListener('click', () => pauseOrbit());

  function drawFrame(elapsed) {
    const rect = orbitCanvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    octx.clearRect(0, 0, w, h);
    if (!orbitState || !w || !h) return;
    const { resp, orbit } = orbitState;

    const theta = 2 * Math.PI * VISUAL_REV_PER_S * elapsed; // ωt
    const x = resp.X.re * Math.cos(theta) - resp.X.im * Math.sin(theta);
    const y = resp.Y.re * Math.cos(theta) - resp.Y.im * Math.sin(theta);

    let maxDisp = 1e-12;
    for (let i = 0; i < orbit.x.length; i++) maxDisp = Math.max(maxDisp, Math.hypot(orbit.x[i], orbit.y[i]));
    const scale = (Math.min(w, h) * 0.28) / maxDisp;
    const cx = w / 2, cy = h / 2;

    // Bearing clearance ring and crosshairs
    octx.beginPath();
    octx.arc(cx, cy, Math.min(w, h) * 0.4, 0, 2 * Math.PI);
    octx.strokeStyle = '#2a2a4a';
    octx.lineWidth = 3;
    octx.stroke();
    octx.setLineDash([3, 3]);
    octx.strokeStyle = '#333';
    octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(cx - 60, cy); octx.lineTo(cx + 60, cy);
    octx.moveTo(cx, cy - 60); octx.lineTo(cx, cy + 60);
    octx.stroke();
    octx.setLineDash([]);

    // Steady orbit
    octx.beginPath();
    octx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    octx.lineWidth = 1.5;
    orbit.x.forEach((ox, i) => {
      const px = cx + ox * scale, py = cy - orbit.y[i] * scale;
      if (i === 0) octx.moveTo(px, py); else octx.lineTo(px, py);
    });
    octx.stroke();

    // Keyphasor mark: position when the unbalance passes the reference (ωt = 0)
    octx.beginPath();
    octx.arc(cx + orbit.keyX * scale, cy - orbit.keyY * scale, 4, 0, 2 * Math.PI);
    octx.fillStyle = '#ffd740';
    octx.fill();

    // Rotor disk centre and unbalance
    const px = cx + x * scale, py = cy - y * scale;
    const diskR = 22;
    octx.beginPath();
    octx.arc(px, py, diskR, 0, 2 * Math.PI);
    octx.fillStyle = 'rgba(0, 212, 255, 0.15)';
    octx.fill();
    octx.strokeStyle = '#00d4ff';
    octx.lineWidth = 2;
    octx.stroke();

    const ubX = px + diskR * 0.7 * Math.cos(theta);
    const ubY = py - diskR * 0.7 * Math.sin(theta);
    octx.beginPath();
    octx.moveTo(px, py); octx.lineTo(ubX, ubY);
    octx.strokeStyle = '#ff6b35';
    octx.lineWidth = 1.5;
    octx.stroke();
    octx.beginPath();
    octx.arc(ubX, ubY, 4, 0, 2 * Math.PI);
    octx.fillStyle = '#ff6b35';
    octx.fill();

    octx.fillStyle = '#888';
    octx.font = '11px Consolas, monospace';
    octx.textAlign = 'left';
    octx.fillText(`x = ${(x * UM).toFixed(1)} \u00B5m   y = ${(y * UM).toFixed(1)} \u00B5m`, 10, h - 26);
    octx.fillText('Punto amarillo: marca de fase (keyphasor). Giro antihorario.', 10, h - 10);
  }

  function animate(timestamp) {
    if (!orbitPlaying) return;
    drawFrame((timestamp - orbitStartTime) / 1000);
    orbitAnimFrame = requestAnimationFrame(animate);
  }

  function playOrbit() {
    if (orbitPlaying) return;
    orbitPlaying = true;
    orbitStartTime = performance.now() - orbitPausedAt * 1000;
    orbitAnimFrame = requestAnimationFrame(animate);
  }

  function pauseOrbit() {
    if (!orbitPlaying) return;
    orbitPlaying = false;
    if (orbitAnimFrame) cancelAnimationFrame(orbitAnimFrame);
    orbitPausedAt = (performance.now() - orbitStartTime) / 1000;
  }

  function simulate() {
    const m = getValue('p-m');
    const kx = getValue('p-k');
    const ky = kx * getValue('p-aniso');
    const c = getValue('p-c');
    const me = getValue('p-me');
    const rpm = getValue('p-rpm');

    const omega = (rpm * 2 * Math.PI) / 60;
    const toRPM = w => (w * 60) / (2 * Math.PI);
    const wx = Math.sqrt(kx / m), wy = Math.sqrt(ky / m);
    const wLow = Math.min(wx, wy), wHigh = Math.max(wx, wy);
    const isotropic = Math.abs(kx - ky) < 1e-9 * kx;
    const zeta = c / (2 * m * wx);

    const resp = unbalanceResponse({ m, kx, ky, cx: c, cy: c, me, omega });

    // Speed region with respect to the critical speed(s)
    let region;
    if (isotropic) region = { critica: 'Cerca de la velocidad cr\u00EDtica', subcritico: 'Subcr\u00EDtico', supercritico: 'Supercr\u00EDtico' }[speedRegion(omega / wx)];
    else if (speedRegion(omega / wLow) === 'critica' || speedRegion(omega / wHigh) === 'critica') region = 'Cerca de una velocidad cr\u00EDtica';
    else if (omega < wLow) region = 'Subcr\u00EDtico';
    else if (omega > wHigh) region = 'Supercr\u00EDtico';
    else region = 'Entre las dos cr\u00EDticas';
    const nearCritical = region.startsWith('Cerca');

    // ===== Bode: amplitude and phase lag vs RPM =====
    const rpmMax = Math.max(toRPM(wHigh) * 3, rpm * 1.1);
    const nPts = 600;
    const rpmArr = [];
    for (let i = 1; i <= nPts; i++) rpmArr.push((i / nPts) * rpmMax);
    // extra points at the critical speeds so the peaks are drawn
    [wx, wy].forEach(wc => { for (let j = -10; j <= 10; j++) rpmArr.push(toRPM(wc) * (1 + j * Math.max(zeta, 0.002) / 5)); });
    rpmArr.sort((a, b) => a - b);
    const bx = [], by = [], px = [], py = [];
    for (const r of rpmArr) {
      const ri = unbalanceResponse({ m, kx, ky, cx: c, cy: c, me, omega: (r * 2 * Math.PI) / 60 });
      bx.push(Math.min(ri.ampX * UM, 1e9)); by.push(Math.min(ri.ampY * UM, 1e9));
      px.push(ri.lagX); py.push(ri.lagY);
    }

    // Info chips
    const chip = (label, value) => `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;
    let info = '';
    info += `<span class="badge ${nearCritical ? 'badge--warn' : 'badge--ok'}">${region}</span>`;
    info += isotropic
      ? chip('Vel. cr\u00EDtica =', `${toRPM(wx).toFixed(0)} RPM (${wx.toFixed(1)} rad/s)`)
      : chip('Vel. cr\u00EDticas =', `${toRPM(wLow).toFixed(0)} y ${toRPM(wHigh).toFixed(0)} RPM`);
    info += chip('\u03B6 =', zeta.toFixed(4));
    info += chip('r = \u03c9/\u03c9\u2093 =', (omega / wx).toFixed(3));
    info += chip('Amplitud x =', `${(resp.ampX * UM).toFixed(1)} \u00B5m 0-p (${(2 * resp.ampX * UM).toFixed(1)} \u00B5m p-p)`);
    if (!isotropic) info += chip('Amplitud y =', `${(resp.ampY * UM).toFixed(1)} \u00B5m 0-p`);
    info += chip('Retraso de fase =', `${resp.lagX.toFixed(1)}\u00B0`);
    info += chip('Precesi\u00F3n =', `${resp.precession} (R+ ${(resp.Rf * UM).toFixed(1)} / R\u2212 ${(resp.Rb * UM).toFixed(1)} \u00B5m)`);
    document.getElementById('sim-info').innerHTML = info;

    const critShapes = [...new Set([toRPM(wx), toRPM(wy)].map(v => v.toFixed(3)))].map(v => ({
      type: 'line', x0: +v, x1: +v, yref: 'paper', y0: 0, y1: 1,
      line: { color: '#ff5252', width: 1.5, dash: 'dash' },
    }));
    critShapes.push({ type: 'line', x0: rpm, x1: rpm, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', width: 1.5, dash: 'dot' } });

    const bodeTraces = [
      { x: rpmArr, y: bx, name: 'Amplitud x', color: '#00d4ff' },
      { x: rpmArr, y: px, name: 'Fase x', color: '#00d4ff', dash: 'dot', yaxis: 'y2', showlegend: false },
    ];
    if (!isotropic) {
      bodeTraces.push({ x: rpmArr, y: by, name: 'Amplitud y', color: '#ff6b35' });
      bodeTraces.push({ x: rpmArr, y: py, name: 'Fase y', color: '#ff6b35', dash: 'dot', yaxis: 'y2', showlegend: false });
    }
    bodeTraces.push({ x: [rpm], y: [resp.ampX * UM], name: 'Velocidad actual', color: '#00e676', mode: 'markers' });

    plotGeneric('plot-bode', bodeTraces, {
      title: 'Diagrama de Bode: amplitud (0-pico) y retraso de fase',
      xLabel: 'Velocidad (RPM)',
      // shared speed axis drawn under the phase subplot
      xaxis: { anchor: 'y2' },
      yaxis: { title: 'Amplitud (\u00B5m)', domain: [0.42, 1] },
      yaxis2: { title: 'Retraso (\u00B0)', domain: [0, 0.34], anchor: 'x', range: [0, 185], dtick: 45, gridcolor: '#1e1e3a', zerolinecolor: '#2a2a4a' },
      shapes: critShapes,
    });

    // ===== Polar plot of the 1X vector (direction x) =====
    // Angle measured against rotation from the force direction: (A, −lag)
    const polX = [], polY = [];
    for (let i = 0; i < rpmArr.length; i++) {
      const a = (-px[i] * Math.PI) / 180;
      polX.push(bx[i] * Math.cos(a)); polY.push(bx[i] * Math.sin(a));
    }
    const aNow = (-resp.lagX * Math.PI) / 180;
    plotGeneric('plot-polar', [
      { x: polX, y: polY, name: 'Vector 1X en x', color: '#00d4ff', parametric: true },
      { x: [resp.ampX * UM * Math.cos(aNow)], y: [resp.ampX * UM * Math.sin(aNow)], name: 'Velocidad actual', color: '#00e676', mode: 'markers' },
    ], {
      title: 'Gr\u00E1fico polar (Nyquist) de la respuesta en x',
      xLabel: 'Re (\u00B5m)',
      yLabel: 'Im (\u00B5m)',
      equalAxes: true,
      parametric: true,
    });

    // ===== Time response from rest (shows the start-up transient) =====
    const Texc = omega > 0 ? (2 * Math.PI) / omega : 1;
    const tau = c > 0 ? (2 * m) / c : Infinity;
    const tWanted = Math.max(20 * Texc, Math.min(5 * tau, 60), 5);
    const step = chooseTimeStep({ omegaMax: Math.max(omega, wHigh), Texc, tEnd: tWanted });
    const F = me * omega * omega;
    const f_ode = (t, s) => [
      s[1],
      (F * Math.cos(omega * t) - c * s[1] - kx * s[0]) / m,
      s[3],
      (F * Math.sin(omega * t) - c * s[3] - ky * s[2]) / m,
    ];
    const sol = solve(f_ode, [0, 0, 0, 0], [0, step.tEnd], step.dt);
    const tArr = sol.t;
    const xArr = extractComponent(sol.y, 0).map(v => v * UM);
    const yArr = extractComponent(sol.y, 2).map(v => v * UM);

    plotTimeSeries('plot-time', [
      { x: tArr, y: xArr, name: 'x(t)', color: '#00d4ff' },
      { x: tArr, y: yArr, name: 'y(t)', color: '#ff6b35' },
    ], 'Respuesta temporal desde el reposo (arranque con transitorio)', 'Tiempo (s)', 'Desplazamiento (\u00B5m)');

    // ===== Orbit: exact steady state + last revolutions of the transient run =====
    const orbit = steadyOrbit(resp, omega);
    const perRev = Math.round(Texc / step.dt);
    const lastIdx = Math.max(0, xArr.length - 3 * perRev);
    plotGeneric('plot-orbit', [
      { x: xArr.slice(lastIdx), y: yArr.slice(lastIdx), name: 'Simulaci\u00F3n (\u00FAltimas 3 vueltas)', color: '#b388ff', width: 1, parametric: true },
      { x: orbit.x.map(v => v * UM), y: orbit.y.map(v => v * UM), name: '\u00D3rbita estacionaria (anal\u00EDtica)', color: '#00d4ff', parametric: true },
      { x: [orbit.keyX * UM], y: [orbit.keyY * UM], name: 'Marca de fase', color: '#ffd740', mode: 'markers' },
    ], {
      title: '\u00D3rbita del rotor',
      xLabel: 'x (\u00B5m)',
      yLabel: 'y (\u00B5m)',
      equalAxes: true,
      parametric: true,
    });

    orbitState = { resp, orbit };
    if (!orbitPlaying) { orbitPausedAt = 0; playOrbit(); }
  }

  function reset() {
    pauseOrbit();
    orbitPausedAt = 0;
    orbitState = null;
    const rect = orbitCanvas.getBoundingClientRect();
    octx.clearRect(0, 0, rect.width, rect.height);
    charts.forEach(c => purge(`plot-${c}`));
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    pauseOrbit();
    resizeObs.disconnect();
    charts.forEach(c => purge(`plot-${c}`));
  };
}
