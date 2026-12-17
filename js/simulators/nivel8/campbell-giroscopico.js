// ===== Simulador: Efecto giroscópico y diagrama de Campbell =====
// Rotor en voladizo: eje sin masa empotrado en el cojinete y disco rígido en
// el extremo. El momento giroscópico Ip·Ω·ω separa cada modo en precesión
// directa (sube con la velocidad) e inversa (baja). Las velocidades críticas
// son los cruces de las precesiones directas con la recta 1X.

import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { cantileverStiffness, diskProps, shaftI, whirlFrequencies, forwardCriticals, overhungUnbalance, STEEL } from '../../engine/rotordyn.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum, ampAxis } from '../../ui/units.js';

const TABS = [
  { id: 'campbell', label: 'Diagrama de Campbell' },
  { id: 'bode', label: 'Respuesta al desbalance' },
];
const toRpm = w => w * 30 / Math.PI;

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Efecto giroscópico y diagrama de Campbell',
    subtitle: 'Rotor en voladizo con disco: precesión directa e inversa, velocidades críticas y margen de separación',
    equation: '(k₁₁ − mω²)(k₂₂ − I<sub>d</sub>ω² + I<sub>p</sub>Ωω) − k₁₂² = 0 &nbsp;&nbsp; crítica directa: ω = Ω',
    tabs: TABS,
    note: 'Eje de acero sin masa (E = 207 GPa), empotrado en el cojinete; disco macizo de acero. Amortiguamiento viscoso equivalente en la punta para la respuesta al desbalance.',
  });
  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-d', label: 'Diámetro del eje', min: 20, max: 100, value: 50, step: 1, unit: 'mm', onChange: live }));
  g.appendChild(createSlider({ id: 'p-L', label: 'Longitud en voladizo', min: 0.2, max: 1.2, value: 0.6, step: 0.01, unit: 'm', onChange: live }));
  g.appendChild(createSlider({ id: 'p-D', label: 'Diámetro del disco', min: 0.1, max: 0.8, value: 0.4, step: 0.01, unit: 'm', onChange: live }));
  g.appendChild(createSlider({ id: 'p-h', label: 'Espesor del disco (largo si es un tambor)', min: 0.01, max: 0.6, value: 0.04, step: 0.01, unit: 'm', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de operación', min: 500, max: 30000, value: 3000, step: 100, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-c', label: 'Amortiguamiento equivalente', min: 20, max: 3000, value: 400, step: 10, unit: 'N·s/m', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const d = getValue('p-d') / 1000, L = getValue('p-L'), D = getValue('p-D'), h = getValue('p-h');
    const rpmOp = getValue('p-rpm'), c = getValue('p-c');
    const K = cantileverStiffness(STEEL.E, shaftI(d), L);
    const disk = diskProps(D, h);
    const crit = forwardCriticals(K, disk);
    const w0 = whirlFrequencies(K, disk, 0).forward;
    const critRpm = crit.map(toRpm);
    const nearest = critRpm.reduce((best, cr) => (Math.abs(cr - rpmOp) < Math.abs(best - rpmOp) ? cr : best), Infinity);
    const margin = Number.isFinite(nearest) ? 100 * Math.abs(rpmOp - nearest) / nearest : Infinity;
    const rMax = Math.max(1.6 * rpmOp, 1.3 * (critRpm[critRpm.length - 1] || 0), 1.2 * toRpm(w0[0]));

    let info = '';
    info += chip('Masa del disco =', `${fmtNum(disk.m, 3)} kg`);
    info += chip('I<sub>p</sub>/I<sub>d</sub> =', fmtNum(disk.Ip / disk.Id, 3));
    info += chip('Naturales sin giro =', `${fmtNum(toRpm(w0[0]), 4)} y ${fmtNum(toRpm(w0[1]), 4)} cpm`);
    info += chip('Críticas directas =', critRpm.length ? critRpm.map(x => `${fmtNum(x, 4)} RPM`).join(' y ') : 'ninguna');
    info += chip('Margen a la crítica más cercana =', Number.isFinite(margin) ? `${fmtNum(margin, 3)} %` : '—');
    info += disk.Ip > disk.Id ? badge('Disco (Ip > Id): el segundo modo directo nunca cruza 1X', 'case')
      : badge('Tambor (Ip < Id): los dos modos directos cruzan 1X', 'case');
    info += margin < 15 ? badge('Operación cerca de una crítica', 'warn') : badge('Separación suficiente de las críticas', 'ok');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    const n = 140;
    const rpms = Array.from({ length: n }, (_, i) => rMax * i / (n - 1));
    if (tab === 'campbell') {
      const f1 = [], f2 = [], b1 = [], b2 = [];
      for (const r of rpms) {
        const w = whirlFrequencies(K, disk, r * Math.PI / 30);
        f1.push(w.forward[0] != null ? toRpm(w.forward[0]) : null);
        f2.push(w.forward[1] != null ? toRpm(w.forward[1]) : null);
        b1.push(w.backward[0] != null ? toRpm(w.backward[0]) : null);
        b2.push(w.backward[1] != null ? toRpm(w.backward[1]) : null);
      }
      const yMax = Math.min(Math.max(...f2.filter(Number.isFinite)), 3 * rMax);
      plotGeneric('plot-campbell', [
        { x: rpms, y: f1, name: 'Modo 1 directo (FW)', color: '#00d4ff' },
        { x: rpms, y: b1, name: 'Modo 1 inverso (BW)', color: '#00d4ff', dash: 'dash' },
        { x: rpms, y: f2, name: 'Modo 2 directo (FW)', color: '#ff6b35' },
        { x: rpms, y: b2, name: 'Modo 2 inverso (BW)', color: '#ff6b35', dash: 'dash' },
        { x: [0, rMax], y: [0, rMax], name: '1X', color: '#ffd740', width: 1.5 },
        { x: critRpm, y: critRpm, name: 'Críticas', mode: 'markers', color: '#ff5252', size: 10 },
      ], {
        title: 'Diagrama de Campbell', xLabel: 'Velocidad de giro (RPM)', yLabel: 'Frecuencia natural (cpm)',
        yaxis: { range: [0, yMax * 1.05] },
        shapes: [{ type: 'line', x0: rpmOp, x1: rpmOp, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1.5 } }],
        annotations: [{ x: rpmOp, yref: 'paper', y: 1, text: 'Operación', showarrow: false, font: { color: '#00e676', size: 11 } }],
      });
    } else {
      const ax = ampAxis('disp');
      const mu = disk.m * 25e-6; // unbalance: 25 µm of mass eccentricity (didactic)
      const amp = [], lag = [];
      const rr = rpms.slice(1);
      for (const r of rr) {
        const resp = overhungUnbalance(K, disk, { mu, c }, r * Math.PI / 30);
        amp.push(resp.amp * ax.f); lag.push(resp.lag);
      }
      plotGeneric('plot-bode', [
        { x: rr, y: amp, name: `Amplitud en la punta (${ax.label})`, color: '#00d4ff' },
        { x: rr, y: lag, name: 'Retraso de fase (°)', color: '#ff6b35', yaxis: 'y2' },
      ], {
        title: 'Bode de la respuesta al desbalance (excentricidad del disco 25 µm)', xLabel: 'Velocidad (RPM)', yLabel: `Amplitud (${ax.label})`,
        yaxis2: { title: 'Retraso de fase (°)', overlaying: 'y', side: 'right', range: [0, 360], showgrid: false },
        shapes: critRpm.map(cr => ({ type: 'line', x0: cr, x1: cr, yref: 'paper', y0: 0, y1: 1, line: { color: '#ff5252', dash: 'dot', width: 1 } })),
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
