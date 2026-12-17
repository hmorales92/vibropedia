// ===== Simulador: Aislamiento de vibraciones =====
// Máquina sobre soportes elásticos (1 GDL): la deflexión estática fija la
// frecuencia natural, fn = (1/2π)√(g/δ), y la transmisibilidad
// T = √((1 + (2ζr)²)/((1 − r²)² + (2ζr)²)) dice qué fracción de la fuerza
// pasa al piso. Solo hay aislamiento si r = f/fn > √2.

import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { fnFromDeflection, transmissibility, isolationEfficiency, deflectionForIsolation } from '../../engine/modaltest.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'trans', label: 'Transmisibilidad' },
  { id: 'speed', label: 'Fuerza al piso según la velocidad' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Aislamiento de vibraciones',
    subtitle: 'Soportes elásticos: deflexión estática, frecuencia natural, transmisibilidad y eficiencia de aislamiento',
    equation: 'f<sub>n</sub> = (1/2π)√(g/δ) &nbsp;&nbsp; T = √[(1 + (2ζr)²)/((1 − r²)² + (2ζr)²)] &nbsp;&nbsp; aísla si r > √2',
    tabs: TABS,
    note: 'Modelo de 1 GDL en dirección vertical con amortiguamiento viscoso. La fuerza de excitación es la de un desbalance que crece con el cuadrado de la velocidad (F = m·e·ω²). Valores típicos de ζ: resortes de acero 0.5–1 %, caucho 5–10 %, elastómeros con amortiguador 10–20 %.',
  });
  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-mass', label: 'Masa de la máquina', min: 50, max: 5000, value: 800, step: 10, unit: 'kg', onChange: live }));
  g.appendChild(createSlider({ id: 'p-defl', label: 'Deflexión estática de los soportes δ', min: 0.2, max: 50, value: 3, step: 0.1, unit: 'mm', onChange: live }));
  g.appendChild(createSlider({ id: 'p-zeta', label: 'Amortiguamiento de los soportes ζ', min: 0.5, max: 40, value: 5, step: 0.5, unit: '%', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de la máquina', min: 300, max: 3600, value: 1200, step: 10, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-me', label: 'Desbalance m·e', min: 0.001, max: 0.1, value: 0.02, step: 0.001, unit: 'kg·m', onChange: live }));
  g.appendChild(createSlider({ id: 'p-target', label: 'Aislamiento deseado', min: 50, max: 99, value: 90, step: 1, unit: '%', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const mass = getValue('p-mass');
    const delta = getValue('p-defl') / 1000;
    const zeta = getValue('p-zeta') / 100;
    const rpm = getValue('p-rpm');
    const me = getValue('p-me');
    const target = getValue('p-target');
    const fn = fnFromDeflection(delta);
    const f = rpm / 60, r = f / fn;
    const T = transmissibility(r, zeta);
    const eff = isolationEfficiency(r, zeta);
    const F0 = me * (2 * Math.PI * f) ** 2;
    const dReq = deflectionForIsolation(target / 100, f);
    const k = mass * 9.80665 / delta;
    const Tres = transmissibility(1, zeta);

    let info = '';
    info += chip('Frecuencia natural del montaje =', `${fmtNum(fn, 3)} Hz (${fmtNum(fn * 60, 4)} cpm)`);
    info += chip('Relación de frecuencias r = f/fn =', fmtNum(r, 3));
    info += chip('Transmisibilidad T =', fmtNum(T, 3));
    info += chip('Eficiencia de aislamiento =', `${fmtNum(eff, 3)} %`);
    info += chip('Fuerza de desbalance / al piso =', `${fmtNum(F0, 4)} N / ${fmtNum(F0 * T, 4)} N`);
    info += chip('Rigidez total de los soportes =', `${fmtNum(k / 1000, 4)} kN/m`);
    info += chip(`Deflexión necesaria para ${target} % (sin amortiguamiento) =`, `${fmtNum(dReq * 1000, 3)} mm`);
    info += chip('T en la resonancia del arranque =', fmtNum(Tres, 3));
    if (r < Math.SQRT2) info += badge(r > 0.7 && r < 1.3 ? 'Cerca de la resonancia: los soportes amplifican' : 'r < √2: los soportes amplifican la fuerza', 'warn');
    else if (eff >= target) info += badge('Aislamiento deseado logrado', 'ok');
    else info += badge('Aísla, pero menos de lo deseado', 'case');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'trans') {
      const rs = Array.from({ length: 400 }, (_, i) => 0.05 * Math.pow(10 / 0.05, i / 399));
      const zs = [0.01, 0.05, 0.1, 0.2, 0.4];
      const traces = zs.map((z, i) => ({ x: rs, y: rs.map(v => transmissibility(v, z)), name: `ζ = ${z}`, color: ['#555', '#666', '#777', '#888', '#999'][i], width: 1, dash: 'dot' }));
      traces.push({ x: rs, y: rs.map(v => transmissibility(v, zeta)), name: `Soportes actuales (ζ = ${fmtNum(zeta, 3)})`, color: '#00d4ff', width: 2.5 });
      traces.push({ x: [r], y: [T], name: 'Punto de operación', mode: 'markers', color: '#00e676', size: 12 });
      plotGeneric('plot-trans', traces, {
        title: 'Transmisibilidad: amplifica si r < √2, aísla si r > √2', xLabel: 'r = f/fn', yLabel: 'T', xType: 'log', yType: 'log',
        shapes: [
          { type: 'line', x0: Math.SQRT2, x1: Math.SQRT2, yref: 'paper', y0: 0, y1: 1, line: { color: '#ffd740', dash: 'dash', width: 1 } },
          { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 1, y1: 1, line: { color: '#888', width: 1 } },
        ],
        annotations: [{ x: Math.log10(Math.SQRT2), yref: 'paper', y: 1, text: 'r = √2', showarrow: false, font: { color: '#ffd740', size: 11 } }],
      });
    } else {
      const rpms = Array.from({ length: 300 }, (_, i) => 3600 * (i + 1) / 300);
      const fIn = rpms.map(v => me * (2 * Math.PI * v / 60) ** 2);
      const fOut = rpms.map((v, i) => fIn[i] * transmissibility(v / 60 / fn, zeta));
      plotGeneric('plot-speed', [
        { x: rpms, y: fIn, name: 'Fuerza de desbalance (sin soportes, apoyo rígido)', color: '#ff6b35', dash: 'dash' },
        { x: rpms, y: fOut, name: 'Fuerza transmitida al piso', color: '#00d4ff' },
      ], {
        title: 'Fuerza al piso durante el arranque', xLabel: 'Velocidad (RPM)', yLabel: 'Fuerza (N)', yType: 'log',
        shapes: [
          { type: 'line', x0: fn * 60, x1: fn * 60, yref: 'paper', y0: 0, y1: 1, line: { color: '#ff5252', dash: 'dot', width: 1 } },
          { type: 'line', x0: rpm, x1: rpm, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1.5 } },
        ],
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
