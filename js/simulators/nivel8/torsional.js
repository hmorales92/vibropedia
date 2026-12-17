// ===== Simulador: Vibración torsional de un tren motor-acople-máquina =====
// Cadena libre-libre de tres inercias unidas por dos rigideces torsionales.
// El primer modo es la rotación rígida (0 Hz); los otros dos son modos de
// torsión. El diagrama de interferencia compara esas naturales con las
// líneas de excitación (1X, 2X…) en el rango de velocidad y verifica el
// margen de separación del ±10 % que pide API 684 como referencia.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { torsionalModes, torsionalForced } from '../../engine/rotordyn.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'interf', label: 'Diagrama de interferencia' },
  { id: 'modes', label: 'Formas modales' },
  { id: 'forced', label: 'Par dinámico en los ejes' },
];
const STATIONS = ['Motor', 'Cubo del acople', 'Máquina conducida'];
const SHAFTS = ['Eje motor-acople', 'Acople-máquina'];
const T0 = 1000; // N·m, didactic pulsating torque on the driven machine

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Vibración torsional del tren de máquinas',
    subtitle: 'Naturales torsionales, formas modales, diagrama de interferencia y par dinámico en los ejes',
    equation: '[J]{θ̈} + [K]{θ} = {T(t)} &nbsp;&nbsp; dos inercias: ω = √(k(J₁ + J₂)/(J₁J₂))',
    tabs: TABS,
    note: 'Valores didácticos. Par pulsante de 1 kN·m aplicado en la máquina conducida y amortiguamiento modal igual en los dos modos de torsión. Margen recomendado de ±10 % entre cada natural y las líneas de excitación (referencia API 684).',
  });
  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-j1', label: 'Inercia del motor J₁', min: 1, max: 50, value: 12, step: 0.5, unit: 'kg·m²', onChange: live }));
  g.appendChild(createSlider({ id: 'p-j2', label: 'Inercia del cubo del acople J₂', min: 0.1, max: 5, value: 0.8, step: 0.1, unit: 'kg·m²', onChange: live }));
  g.appendChild(createSlider({ id: 'p-j3', label: 'Inercia de la máquina J₃', min: 1, max: 100, value: 30, step: 1, unit: 'kg·m²', onChange: live }));
  g.appendChild(createSlider({ id: 'p-k1', label: 'Rigidez del eje del motor k₁', min: 0.2, max: 10, value: 3, step: 0.1, unit: 'MN·m/rad', onChange: live }));
  g.appendChild(createSlider({ id: 'p-k2', label: 'Rigidez del acople k₂', min: 0.05, max: 5, value: 0.5, step: 0.05, unit: 'MN·m/rad', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de operación', min: 600, max: 6000, value: 1800, step: 10, unit: 'RPM', onChange: live }));
  g.appendChild(createSelect({ id: 'p-order', label: 'Excitación principal', value: '2', onChange: live,
    options: [{ value: '1', text: '1X (desbalance de par, acople)' }, { value: '2', text: '2X (compresor reciprocante de doble efecto, junta cardán)' }, { value: '4', text: '4X' }] }));
  g.appendChild(createSlider({ id: 'p-zeta', label: 'Amortiguamiento modal ζ', min: 0.005, max: 0.1, value: 0.02, step: 0.005, onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const J = [getValue('p-j1'), getValue('p-j2'), getValue('p-j3')];
    const k = [getValue('p-k1') * 1e6, getValue('p-k2') * 1e6];
    const rpm = getValue('p-rpm');
    const order = Number(getSelect('p-order'));
    const zeta = getValue('p-zeta');
    const { omega, phi } = torsionalModes(J, k);
    const fn = omega.slice(1).map(w => w / (2 * Math.PI)); // Hz, rigid mode removed
    const cpm = fn.map(f => f * 60);
    const orders = [...new Set([1, 2, order])].sort((a, b) => a - b);
    // margins at the operating speed for every excitation order
    const margins = [];
    for (const o of orders) for (let m = 0; m < cpm.length; m++) {
      const exc = o * rpm;
      margins.push({ o, m, val: 100 * Math.abs(cpm[m] - exc) / exc });
    }
    const worst = margins.reduce((a, b) => (b.val < a.val ? b : a));
    const Om = rpm * Math.PI / 30 * order;
    const twist = torsionalForced(J, k, zeta, T0, 2, Om);
    const torque = twist.map((t, i) => t * k[i]);

    let info = '';
    info += chip('1ª natural torsional =', `${fmtNum(fn[0], 4)} Hz (${fmtNum(cpm[0], 4)} cpm)`);
    info += chip('2ª natural torsional =', `${fmtNum(fn[1], 4)} Hz (${fmtNum(cpm[1], 4)} cpm)`);
    info += chip('Margen más corto =', `${fmtNum(worst.val, 3)} % (modo ${worst.m + 1} con ${worst.o}X)`);
    info += chip(`Par dinámico a ${order}X en el acople =`, `${fmtNum(torque[1], 3)} N·m`);
    info += chip('Amplificación del par en el acople =', `${fmtNum(torque[1] / T0, 3)}`);
    info += worst.val < 10 ? badge('Dentro del ±10 %: riesgo de resonancia torsional', 'warn') : badge('Separación de ±10 % cumplida', 'ok');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'interf') {
      const rMax = 1.5 * rpm;
      const traces = [];
      const colors = ['#ffd740', '#ff6b35', '#b388ff', '#00e676'];
      [...new Set([1, 2, 4])].forEach((o, i) => traces.push({ x: [0, rMax], y: [0, o * rMax], name: `${o}X`, color: colors[i], dash: o === order ? 'solid' : 'dash', width: o === order ? 2.5 : 1.2 }));
      cpm.forEach((c, m) => traces.push({ x: [0, rMax], y: [c, c], name: `Natural ${m + 1}`, color: m ? '#ff5252' : '#00d4ff', width: 2 }));
      const shapes = [
        { type: 'rect', x0: 0.9 * rpm, x1: 1.1 * rpm, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(0,230,118,0.12)', line: { width: 0 } },
        { type: 'line', x0: rpm, x1: rpm, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1.5 } },
      ];
      cpm.forEach((c, m) => shapes.push({ type: 'rect', x0: 0, x1: rMax, y0: 0.9 * c, y1: 1.1 * c, fillcolor: m ? 'rgba(255,82,82,0.10)' : 'rgba(0,212,255,0.10)', line: { width: 0 } }));
      plotGeneric('plot-interf', traces, {
        title: 'Diagrama de interferencia torsional (franjas: ±10 %)', xLabel: 'Velocidad (RPM)', yLabel: 'Frecuencia (cpm)',
        yaxis: { range: [0, Math.min(1.3 * cpm[1], Math.max(4.4 * rMax, 1.3 * cpm[0]))] }, xaxis: { range: [0, rMax] }, shapes,
      });
    } else if (tab === 'modes') {
      const traces = phi.slice(1).map((v, m) => {
        const s = Math.max(...v.map(Math.abs));
        const sign = v[0] < 0 ? -1 : 1;
        return { x: STATIONS, y: v.map(x => sign * x / s), name: `Modo ${m + 1}: ${fmtNum(fn[m], 4)} Hz`, mode: 'lines+markers', color: m ? '#ff5252' : '#00d4ff', size: 10 };
      });
      plotGeneric('plot-modes', traces, {
        title: 'Formas modales torsionales (normalizadas al ángulo mayor)', xLabel: 'Estación', yLabel: 'Ángulo relativo',
        shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0, y1: 0, line: { color: '#666', width: 1 } }],
      });
    } else {
      const rMax = 1.5 * rpm;
      const n = 400;
      const rr = Array.from({ length: n }, (_, i) => rMax * (i + 1) / n);
      const t1 = [], t2 = [];
      for (const r of rr) {
        const tw = torsionalForced(J, k, zeta, T0, 2, r * Math.PI / 30 * order);
        t1.push(tw[0] * k[0]); t2.push(tw[1] * k[1]);
      }
      plotGeneric('plot-forced', [
        { x: rr, y: t1, name: SHAFTS[0], color: '#00d4ff' },
        { x: rr, y: t2, name: SHAFTS[1], color: '#ff6b35' },
      ], {
        title: `Par dinámico en los ejes con excitación ${order}X de 1 kN·m en la máquina`, xLabel: 'Velocidad (RPM)', yLabel: 'Par dinámico (N·m)', yType: 'log',
        shapes: [{ type: 'line', x0: rpm, x1: rpm, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1.5 } }],
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
