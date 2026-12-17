// ===== Simulador: Desplazamiento, velocidad y aceleración =====
// Para una vibración senoidal x = X·sin(ωt): v = ωX, a = ω²X. La misma
// vibración se ve distinta según qué magnitud mida el sensor: el
// desplazamiento resalta las bajas frecuencias y la aceleración las altas.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { fmtDisp, fmtVel, fmtAcc, ampAxis, fmtNum, G } from '../../ui/units.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';

const TABS = [
  { id: 'freq', label: 'Contra frecuencia' },
  { id: 'wave', label: 'Formas de onda' },
  { id: 'machine', label: 'Espectro de una máquina' },
];

// A didactic machine: 1X unbalance, 2X, a gear mesh and a bearing resonance,
// all given as velocity (mm/s RMS) at their frequency.
const MACHINE = [
  { f: 1, v: 3.0, name: '1X' },
  { f: 2, v: 1.0, name: '2X' },
  { f: 3, v: 0.4, name: '3X' },
  { f: 27, v: 0.8, name: 'Engranaje (27X)' },
  { f: 54, v: 0.3, name: '2×GMF' },
  { f: 115, v: 0.25, name: 'Resonancia de rodamiento' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Desplazamiento, velocidad y aceleración',
    subtitle: 'Qué magnitud medir según la frecuencia, y cómo convertir entre ellas y entre pico, pico a pico y RMS',
    equation: 'v = 2πf·x &nbsp;&nbsp; a = (2πf)²·x &nbsp;&nbsp; pp = 2·pk &nbsp;&nbsp; RMS = pk/√2 (seno)',
    tabs: TABS,
    note: 'Convenciones usuales: SI µm pp, mm/s RMS, m/s² pk. Imperial: mil pp, in/s pk, g pk. Cambia el sistema con el botón SI/Imp de la barra superior.',
  });
  const live = debounced(simulate, 80);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-qty', label: 'Magnitud que se mantiene fija', value: 'vel', onChange: live, options: [
    { value: 'disp', text: 'Desplazamiento (µm pp)' }, { value: 'vel', text: 'Velocidad (mm/s RMS)' }, { value: 'acc', text: 'Aceleración (m/s² pk)' }] }));
  g.appendChild(createSlider({ id: 'p-amp', label: 'Valor de la magnitud fija (en su unidad)', min: 0.1, max: 100, value: 4.5, step: 0.1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-f', label: 'Frecuencia de la vibración', min: 1, max: 5000, value: 60, step: 1, unit: 'Hz', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de la máquina (pestaña 3)', min: 600, max: 12000, value: 3600, step: 60, unit: 'RPM', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  // peak displacement (m) of the fixed quantity at frequency f
  function dispPk(qty, val, f) {
    const w = 2 * Math.PI * f;
    if (qty === 'disp') return val * 1e-6 / 2;
    if (qty === 'vel') return val * 1e-3 * Math.SQRT2 / w;
    return val / (w * w);
  }

  function simulate() {
    const qty = getSelect('p-qty') || 'vel', val = getValue('p-amp'), f = getValue('p-f');
    const d = dispPk(qty, val, f), w = 2 * Math.PI * f;
    const v = w * d, a = w * w * d;
    let info = '';
    info += chip('Desplazamiento =', fmtDisp(d));
    info += chip('Velocidad =', fmtVel(v));
    info += chip('Velocidad pico =', `${fmtNum(v * 1e3, 3)} mm/s pk`);
    info += chip('Aceleración =', fmtAcc(a));
    info += chip('Aceleración =', `${fmtNum(a / G, 3)} g pk`);
    info += chip('Frecuencia =', `${fmtNum(f, 4)} Hz = ${fmtNum(f * 60, 4)} cpm`);
    const best = f < 10 ? 'desplazamiento' : f > 1000 ? 'aceleración' : 'velocidad';
    info += badge(`A ${fmtNum(f, 3)} Hz la magnitud más pareja es la ${best}`, 'case');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'freq') {
      const fr = [];
      for (let i = 0; i <= 300; i++) fr.push(10 ** (0 + 4 * i / 300));
      const D = ampAxis('disp'), Vv = ampAxis('vel'), A = ampAxis('acc');
      const dd = fr.map(x => dispPk(qty, val, x));
      const norm = (arr, ax) => arr;
      plotGeneric('plot-freq', [
        { x: fr, y: norm(dd.map(x => x * D.f)), name: `Desplazamiento (${D.label})`, color: '#00d4ff' },
        { x: fr, y: dd.map((x, i) => x * 2 * Math.PI * fr[i] * Vv.f), name: `Velocidad (${Vv.label})`, color: '#00e676' },
        { x: fr, y: dd.map((x, i) => x * (2 * Math.PI * fr[i]) ** 2 * A.f), name: `Aceleración (${A.label})`, color: '#ff6b35' },
        { x: [f, f, f], y: [d * D.f, v * Vv.f, a * A.f], name: 'Frecuencia elegida', mode: 'markers', color: '#ffd740', size: 9 },
      ], {
        title: 'Misma vibración vista en las tres magnitudes',
        xLabel: 'Frecuencia (Hz)', yLabel: 'Amplitud (cada una en su unidad)', xType: 'log', yType: 'log',
        shapes: [
          { type: 'rect', x0: 1, x1: 10, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(0,212,255,0.06)', line: { width: 0 } },
          { type: 'rect', x0: 1000, x1: 10000, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(255,107,53,0.06)', line: { width: 0 } },
        ],
      });
    } else if (tab === 'wave') {
      const T = 1 / f, t = [], xs = [], vs = [], as = [];
      for (let i = 0; i <= 400; i++) {
        const ti = 2 * T * i / 400;
        t.push(ti * 1000);
        xs.push(Math.sin(w * ti));
        vs.push(Math.cos(w * ti));
        as.push(-Math.sin(w * ti));
      }
      plotGeneric('plot-wave', [
        { x: t, y: xs, name: 'Desplazamiento (normalizado)', color: '#00d4ff' },
        { x: t, y: vs, name: 'Velocidad (adelanta 90°)', color: '#00e676' },
        { x: t, y: as, name: 'Aceleración (adelanta 180°)', color: '#ff6b35' },
      ], { title: 'Dos ciclos: cada derivada adelanta 90°', xLabel: 'Tiempo (ms)', yLabel: 'Amplitud / pico' });
    } else {
      const fr = getValue('p-rpm') / 60;
      const kinds = [['disp', '#00d4ff', 'Desplazamiento'], ['vel', '#00e676', 'Velocidad'], ['acc', '#ff6b35', 'Aceleración']];
      const traces = kinds.map(([k, color, name]) => {
        const ax = ampAxis(k);
        const xs = [], ys = [];
        for (const c of MACHINE) {
          const fc = c.f * fr, wc = 2 * Math.PI * fc;
          const dpk = c.v * 1e-3 * Math.SQRT2 / wc;
          const val0 = k === 'disp' ? dpk : k === 'vel' ? dpk * wc : dpk * wc * wc;
          // normalise each spectrum to its largest line so the shapes compare
          xs.push(fc, fc, null); ys.push(0, val0 * ax.f, null);
        }
        const mx = Math.max(...ys.filter(Number.isFinite));
        return { x: xs, y: ys.map(y => (y == null ? null : 100 * y / mx)), name: `${name} (% del mayor)`, color, width: 3 };
      });
      plotGeneric('plot-machine', traces, {
        title: 'La misma máquina en desplazamiento, velocidad y aceleración',
        xLabel: 'Frecuencia (Hz)', yLabel: 'Línea / línea mayor (%)',
        annotations: MACHINE.map(c => ({ x: c.f * fr, y: 102, text: c.name, showarrow: false, font: { size: 10, color: '#aaa' }, textangle: -30 })),
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
