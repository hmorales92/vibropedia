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

/** Max points drawn per trace; longer traces are reduced keeping peaks. */
export const MAX_PLOT_POINTS = 4000;

function mergeLayout(custom) {
  const layout = {
    ...DARK_LAYOUT,
    ...custom,
    xaxis: { ...DARK_LAYOUT.xaxis, ...(custom.xaxis || {}) },
    yaxis: { ...DARK_LAYOUT.yaxis, ...(custom.yaxis || {}) },
  };
  if (custom.yaxis2) layout.yaxis2 = { ...DARK_LAYOUT.yaxis, ...custom.yaxis2 };
  return layout;
}

/**
 * Reduce a long (x, y) series to about maxPts points by keeping the min and
 * max of each bucket, so peaks and envelopes look the same as the full data.
 * Plotting tens of thousands of points per trace makes the page sluggish.
 */
export function decimate(x, y, maxPts = MAX_PLOT_POINTS) {
  const n = Math.min(x.length, y.length);
  if (n <= maxPts) return { x, y };
  const buckets = Math.floor(maxPts / 2);
  const size = n / buckets;
  const xo = [], yo = [];
  for (let b = 0; b < buckets; b++) {
    const i0 = Math.floor(b * size), i1 = Math.min(n, Math.floor((b + 1) * size));
    let iMin = i0, iMax = i0;
    for (let i = i0 + 1; i < i1; i++) {
      if (y[i] < y[iMin]) iMin = i;
      if (y[i] > y[iMax]) iMax = i;
    }
    const [a, c] = iMin < iMax ? [iMin, iMax] : [iMax, iMin];
    xo.push(x[a]); yo.push(y[a]);
    if (c !== a) { xo.push(x[c]); yo.push(y[c]); }
  }
  if (xo[xo.length - 1] !== x[n - 1]) { xo.push(x[n - 1]); yo.push(y[n - 1]); }
  return { x: xo, y: yo };
}

/** Thin a parametric curve (x(t), y(t)) by taking every k-th point. */
export function thin(x, y, maxPts = MAX_PLOT_POINTS) {
  const n = Math.min(x.length, y.length);
  if (n <= maxPts) return { x, y };
  const step = Math.ceil(n / maxPts);
  const xo = [], yo = [];
  for (let i = 0; i < n; i += step) { xo.push(x[i]); yo.push(y[i]); }
  xo.push(x[n - 1]); yo.push(y[n - 1]);
  return { x: xo, y: yo };
}

function toTrace(tr, i, { parametric = false } = {}) {
  const color = tr.color || COLORS[i % COLORS.length];
  const mode = tr.mode || 'lines';
  const pts = mode === 'lines'
    ? (parametric || tr.parametric ? thin(tr.x, tr.y) : decimate(tr.x, tr.y))
    : { x: tr.x, y: tr.y };
  const trace = {
    x: pts.x,
    y: pts.y,
    type: 'scatter',
    mode,
    name: tr.name || '',
    showlegend: tr.showlegend !== false,
  };
  if (mode.includes('lines')) trace.line = { color, width: tr.width || 2, dash: tr.dash || 'solid' };
  if (mode.includes('markers')) trace.marker = { color, size: tr.size || 9, symbol: tr.symbol || 'circle' };
  if (tr.yaxis) trace.yaxis = tr.yaxis;
  if (tr.hovertemplate) trace.hovertemplate = tr.hovertemplate;
  return trace;
}

/** Resize every Plotly chart inside an element (after a hidden tab is shown). */
export function resizePlots(root = document) {
  if (typeof Plotly === 'undefined' || !Plotly.Plots) return;
  root.querySelectorAll('.js-plotly-plot').forEach(el => {
    if (el.offsetParent !== null) Plotly.Plots.resize(el);
  });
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
  const data = traces.map((tr, i) => toTrace({ name: `Traza ${i + 1}`, ...tr }, i));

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
  const pts = thin(x, v);
  const data = [{
    x: pts.x,
    y: pts.y,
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
    // No scaleanchor: x and x' have different units, a 1:1 aspect squashes the plot.
    yaxis: { title: "x' (m/s)" },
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
  const data = traces.map((tr, i) => toTrace(tr, i, { parametric: opts.parametric }));

  const layout = mergeLayout({
    title: opts.title ? { text: opts.title, font: { size: 14 } } : undefined,
    xaxis: { title: opts.xLabel || '', type: opts.xType || 'linear', ...(opts.xaxis || {}) },
    yaxis: { title: opts.yLabel || '', type: opts.yType || 'linear', ...(opts.yaxis || {}) },
    ...(opts.yaxis2 ? { yaxis2: opts.yaxis2 } : {}),
    shapes: opts.shapes || [],
    annotations: opts.annotations || [],
  });
  if (opts.equalAxes) layout.yaxis.scaleanchor = 'x';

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
