// ===== Simulador: Fallas en rodamientos y análisis de envolvente =====
// Cada vez que un elemento rodante pasa por un defecto se produce un impacto
// que excita una resonancia de la estructura (kHz). En el espectro normal
// casi no se ve; en el espectro de la envolvente aparecen la frecuencia de
// falla y sus armónicos (y bandas laterales a 1X en la pista interior).

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { amplitudeSpectrum, envelope, rng, gaussian, rms, peakIn } from '../../engine/signal.js';
import { bearingFrequencies } from '../../engine/machine.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const FS = 20480, N = 16384;
// SKF 6205: the bearing of the Case Western Reserve University data set
const GEOM = { n: 9, d: 0.3126, D: 1.537, phiDeg: 0 };

const TABS = [
  { id: 'wave', label: 'Forma de onda' },
  { id: 'spec', label: 'Espectro' },
  { id: 'env', label: 'Espectro de envolvente' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Fallas en rodamientos',
    subtitle: 'Frecuencias de defecto (BPFO, BPFI, BSF, FTF), impactos que excitan una resonancia y demodulación por envolvente',
    equation: 'BPFO = (N·f<sub>r</sub>/2)(1 − d/D·cos φ) &nbsp; BPFI = (N·f<sub>r</sub>/2)(1 + d/D·cos φ) &nbsp; FTF = (f<sub>r</sub>/2)(1 − d/D·cos φ)',
    tabs: TABS,
    note: 'Rodamiento 6205 (9 bolas, d = 7.94 mm, D = 39.04 mm), el del banco de datos de Case Western. Acelerómetro en la caja; aceleración en g. Impactos y resonancia sintéticos con amplitudes didácticas.',
  });
  const live = debounced(simulate, 100);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-defect', label: 'Defecto', value: 'outer', onChange: live, options: [
    { value: 'none', text: 'Rodamiento sano' }, { value: 'outer', text: 'Pista exterior (BPFO)' },
    { value: 'inner', text: 'Pista interior (BPFI)' }, { value: 'ball', text: 'Elemento rodante (BSF)' },
    { value: 'cage', text: 'Jaula (FTF)' }] }));
  g.appendChild(createSelect({ id: 'p-band', label: 'Banda del filtro de envolvente', value: 'res', onChange: live, options: [
    { value: 'res', text: 'Alrededor de la resonancia' }, { value: 'low', text: '0 a 1 kHz (mala elección)' }, { value: 'wide', text: 'Toda la banda' }] }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad del eje', min: 300, max: 6000, value: 1797, step: 1, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-sev', label: 'Tamaño del defecto (severidad)', min: 0, max: 1, value: 0.4, step: 0.05, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-fres', label: 'Resonancia de la estructura', min: 1500, max: 7000, value: 3500, step: 50, unit: 'Hz', onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido de fondo (g RMS)', min: 0, max: 1, value: 0.15, step: 0.01, unit: '', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function signal(defect, fr, sev, fres, noise, bf) {
    const rand = rng(5), gauss = gaussian(rng(9));
    const x = new Float64Array(N);
    // 1X and 2X from residual unbalance and misalignment
    for (let i = 0; i < N; i++) {
      const t = i / FS;
      x[i] = 0.08 * Math.cos(2 * Math.PI * fr * t + 0.4) + 0.03 * Math.cos(4 * Math.PI * fr * t + 1.0) + noise * gauss();
    }
    if (defect === 'none' || sev === 0) return x;
    const rate = { outer: bf.bpfo, inner: bf.bpfi, ball: 2 * bf.bsf, cage: bf.ftf }[defect];
    const zeta = 0.06, wr = 2 * Math.PI * fres, wd = wr * Math.sqrt(1 - zeta * zeta);
    const ringLen = Math.min(N, Math.ceil(6 / (zeta * wr) * FS));
    let t = 0.002;
    while (t < N / FS) {
      // load-zone and cage modulation
      let a = sev * 2.5;
      if (defect === 'inner') a *= 0.55 + 0.45 * Math.cos(2 * Math.PI * fr * t);
      if (defect === 'ball') a *= 0.6 + 0.4 * Math.cos(2 * Math.PI * bf.ftf * t);
      if (defect === 'cage') a *= 3; // a damaged cage lets the elements knock once per cage turn (didactic)
      const i0 = Math.round(t * FS);
      for (let k = 0; k < ringLen && i0 + k < N; k++) {
        const tk = k / FS;
        x[i0 + k] += a * Math.exp(-zeta * wr * tk) * Math.sin(wd * tk);
      }
      // 1–2 % random slip of the rolling elements
      t += (1 / rate) * (1 + 0.015 * (rand() * 2 - 1));
    }
    if (defect === 'cage') {
      for (let i = 0; i < N; i++) x[i] += sev * 0.06 * Math.cos(2 * Math.PI * bf.ftf * i / FS);
    }
    return x;
  }

  function kurtosis(x) {
    let m = 0;
    for (const v of x) m += v;
    m /= x.length;
    let s2 = 0, s4 = 0;
    for (const v of x) { const d = v - m; s2 += d * d; s4 += d ** 4; }
    s2 /= x.length; s4 /= x.length;
    return s4 / (s2 * s2);
  }

  function simulate() {
    const defect = getSelect('p-defect') || 'outer', band = getSelect('p-band') || 'res';
    const rpm = getValue('p-rpm'), sev = getValue('p-sev'), fres = getValue('p-fres'), noise = getValue('p-noise');
    const fr = rpm / 60;
    const bf = bearingFrequencies(GEOM, fr);
    const x = signal(defect, fr, sev, fres, noise, bf);
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    const r = rms(x), kurt = kurtosis(x);
    const [f1, f2] = band === 'res' ? [fres - 800, fres + 800] : band === 'low' ? [0, 1000] : [0, FS / 2];
    const env = envelope(x, FS, f1, f2);
    let mean = 0;
    for (const v of env) mean += v;
    mean /= env.length;
    const es = amplitudeSpectrum(env.map(v => v - mean), FS, 'hann');
    const target = { outer: bf.bpfo, inner: bf.bpfi, ball: 2 * bf.bsf, cage: bf.ftf, none: bf.bpfo }[defect];
    const df = FS / N;
    const hit = peakIn(es.f, es.amp, target - 3 * df, target + 3 * df);
    // noise floor: median of the envelope spectrum around the defect frequency
    const around = es.amp.filter((_, i) => es.f[i] > 2 && es.f[i] < 5.5 * Math.max(bf.bpfi, 2 * bf.bsf)).sort((a, b) => a - b);
    const floor = around[Math.floor(around.length / 2)] || 0;
    const detected = defect !== 'none' && hit && hit.amp > 6 * floor;

    let info = '';
    info += chip('BPFO =', `${fmtNum(bf.bpfo, 4)} Hz (${fmtNum(bf.bpfo / fr, 4)}×)`);
    info += chip('BPFI =', `${fmtNum(bf.bpfi, 4)} Hz (${fmtNum(bf.bpfi / fr, 4)}×)`);
    info += chip('BSF =', `${fmtNum(bf.bsf, 4)} Hz (2·BSF ${fmtNum(2 * bf.bsf, 4)} Hz)`);
    info += chip('FTF =', `${fmtNum(bf.ftf, 4)} Hz (${fmtNum(bf.ftf / fr, 4)}×)`);
    info += chip('RMS =', `${fmtNum(r, 3)} g`);
    info += chip('Factor de cresta =', fmtNum(peak / r, 3));
    info += chip('Curtosis =', fmtNum(kurt, 3));
    info += defect === 'none' ? badge('Sin defecto: la envolvente solo muestra ruido y 1X', 'ok')
      : detected ? badge(`Defecto visible en la envolvente a ${fmtNum(hit.f, 4)} Hz`, 'warn')
        : badge('El defecto no se distingue: prueba otra banda o más severidad', 'case');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    const cursors = (fBase, n, color) => Array.from({ length: n }, (_, k) => ({
      type: 'line', x0: (k + 1) * fBase, x1: (k + 1) * fBase, yref: 'paper', y0: 0, y1: 1, line: { color, width: 1, dash: 'dot' } }));
    if (tab === 'wave') {
      const nShow = Math.round(0.1 * FS);
      plotGeneric('plot-wave', [{ x: Array.from({ length: nShow }, (_, i) => 1000 * i / FS), y: Array.from(x.slice(0, nShow)), name: 'Aceleración', color: '#00d4ff', width: 1 }],
        { title: 'Forma de onda (primeros 100 ms)', xLabel: 'Tiempo (ms)', yLabel: 'Aceleración (g)' });
    } else if (tab === 'spec') {
      const s = amplitudeSpectrum(x, FS, 'hann');
      plotGeneric('plot-spec', [{ x: s.f, y: s.amp, name: 'Espectro', color: '#00e676', width: 1 }], {
        title: 'Espectro de aceleración', xLabel: 'Frecuencia (Hz)', yLabel: 'Aceleración (g pk)',
        shapes: [{ type: 'rect', x0: f1, x1: f2, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(255,215,64,0.08)', line: { width: 0 } }],
        annotations: [{ x: (f1 + Math.min(f2, FS / 2)) / 2, yref: 'paper', y: 1, text: 'Banda de la envolvente', showarrow: false, font: { color: '#ffd740', size: 11 } }],
      });
    } else {
      const fMax = Math.min(FS / 2, 5.5 * Math.max(bf.bpfi, 2 * bf.bsf));
      const lim = es.f.findIndex(f => f > fMax);
      const shapes = defect === 'none' ? [] : cursors(target, 5, '#ff6b35');
      if (defect === 'inner') for (const s of [-1, 1]) shapes.push(...cursors(target, 3, '#ffd740').map(c => ({ ...c, x0: c.x0 + s * fr, x1: c.x1 + s * fr })));
      plotGeneric('plot-env', [{ x: es.f.slice(0, lim), y: es.amp.slice(0, lim), name: 'Envolvente', color: '#b388ff', width: 1.2 }], {
        title: `Espectro de la envolvente (filtro ${fmtNum(f1, 4)} a ${fmtNum(Math.min(f2, FS / 2), 4)} Hz)`,
        xLabel: 'Frecuencia (Hz)', yLabel: 'Envolvente (g pk)', shapes,
        annotations: defect === 'none' ? [] : [{ x: target, yref: 'paper', y: 1, text: { outer: 'BPFO', inner: 'BPFI', ball: '2·BSF', cage: 'FTF' }[defect], showarrow: false, font: { color: '#ff6b35', size: 11 }, xanchor: 'left' }],
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
