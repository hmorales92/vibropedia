// ===== Simulador: Muestreo, aliasing y FFT =====
// Una señal analógica de dos tonos más ruido se muestrea a fs con N muestras.
// Se ve el aliasing (tonos por encima de fs/2 reaparecen plegados), la
// resolución Δf = fs/N, la fuga espectral y el efecto de la ventana.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { amplitudeSpectrum, averagedSpectrum, aliasFrequency, windowArray, windowStats, rng, gaussian, peakIn, fft } from '../../engine/signal.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'time', label: 'Señal y muestras' },
  { id: 'spec', label: 'Espectro' },
  { id: 'window', label: 'Ventana' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Muestreo, aliasing y FFT',
    subtitle: 'Cómo un analizador convierte una señal en espectro: frecuencia de muestreo, resolución, fuga y ventanas',
    equation: 'Δf = fs/N &nbsp;&nbsp; T = N/fs &nbsp;&nbsp; f<sub>Nyquist</sub> = fs/2 &nbsp;&nbsp; f<sub>alias</sub> = |f − k·fs|',
    tabs: TABS,
    note: 'Señal sintética: x(t) = A₁cos(2πf₁t) + A₂cos(2πf₂t) + ruido. El analizador simulado no tiene filtro antialias, para que el plegado se vea.',
  });
  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-f1', label: 'Frecuencia del tono 1 (f₁)', min: 5, max: 2000, value: 120, step: 1, unit: 'Hz', onChange: live }));
  g.appendChild(createSlider({ id: 'p-f2', label: 'Frecuencia del tono 2 (f₂)', min: 5, max: 2000, value: 150, step: 1, unit: 'Hz', onChange: live }));
  g.appendChild(createSlider({ id: 'p-a2', label: 'Amplitud del tono 2 (A₂, con A₁ = 1)', min: 0, max: 1, value: 0.01, step: 0.005, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-fs', label: 'Frecuencia de muestreo (fs)', min: 100, max: 4000, value: 1024, step: 4, unit: 'Hz', onChange: live }));
  g.appendChild(createSelect({ id: 'p-n', label: 'Muestras por registro (N)', value: '1024', onChange: live,
    options: [256, 512, 1024, 2048, 4096, 8192].map(v => ({ value: String(v), text: `${v} (${v / 2.56} líneas útiles)` })) }));
  g.appendChild(createSelect({ id: 'p-win', label: 'Ventana', value: 'hann', onChange: live,
    options: [{ value: 'rect', text: 'Rectangular (uniforme)' }, { value: 'hann', text: 'Hanning' }, { value: 'flattop', text: 'Flat top' }] }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido (RMS, relativo a A₁)', min: 0, max: 0.5, value: 0.002, step: 0.001, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-avg', label: 'Promedios', min: 1, max: 32, value: 1, step: 1, unit: '', onChange: live }));
  g.appendChild(createSelect({ id: 'p-scale', label: 'Escala del espectro', value: 'log', onChange: live,
    options: [{ value: 'log', text: 'Logarítmica' }, { value: 'lin', text: 'Lineal' }] }));
  page.actions.appendChild(createActions(simulate, () => { container.querySelectorAll('input[type=range]').forEach(s => { s.value = s.defaultValue; s.dispatchEvent(new Event('input')); }); }));
  page.onTab(() => simulate());

  function record(f1, f2, a2, fs, n, noise, seed) {
    const gauss = gaussian(rng(seed));
    const ph1 = 0.3, ph2 = 1.1;
    return Float64Array.from({ length: n }, (_, i) => {
      const t = i / fs;
      return Math.cos(2 * Math.PI * f1 * t + ph1) + a2 * Math.cos(2 * Math.PI * f2 * t + ph2) + noise * gauss();
    });
  }

  function simulate() {
    const f1 = getValue('p-f1'), f2 = getValue('p-f2'), a2 = getValue('p-a2');
    const fs = getValue('p-fs'), n = Number(getSelect('p-n')) || 1024;
    const win = getSelect('p-win') || 'hann', noise = getValue('p-noise');
    const avg = Math.max(1, Math.round(getValue('p-avg')));
    const df = fs / n, nyq = fs / 2;
    const al1 = aliasFrequency(f1, fs), al2 = aliasFrequency(f2, fs);
    const ws = windowStats(win, n);
    const recs = Array.from({ length: avg }, (_, k) => record(f1, f2, a2, fs, n, noise, 11 + k));
    const spec = avg > 1 ? averagedSpectrum(recs, fs, win) : amplitudeSpectrum(recs[0], fs, win);
    const pk1 = peakIn(spec.f, spec.amp, al1 - 3 * df, al1 + 3 * df);
    const bins = f1 / df;
    const offBin = Math.abs(bins - Math.round(bins));
    const sep = Math.abs(al1 - al2) / df;

    let info = '';
    info += chip('Δf =', `${fmtNum(df, 4)} Hz`);
    info += chip('Tiempo de registro T =', `${fmtNum(n / fs, 4)} s`);
    info += chip('f Nyquist =', `${fmtNum(nyq, 4)} Hz`);
    info += chip('f₁ aparece en', `${fmtNum(al1, 4)} Hz`);
    info += chip('Amplitud leída de f₁ =', `${pk1 ? fmtNum(pk1.amp, 4) : '—'} (real 1)`);
    info += chip('Ancho de banda de ruido (ENBW) =', `${fmtNum(ws.enbw, 3)} líneas`);
    info += f1 > nyq || f2 > nyq ? badge('Aliasing: hay tonos por encima de fs/2', 'warn')
      : offBin > 0.25 && win === 'rect' ? badge('Fuga: f₁ cae entre dos líneas', 'warn')
        : badge('Muestreo correcto', 'ok');
    if (sep < 3 && a2 > 0) info += badge('Los dos tonos están a menos de 3 líneas', 'warn');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'time') {
      // a short stretch: about 6 periods of the slower visible tone
      const span = Math.min(n / fs, 8 / Math.max(Math.min(f1, f2, al1 || f1), 1));
      const nA = 1500;
      const ta = [], xa = [];
      for (let i = 0; i < nA; i++) {
        const t = span * i / (nA - 1);
        ta.push(t * 1000);
        xa.push(Math.cos(2 * Math.PI * f1 * t + 0.3) + a2 * Math.cos(2 * Math.PI * f2 * t + 1.1));
      }
      const ts = [], xs = [];
      for (let i = 0; i / fs <= span && i < n; i++) { ts.push(1000 * i / fs); xs.push(recs[0][i]); }
      // what the samples "look like": the alias sine through the samples
      const tl = [], xl = [];
      if (f1 > nyq) {
        for (let i = 0; i < nA; i++) {
          const t = span * i / (nA - 1);
          const k = Math.round(f1 / fs);
          const sgn = f1 - k * fs >= 0 ? 1 : -1;
          tl.push(t * 1000);
          xl.push(Math.cos(2 * Math.PI * al1 * t + sgn * 0.3));
        }
      }
      const traces = [
        { x: ta, y: xa, name: 'Señal analógica', color: '#00d4ff', width: 1.5 },
        { x: ts, y: xs, name: 'Muestras', mode: 'markers', color: '#ff6b35', size: 6 },
      ];
      if (tl.length) traces.push({ x: tl, y: xl, name: `Lo que reconstruye el analizador (${fmtNum(al1, 4)} Hz)`, color: '#ffd740', dash: 'dot', width: 1.5 });
      plotGeneric('plot-time', traces, { title: 'Señal y muestras (primer registro)', xLabel: 'Tiempo (ms)', yLabel: 'x' });
    } else if (tab === 'spec') {
      const log = getSelect('p-scale') !== 'lin';
      const amp = log ? spec.amp.map(a => Math.max(a, 1e-7)) : spec.amp;
      const shapes = [{ type: 'line', x0: nyq, x1: nyq, yref: 'paper', y0: 0, y1: 1, line: { color: '#ff5252', dash: 'dash', width: 1 } }];
      plotGeneric('plot-spec', [
        { x: spec.f, y: amp, name: avg > 1 ? `Espectro (${avg} promedios)` : 'Espectro', color: '#00e676', width: 1.5 },
        { x: [al1, al2], y: [1, Math.max(a2, log ? 1e-7 : 0)], name: 'Valor real (en su frecuencia aparente)', mode: 'markers', color: '#ffd740', size: 8, symbol: 'diamond' },
      ], {
        title: `Espectro de amplitud, ventana ${win}`, xLabel: 'Frecuencia (Hz)', yLabel: 'Amplitud (0-pk)',
        yType: log ? 'log' : 'linear', shapes,
        annotations: [{ x: nyq, yref: 'paper', y: 1, text: 'fs/2', showarrow: false, font: { color: '#ff5252', size: 11 }, xanchor: 'right' }],
      });
    } else {
      const w = windowArray(win, n);
      const x = Array.from(w, (_, i) => i / fs * 1000);
      // spectral shape of the window: zero padded FFT, in dB, around a line
      const M = 64 * 64;
      const re = new Float64Array(M), im = new Float64Array(M);
      const wl = windowArray(win, 64);
      wl.forEach((v, i) => { re[i] = v; });
      fft(re, im);
      const s0 = Math.hypot(re[0], im[0]);
      const bx = [], by = [];
      for (let k = -M / 8; k <= M / 8; k++) {
        const idx = (k + M) % M;
        bx.push(k / 64);
        by.push(20 * Math.log10(Math.max(Math.hypot(re[idx], im[idx]) / s0, 1e-8)));
      }
      plotGeneric('plot-window', [
        { x: bx, y: by, name: 'Respuesta de la ventana (dB)', color: '#b388ff' },
      ], {
        title: `Forma espectral de la ventana ${win} (lóbulo principal y laterales)`,
        xLabel: 'Desplazamiento respecto a la línea (líneas)', yLabel: 'Nivel (dB)',
        yaxis: { range: [-120, 5] },
        annotations: [{ xref: 'paper', yref: 'paper', x: 0.02, y: 0.98, showarrow: false, align: 'left',
          text: `Ganancia coherente ${fmtNum(ws.coherentGain, 3)} · ENBW ${fmtNum(ws.enbw, 3)} líneas · ${x.length} muestras`, font: { size: 11, color: '#aaa' } }],
      });
    }
  }

  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
