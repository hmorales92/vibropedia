// ===== Plotly Wrapper with Dark Theme =====

import { t } from '../i18n/i18n.js';
import { convertAxisTitle } from './units.js';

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
  const trace = {
    x: tr.x,
    y: tr.y,
    type: 'scatter',
    mode,
    name: tr.name || '',
    showlegend: tr.showlegend !== false,
  };
  if (mode.includes('lines')) trace.line = { color, width: tr.width || 2, dash: tr.dash || 'solid' };
  if (mode.includes('markers')) trace.marker = { color, size: tr.size || 9, symbol: tr.symbol || 'circle' };
  if (tr.yaxis) trace.yaxis = tr.yaxis;
  if (tr.fill) { trace.fill = tr.fill; if (tr.fillcolor) trace.fillcolor = tr.fillcolor; }
  if (tr.opacity != null) trace.opacity = tr.opacity;
  if (tr.hovertemplate) trace.hovertemplate = tr.hovertemplate;
  if (tr.type === 'bar') { trace.type = 'bar'; delete trace.mode; trace.marker = { color }; }
  if (mode.includes('text')) trace.textfont = { color };
  if (tr.text) trace.text = tr.text;
  if (tr.textposition) trace.textposition = tr.textposition;
  PARAMETRIC.set(trace, parametric || !!tr.parametric);
  return trace;
}

// ===== Rendering: language, units, reference run, decimation =====
// Every chart goes through render(). It keeps the full-resolution SI data of
// the last drawing of each chart (for CSV export and for the reference run),
// adds the saved reference traces, converts axes to the selected unit system,
// translates the texts and finally reduces long traces before plotting.

const PARAMETRIC = new WeakMap();
const lastPlots = new Map();        // divId → { data, layout } as given (SI)
const references = new Map();       // scope → { plots: Map(divId → traces), params, time }
let scope = 'home';

const textOf = v => (v && typeof v === 'object' ? v.text : v);
const withText = (v, text) => (v && typeof v === 'object' ? { ...v, text } : text);
const clone = o => JSON.parse(JSON.stringify(o));

/** Tell the plotter which laboratory is on screen (called by the router). */
export function setPlotScope(name) {
  scope = name;
  lastPlots.clear();
}

/** Full-resolution data of the charts drawn on the current page. */
export function currentPlots() {
  return lastPlots;
}

function scaleArr(arr, f) {
  if (f === 1 || !Array.isArray(arr)) return arr;
  return arr.map(v => (Array.isArray(v) ? scaleArr(v, f) : (typeof v === 'number' ? v * f : v)));
}

/**
 * Translate and convert units of a figure. Axis titles that end with an SI
 * unit in parentheses, such as "x (m)", define the factor of that axis.
 */
export function localizeFigure(data, layout) {
  const L = clone(layout || {});
  const factors = {};
  for (const ax of ['xaxis', 'yaxis', 'yaxis2', 'xaxis2']) {
    if (!L[ax]) continue;
    const raw = textOf(L[ax].title);
    const { title, factor } = convertAxisTitle(t(raw));
    if (raw != null) L[ax].title = withText(L[ax].title, title);
    factors[ax] = factor;
    if (factor !== 1 && Array.isArray(L[ax].range) && L[ax].type !== 'log') L[ax].range = L[ax].range.map(v => v * factor);
    if (factor !== 1 && Array.isArray(L[ax].range) && L[ax].type === 'log') L[ax].range = L[ax].range.map(v => v + Math.log10(factor));
  }
  if (L.title) L.title = withText(L.title, t(textOf(L.title)));
  const axisKey = (ref, letter) => (ref && ref.length > 1 ? `${letter}axis${ref.slice(1)}` : `${letter}axis`);
  const D = data.map(tr => {
    const fx = factors[axisKey(tr.xaxis, 'x')] || 1;
    const fy = factors[axisKey(tr.yaxis, 'y')] || 1;
    const out = { ...tr, x: scaleArr(tr.x, fx), y: scaleArr(tr.y, fy) };
    if (out.name) out.name = t(out.name);
    if (typeof out.hovertemplate === 'string') out.hovertemplate = t(out.hovertemplate);
    if (Array.isArray(out.text)) out.text = out.text.map(v => (typeof v === 'string' ? t(v) : v));
    PARAMETRIC.set(out, PARAMETRIC.get(tr));
    return out;
  });
  for (const sh of L.shapes || []) {
    const fx = sh.xref && sh.xref !== 'paper' ? factors[axisKey(sh.xref, 'x')] || 1 : 1;
    const fy = sh.yref && sh.yref !== 'paper' ? factors[axisKey(sh.yref, 'y')] || 1 : 1;
    if (fx !== 1) { sh.x0 *= fx; sh.x1 *= fx; }
    if (fy !== 1) { sh.y0 *= fy; sh.y1 *= fy; }
  }
  for (const an of L.annotations || []) {
    if (typeof an.text === 'string') an.text = t(an.text);
    const fx = an.xref && an.xref !== 'paper' ? factors[axisKey(an.xref, 'x')] || 1 : (an.xref ? 1 : factors.xaxis || 1);
    const fy = an.yref && an.yref !== 'paper' ? factors[axisKey(an.yref, 'y')] || 1 : (an.yref ? 1 : factors.yaxis || 1);
    if (typeof an.x === 'number') an.x *= fx;
    if (typeof an.y === 'number') an.y *= fy;
  }
  return { data: D, layout: L };
}

function referenceTraces(divId) {
  const ref = references.get(scope);
  const traces = ref?.plots.get(divId);
  if (!traces) return [];
  return traces.map(tr => {
    const out = { ...tr, name: `${REF_PREFIX()}${tr.name || ''}`, showlegend: true, opacity: 0.55, hoverinfo: 'x+y+name' };
    if (out.line) out.line = { ...out.line, dash: 'dot', width: Math.max(1.5, (out.line.width || 2) - 0.5) };
    if (out.marker) out.marker = { ...out.marker, symbol: 'circle-open' };
    if (out.fill) out.fill = 'none';
    PARAMETRIC.set(out, PARAMETRIC.get(tr));
    return out;
  });
}

const REF_PREFIX = () => t('Ref · ');

function decimateTrace(tr) {
  const mode = tr.mode || 'lines';
  if ((tr.type && tr.type !== 'scatter') || !mode.includes('lines') || !Array.isArray(tr.x) || Array.isArray(tr.x[0])) return tr;
  const pts = PARAMETRIC.get(tr) ? thin(tr.x, tr.y) : decimate(tr.x, tr.y);
  return { ...tr, x: pts.x, y: pts.y };
}

function plotConfig(divId) {
  const csv = {
    name: 'csv',
    title: t('Descargar datos (CSV)'),
    icon: (typeof Plotly !== 'undefined' && Plotly.Icons && Plotly.Icons.disk) || undefined,
    click: () => downloadCsv(divId),
  };
  return {
    responsive: true,
    displaylogo: false,
    displayModeBar: 'hover',
    modeBarButtons: [['toImage', csv]],
    toImageButtonOptions: { format: 'png', filename: `vibropedia-${scope.replace(/\W+/g, '-')}-${divId}`, scale: 2 },
  };
}

function render(divId, data, layout) {
  lastPlots.set(divId, { data, layout });
  const all = [...data, ...referenceTraces(divId)];
  const fig = localizeFigure(all, layout);
  fig.layout.modebar = { bgcolor: 'rgba(0,0,0,0)', color: '#8888aa', activecolor: '#00d4ff' };
  const finalData = fig.data.map(decimateTrace);
  return Plotly.newPlot(divId, finalData, fig.layout, plotConfig(divId));
}

/** Draw a figure built by the caller (bars, histograms…) through the same pipeline. */
export function plotRaw(divId, data, layout) {
  return render(divId, data, layout);
}

/** Redraw every chart of the page (after saving or clearing the reference). */
export function redrawAll() {
  for (const [divId, { data, layout }] of [...lastPlots]) {
    if (document.getElementById(divId)) render(divId, data, layout);
    else lastPlots.delete(divId);
  }
}

/** Save the charts on screen as the reference run of this laboratory. */
export function saveReference(params = {}) {
  const plots = new Map();
  for (const [divId, { data }] of lastPlots) {
    plots.set(divId, data.filter(tr => tr.type !== 'heatmap').map(tr => {
      const c = clone(tr);
      PARAMETRIC.set(c, PARAMETRIC.get(tr));
      return c;
    }));
  }
  references.set(scope, { plots, params: { ...params }, time: Date.now() });
  redrawAll();
}

export function clearReference() {
  references.delete(scope);
  redrawAll();
}

export function getReference() {
  return references.get(scope) || null;
}

/** CSV text of one chart: two columns (x, y) per trace, in display units. */
export function plotCsv(divId) {
  const entry = lastPlots.get(divId);
  if (!entry) return '';
  const fig = localizeFigure([...entry.data, ...referenceTraces(divId)], entry.layout);
  const xT = textOf(fig.layout.xaxis?.title) || 'x';
  const yT = textOf(fig.layout.yaxis?.title) || 'y';
  const cols = [];
  fig.data.forEach((tr, i) => {
    if (!Array.isArray(tr.x) || !Array.isArray(tr.y) || Array.isArray(tr.x[0])) return;
    const name = tr.name || `${t('Traza')} ${i + 1}`;
    const yTitle = tr.yaxis === 'y2' ? textOf(fig.layout.yaxis2?.title) || 'y2' : yT;
    cols.push({ head: `${name} · ${xT}`, v: tr.x }, { head: `${name} · ${yTitle}`, v: tr.y });
  });
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const n = Math.max(0, ...cols.map(c => c.v.length));
  const rows = [cols.map(c => q(c.head)).join(',')];
  for (let r = 0; r < n; r++) {
    rows.push(cols.map(c => {
      const v = c.v[r];
      return v === undefined || v === null ? '' : (typeof v === 'number' ? String(v) : q(v));
    }).join(','));
  }
  return rows.join('\r\n');
}

/** Save a text as a file (works from file:// too). */
export function downloadText(filename, text, type = 'text/csv') {
  const blob = new Blob(['\ufeff' + text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(divId) {
  downloadText(`vibropedia-${scope.replace(/\W+/g, '-')}-${divId}.csv`, plotCsv(divId));
}

/** Download a chart as PNG. */
export function downloadPng(divId) {
  const el = document.getElementById(divId);
  if (!el || typeof Plotly === 'undefined' || !Plotly.downloadImage) return;
  Plotly.downloadImage(el, { format: 'png', scale: 2, filename: `vibropedia-${scope.replace(/\W+/g, '-')}-${divId}` });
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

  render(divId, data, layout);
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
    x,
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

  PARAMETRIC.set(data[0], true);

  const layout = mergeLayout({
    title: { text: title, font: { size: 14 } },
    xaxis: { title: 'x (m)' },
    // No scaleanchor: x and x' have different units, a 1:1 aspect squashes the plot.
    yaxis: { title: "x' (m/s)" },
  });

  render(divId, data, layout);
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

  render(divId, data, layout);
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

  render(divId, data, layout);
}

/**
 * Purge a Plotly chart.
 * @param {string} divId
 */
export function purge(divId) {
  const el = document.getElementById(divId);
  if (el) Plotly.purge(el);
}
