// ===== Simulador: Prueba de impacto con martillo (FRF y coherencia) =====
// Estructura de tres masas en cadena (empotrada-libre) con amortiguamiento
// modal. Cada golpe es un medio seno de duración τ (la punta del martillo).
// Se promedian varios golpes y se calcula el estimador H1 = G_fx/G_ff y la
// coherencia γ² = |G_fx|²/(G_ff·G_xx), como hace un analizador de dos canales.

import { createSlider, createSelect, createCheck, createActions, getValue, getSelect, getCheck } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { chainModel, receptance, impactTest, halfSineFirstZero } from '../../engine/modaltest.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'time', label: 'Golpe y respuesta' },
  { id: 'force', label: 'Espectro de la fuerza' },
  { id: 'frf', label: 'FRF (H1)' },
  { id: 'coh', label: 'Coherencia' },
];
const FS = 1024;
const MASS = 10, STIFF = 1e6;
const TIPS = {
  steel: { text: 'Acero (τ = 0.4 ms)', tau: 0.4e-3 },
  plastic: { text: 'Plástico (τ = 1.5 ms)', tau: 1.5e-3 },
  rubber: { text: 'Caucho (τ = 6 ms)', tau: 6e-3 },
  soft: { text: 'Caucho blando (τ = 15 ms)', tau: 15e-3 },
};
const DOF = ['Masa 1 (junto al empotramiento)', 'Masa 2', 'Masa 3 (extremo libre)'];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Prueba de impacto: FRF, coherencia y elección de la punta',
    subtitle: 'Golpe de martillo instrumentado, promedios, estimador H1, coherencia, doble golpe y ventana exponencial',
    equation: 'H₁(f) = G<sub>fx</sub>/G<sub>ff</sub> &nbsp;&nbsp; γ² = |G<sub>fx</sub>|²/(G<sub>ff</sub>·G<sub>xx</sub>) &nbsp;&nbsp; primer cero del golpe: f = 1.5/τ',
    tabs: TABS,
    note: 'Estructura didáctica de tres masas de 10 kg y resortes de 1 MN/m (empotrada en un extremo). Muestreo a 1024 Hz. La curva punteada de la FRF es la exacta del modelo; el ruido se suma a la respuesta medida.',
  });
  const live = debounced(simulate, 120);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-tip', label: 'Punta del martillo', value: 'plastic', onChange: live,
    options: Object.entries(TIPS).map(([value, t]) => ({ value, text: t.text })) }));
  g.appendChild(createSelect({ id: 'p-hit', label: 'Punto de golpe', value: '2', onChange: live,
    options: DOF.map((text, i) => ({ value: String(i), text })) }));
  g.appendChild(createSelect({ id: 'p-resp', label: 'Punto de respuesta (acelerómetro)', value: '2', onChange: live,
    options: DOF.map((text, i) => ({ value: String(i), text })) }));
  g.appendChild(createSelect({ id: 'p-len', label: 'Duración del registro', value: '8', onChange: live,
    options: [{ value: '1', text: '1 s (Δf = 1 Hz)' }, { value: '2', text: '2 s (Δf = 0.5 Hz)' }, { value: '8', text: '8 s (Δf = 0.125 Hz)' }] }));
  g.appendChild(createSlider({ id: 'p-avg', label: 'Golpes promediados', min: 1, max: 10, value: 5, step: 1, onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido en la respuesta', min: 0, max: 10, value: 0.5, step: 0.5, unit: '%', onChange: live }));
  g.appendChild(createSlider({ id: 'p-zeta', label: 'Amortiguamiento modal ζ', min: 0.2, max: 5, value: 2, step: 0.1, unit: '%', onChange: live }));
  g.appendChild(createCheck({ id: 'p-double', label: 'Doble golpe (rebote del martillo)', onChange: live }));
  g.appendChild(createCheck({ id: 'p-expw', label: 'Ventana exponencial en la respuesta', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const tau = TIPS[getSelect('p-tip')].tau;
    const i = Number(getSelect('p-hit')), j = Number(getSelect('p-resp'));
    const T = Number(getSelect('p-len'));
    const n = FS * T;
    const zeta = getValue('p-zeta') / 100;
    const expw = getCheck('p-expw');
    const model = chainModel(3, MASS, STIFF, zeta);
    const r = impactTest(model, {
      i, j, fs: FS, n, tau, F: 500, averages: getValue('p-avg'),
      noiseX: getValue('p-noise') / 100, noiseF: 0.002,
      doubleHit: getCheck('p-double'), expWindow: expw ? T / 4 : 0,
    });
    const fn = model.modes.map(m => m.w / (2 * Math.PI));
    // usable band of the tip: −10 dB of the half-sine spectrum
    // |F(f)| ∝ |cos(πfτ)|/|1 − (2fτ)²|, normalised to 1 at f = 0
    const g0 = r.Gff[1];
    const pulse = f => { const u = 2 * f * tau; return Math.abs(u - 1) < 1e-9 ? Math.PI / 4 : Math.abs(Math.cos(Math.PI * f * tau) / (1 - u * u)); };
    let f10 = null;
    for (let f = 0.5; f < FS / 2; f += 0.5) if (pulse(f) < Math.sqrt(0.1)) { f10 = f; break; }
    // measured peaks of |H1| near each natural frequency
    const df = FS / n;
    const peaks = fn.map(f => {
      const lo = Math.max(1, Math.floor(0.9 * f / df)), hi = Math.min(r.f.length - 1, Math.ceil(1.1 * f / df));
      let bi = lo;
      for (let k = lo; k <= hi; k++) if (r.H1[k] > r.H1[bi]) bi = k;
      const ex = receptance(model, i, j, 2 * Math.PI * r.f[bi]);
      return { f: r.f[bi], h: r.H1[bi], exact: Math.hypot(ex.re, ex.im), coh: r.coh[bi] };
    });
    const visible = peaks.filter(p => p.exact > 1e-12);
    const cohMin = Math.min(...visible.map(p => p.coh));
    const err1 = 100 * (visible[0].h / visible[0].exact - 1);
    const decay = 1 / (zeta * 2 * Math.PI * fn[0]); // time constant of mode 1

    let info = '';
    info += chip('Naturales exactas =', fn.map(f => `${fmtNum(f, 4)} Hz`).join(', '));
    info += chip('Picos medidos de |H1| =', visible.map(p => `${fmtNum(p.f, 4)} Hz`).join(', '));
    info += chip('Error de amplitud del pico 1 =', `${fmtNum(err1, 3)} %`);
    info += chip('Banda útil de la punta (−10 dB) =', f10 ? `${fmtNum(f10, 3)} Hz` : `> ${FS / 2} Hz`);
    info += chip('Primer cero del golpe 1.5/τ =', `${fmtNum(halfSineFirstZero(tau), 3)} Hz`);
    info += chip('Coherencia en los picos =', visible.map(p => fmtNum(p.coh, 3)).join(', '));
    if (expw) info += chip('Amortiguamiento que añade la ventana en el modo 1 =', `${fmtNum(100 / (2 * Math.PI * fn[0] * T / 4), 3)} %`);
    if (f10 && f10 < 1.2 * fn[2]) info += badge('La punta es demasiado blanda: no excita el modo 3', 'warn');
    if (getCheck('p-double')) info += badge('Doble golpe: el espectro de la fuerza tiene huecos; en campo ese golpe se descarta', 'warn');
    if (getValue('p-avg') === 1) info += badge('Con un solo golpe la coherencia vale 1 y no dice nada', 'case');
    else if (cohMin < 0.9) info += badge('Coherencia baja en algún pico: revisar ruido o doble golpe', 'warn');
    const leak = !expw && decay * 4 > T;
    if (leak) info += badge('La respuesta no se apaga dentro del registro: fuga espectral', 'warn');
    if (!leak && Math.abs(err1) < 5 && cohMin > 0.95) info += badge('Medición confiable', 'ok');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'time') {
      const nShow = Math.min(n, Math.round(FS * Math.min(T, 1.5)));
      const t = Array.from({ length: nShow }, (_, k) => k / FS);
      plotGeneric('plot-time', [
        { x: t, y: Array.from(r.last.force.slice(0, nShow)), name: 'Fuerza (N)', color: '#ffd740' },
        { x: t, y: Array.from(r.last.response.slice(0, nShow), v => v * 1e6), name: 'Desplazamiento (µm)', color: '#00d4ff', yaxis: 'y2' },
      ], {
        title: 'Último golpe: fuerza y respuesta', xLabel: 'Tiempo (s)', yLabel: 'Fuerza (N)',
        yaxis2: { title: 'Desplazamiento (µm)', overlaying: 'y', side: 'right', showgrid: false },
      });
    } else if (tab === 'force') {
      const db = r.Gff.map(v => 10 * Math.log10(Math.max(v / g0, 1e-6)));
      plotGeneric('plot-force', [
        { x: r.f.slice(1), y: db.slice(1), name: 'Autoespectro de la fuerza', color: '#ffd740' },
      ], {
        title: 'Espectro de la fuerza (0 dB = nivel a baja frecuencia)', xLabel: 'Frecuencia (Hz)', yLabel: 'Nivel (dB)',
        yaxis: { range: [-40, 5] },
        shapes: [
          { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: -10, y1: -10, line: { color: '#ff5252', dash: 'dot', width: 1 } },
          ...fn.map(f => ({ type: 'line', x0: f, x1: f, yref: 'paper', y0: 0, y1: 1, line: { color: '#00d4ff', dash: 'dot', width: 1 } })),
        ],
      });
    } else if (tab === 'frf') {
      const keep = r.f.map((f, k) => (f > 0 && f <= 150 ? k : -1)).filter(k => k >= 0);
      const exact = keep.map(k => { const e = receptance(model, i, j, 2 * Math.PI * r.f[k]); return Math.hypot(e.re, e.im); });
      const phase = keep.map(k => Math.atan2(r.H1im[k], r.H1re[k]) * 180 / Math.PI);
      plotGeneric('plot-frf', [
        { x: keep.map(k => r.f[k]), y: keep.map(k => r.H1[k]), name: '|H1| medida', color: '#00d4ff' },
        { x: keep.map(k => r.f[k]), y: exact, name: 'Exacta del modelo', color: '#ffffff', dash: 'dot', width: 1.2 },
        { x: keep.map(k => r.f[k]), y: phase, name: 'Fase de H1 (°)', color: '#ff6b35', yaxis: 'y2', width: 1 },
      ], {
        title: `Receptancia H${j + 1}${i + 1} (respuesta en ${j + 1}, golpe en ${i + 1})`, xLabel: 'Frecuencia (Hz)', yLabel: 'Receptancia (m/N)', yType: 'log',
        yaxis2: { title: 'Fase (°)', overlaying: 'y', side: 'right', range: [-180, 180], showgrid: false },
      });
    } else {
      const keep = r.f.map((f, k) => (f > 0 && f <= 150 ? k : -1)).filter(k => k >= 0);
      plotGeneric('plot-coh', [
        { x: keep.map(k => r.f[k]), y: keep.map(k => r.coh[k]), name: 'Coherencia γ²', color: '#00e676' },
      ], {
        title: 'Coherencia ordinaria', xLabel: 'Frecuencia (Hz)', yLabel: 'γ²', yaxis: { range: [0, 1.05] },
        shapes: fn.map(f => ({ type: 'line', x0: f, x1: f, yref: 'paper', y0: 0, y1: 1, line: { color: '#00d4ff', dash: 'dot', width: 1 } })),
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
