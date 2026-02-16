// ===== Simulador: Transmisibilidad y Aislamiento =====
// T(r) = sqrt((1 + (2*zeta*r)^2) / ((1-r^2)^2 + (2*zeta*r)^2))

import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';

export default function mount(container) {
  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">Transmisibilidad</h1>
        <p class="simulator__subtitle">Transmisibilidad de fuerza y aislamiento de vibraciones — 1 GDL</p>
        <div class="simulator__equation">T(r) = \u221A[ (1 + (2\u03B6r)\u00B2) / ((1-r\u00B2)\u00B2 + (2\u03B6r)\u00B2) ]</div>
      </div>

      <div class="simulator__info" id="sim-info"></div>

      <div class="panel">
        <div class="panel__title">Parametros</div>
        <div class="controls-grid" id="controls-grid"></div>
        <div id="actions" style="margin-top:16px"></div>
      </div>

      <div class="panel">
        <div class="panel__title">Graficas</div>
        <div class="chart-tabs" id="chart-tabs">
          <button class="chart-tab active" data-chart="trans">Transmisibilidad</button>
          <button class="chart-tab" data-chart="db">Transmisibilidad (dB)</button>
        </div>
        <div class="plot-container" id="plot-trans"></div>
        <div class="plot-container" id="plot-db" style="display:none"></div>
      </div>
    </div>
  `;

  // Live update with debounce
  let debounceTimer;
  const liveUpdate = () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(simulate, 80); };

  const grid = document.getElementById('controls-grid');
  grid.appendChild(createSlider({ id: 'p-m', label: 'Masa (m)', min: 0.1, max: 50, value: 10, step: 0.1, unit: 'kg', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-k', label: 'Rigidez (k)', min: 1, max: 1000, value: 200, step: 1, unit: 'N/m', onChange: liveUpdate }));
  grid.appendChild(createSlider({ id: 'p-rmax', label: 'r maximo', min: 1, max: 6, value: 4, step: 0.1, unit: '', onChange: liveUpdate }));

  document.getElementById('actions').appendChild(createActions(simulate, reset));

  document.getElementById('chart-tabs').addEventListener('click', e => {
    if (!e.target.classList.contains('chart-tab')) return;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    const chart = e.target.dataset.chart;
    document.getElementById('plot-trans').style.display = chart === 'trans' ? '' : 'none';
    document.getElementById('plot-db').style.display = chart === 'db' ? '' : 'none';
  });

  function T(r, zeta) {
    const num = 1 + (2 * zeta * r) ** 2;
    const den = (1 - r * r) ** 2 + (2 * zeta * r) ** 2;
    return Math.sqrt(num / den);
  }

  function simulate() {
    const m = getValue('p-m');
    const k = getValue('p-k');
    const rMax = getValue('p-rmax');

    const wn = Math.sqrt(k / m);

    document.getElementById('sim-info').innerHTML = `
      <div class="info-chip"><span class="info-chip__label">\u03c9\u2099 =</span><span class="info-chip__value">${wn.toFixed(3)} rad/s</span></div>
      <div class="info-chip"><span class="info-chip__label">f\u2099 =</span><span class="info-chip__value">${(wn / (2 * Math.PI)).toFixed(3)} Hz</span></div>
      <div class="info-chip"><span class="info-chip__label">Zona aislamiento:</span><span class="info-chip__value">r > \u221A2 \u2248 1.414</span></div>
    `;

    // Frequency ratio array
    const rArr = [];
    for (let r = 0.01; r <= rMax; r += 0.01) rArr.push(r);

    const zetaValues = [0.0, 0.1, 0.2, 0.3, 0.5, 0.7, 1.0];
    const colors = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252', '#888'];

    const traces = zetaValues.map((z, i) => ({
      x: rArr,
      y: rArr.map(r => T(r, z)),
      name: `\u03b6 = ${z.toFixed(1)}`,
      color: colors[i],
    }));

    // T=1 reference line
    traces.push({
      x: [0, rMax],
      y: [1, 1],
      name: 'T = 1',
      color: '#444',
      dash: 'dash',
      width: 1,
    });

    // Isolation zone shape
    const sqrt2 = Math.sqrt(2);
    const isolationShape = {
      type: 'rect',
      x0: sqrt2, x1: rMax, y0: 0, y1: 100,
      fillcolor: 'rgba(0, 230, 118, 0.05)',
      line: { color: 'rgba(0, 230, 118, 0.3)', width: 1, dash: 'dot' },
    };

    plotGeneric('plot-trans', traces, {
      title: 'Transmisibilidad T(r)',
      xLabel: 'r = \u03c9/\u03c9\u2099',
      yLabel: 'T(r)',
      yType: 'log',
      shapes: [isolationShape],
    });

    // dB plot
    const tracesDB = zetaValues.map((z, i) => ({
      x: rArr,
      y: rArr.map(r => 20 * Math.log10(T(r, z))),
      name: `\u03b6 = ${z.toFixed(1)}`,
      color: colors[i],
    }));

    tracesDB.push({
      x: [0, rMax],
      y: [0, 0],
      name: '0 dB',
      color: '#444',
      dash: 'dash',
      width: 1,
    });

    plotGeneric('plot-db', tracesDB, {
      title: 'Transmisibilidad T(r) en dB',
      xLabel: 'r = \u03c9/\u03c9\u2099',
      yLabel: 'T(r) [dB]',
      shapes: [{
        type: 'rect',
        x0: sqrt2, x1: rMax, y0: -100, y1: 0,
        fillcolor: 'rgba(0, 230, 118, 0.05)',
        line: { color: 'rgba(0, 230, 118, 0.3)', width: 1, dash: 'dot' },
      }],
    });
  }

  function reset() {
    purge('plot-trans');
    purge('plot-db');
    document.getElementById('sim-info').innerHTML = '';
  }

  simulate();

  return () => {
    purge('plot-trans');
    purge('plot-db');
  };
}
