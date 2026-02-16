// ===== Plotly Wrapper with Dark Theme =====

const DARK_LAYOUT = {
  paper_bgcolor: '#12122a',
  plot_bgcolor: '#0a0a1a',
  font: { color: '#e0e0e0', family: 'Segoe UI, sans-serif', size: 12 },
  margin: { t: 40, r: 20, b: 50, l: 60 },
  xaxis: {
    gridcolor: '#1e1e3a',
    zerolinecolor: '#2a2a4a',
    linecolor: '#1e1e3a',
  },
  yaxis: {
    gridcolor: '#1e1e3a',
    zerolinecolor: '#2a2a4a',
    linecolor: '#1e1e3a',
  },
  legend: {
    bgcolor: 'rgba(18,18,42,0.8)',
    bordercolor: '#1e1e3a',
    borderwidth: 1,
    font: { size: 11 },
  },
};

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

function mergeLayout(custom) {
  return {
    ...DARK_LAYOUT,
    ...custom,
    xaxis: { ...DARK_LAYOUT.xaxis, ...(custom.xaxis || {}) },
    yaxis: { ...DARK_LAYOUT.yaxis, ...(custom.yaxis || {}) },
  };
}

/**
 * Plot one or more time series.
 * @param {string} divId
 * @param {Array<{x: number[], y: number[], name: string, dash?: string}>} traces
 * @param {string} title
 * @param {string} [xLabel='Tiempo (s)']
 * @param {string} [yLabel='x(t)']
 */
export function plotTimeSeries(divId, traces, title, xLabel = 'Tiempo (s)', yLabel = 'x(t)') {
  const data = traces.map((tr, i) => ({
    x: tr.x,
    y: tr.y,
    type: 'scatter',
    mode: 'lines',
    name: tr.name || `Traza ${i + 1}`,
    line: { color: tr.color || COLORS[i % COLORS.length], width: 2, dash: tr.dash || 'solid' },
  }));

  const layout = mergeLayout({
    title: { text: title, font: { size: 14 } },
    xaxis: { title: xLabel },
    yaxis: { title: yLabel },
  });

  Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
}

/**
 * Plot phase diagram (x vs x').
 * @param {string} divId
 * @param {number[]} x - displacement
 * @param {number[]} v - velocity
 * @param {string} [title='Diagrama de Fase']
 */
export function plotPhase(divId, x, v, title = 'Diagrama de Fase') {
  const data = [{
    x: x,
    y: v,
    type: 'scatter',
    mode: 'lines',
    name: 'Trayectoria',
    line: { color: '#00d4ff', width: 2 },
  }, {
    x: [x[0]],
    y: [v[0]],
    type: 'scatter',
    mode: 'markers',
    name: 'Inicio',
    marker: { color: '#00e676', size: 10, symbol: 'circle' },
  }];

  const layout = mergeLayout({
    title: { text: title, font: { size: 14 } },
    xaxis: { title: 'x (m)' },
    yaxis: { title: "x' (m/s)", scaleanchor: 'x' },
  });

  Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
}

/**
 * Plot frequency response (magnitude and phase).
 * @param {string} divId
 * @param {Array<{r: number[], mag: number[], name: string}>} magTraces
 * @param {string} [title='Respuesta en Frecuencia']
 */
export function plotFrequencyResponse(divId, magTraces, title = 'Respuesta en Frecuencia') {
  const data = magTraces.map((tr, i) => ({
    x: tr.r,
    y: tr.mag,
    type: 'scatter',
    mode: 'lines',
    name: tr.name || `Traza ${i + 1}`,
    line: { color: tr.color || COLORS[i % COLORS.length], width: 2 },
  }));

  const layout = mergeLayout({
    title: { text: title, font: { size: 14 } },
    xaxis: { title: 'r = \u03c9/\u03c9\u2099' },
    yaxis: { title: 'Magnitud', type: 'log' },
  });

  Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
}

/**
 * Plot multiple y datasets on same axes.
 * @param {string} divId
 * @param {Array<{x: number[], y: number[], name: string, color?: string, dash?: string}>} traces
 * @param {object} opts
 */
export function plotGeneric(divId, traces, opts = {}) {
  const data = traces.map((tr, i) => ({
    x: tr.x,
    y: tr.y,
    type: 'scatter',
    mode: 'lines',
    name: tr.name || '',
    line: { color: tr.color || COLORS[i % COLORS.length], width: tr.width || 2, dash: tr.dash || 'solid' },
  }));

  const layout = mergeLayout({
    title: opts.title ? { text: opts.title, font: { size: 14 } } : undefined,
    xaxis: { title: opts.xLabel || '' },
    yaxis: { title: opts.yLabel || '', type: opts.yType || 'linear' },
    shapes: opts.shapes || [],
  });

  Plotly.newPlot(divId, data, layout, { responsive: true, displayModeBar: false });
}

/**
 * Purge a Plotly chart.
 * @param {string} divId
 */
export function purge(divId) {
  const el = document.getElementById(divId);
  if (el) Plotly.purge(el);
}
