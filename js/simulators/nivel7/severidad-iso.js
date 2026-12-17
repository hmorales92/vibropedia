// ===== Simulador: Severidad de vibración según ISO 20816 =====
// Zonas A/B/C/D de velocidad en la caja del cojinete (ISO 20816-3) y de
// desplazamiento relativo del eje (criterios del anexo de ejes, antes
// ISO 7919-3), con los límites de alarma y disparo que sugiere la norma.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { ISO_VELOCITY, zoneOf, isoShaftBoundaries, isoAlarmTrip, overallRms } from '../../engine/machine.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'zones', label: 'Zonas de velocidad' },
  { id: 'shaft', label: 'Desplazamiento del eje' },
  { id: 'trend', label: 'Tendencia y alarmas' },
];
const ZONE_COLORS = { A: 'rgba(0,230,118,0.18)', B: 'rgba(0,212,255,0.14)', C: 'rgba(255,215,64,0.16)', D: 'rgba(255,82,82,0.18)' };
const ZONE_TEXT = {
  A: 'Zona A: típica de una máquina recién puesta en servicio',
  B: 'Zona B: aceptable para operación sin restricción a largo plazo',
  C: 'Zona C: no apta para operación continua a largo plazo; planear una corrección',
  D: 'Zona D: suficientemente severa para causar daño',
};

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Severidad de vibración (ISO 20816)',
    subtitle: 'Zonas de evaluación, valor global RMS, desplazamiento de eje y límites de alarma y disparo',
    equation: 'v<sub>RMS global</sub> = √(Σ v<sub>i</sub>²) &nbsp;&nbsp; eje: A/B = 4800/√n, B/C = 9000/√n, C/D = 13200/√n (µm pp)',
    tabs: TABS,
    note: 'Valores de ISO 20816-3:2022, anexo A, para máquinas industriales de más de 15 kW (los mismos de ISO 10816-3). Medición de banda ancha 10 a 1000 Hz en la caja del cojinete. Las normas son la referencia; aquí solo se ilustran.',
  });
  const live = debounced(simulate, 80);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-group', label: 'Grupo de máquina', value: '1', onChange: live, options: [
    { value: '1', text: 'Grupo 1: grande (300 kW a 50 MW)' }, { value: '2', text: 'Grupo 2: mediana (15 kW a 300 kW)' }] }));
  g.appendChild(createSelect({ id: 'p-found', label: 'Soporte', value: 'rigid', onChange: live, options: [
    { value: 'rigid', text: 'Rígido' }, { value: 'flexible', text: 'Flexible' }] }));
  g.appendChild(createSlider({ id: 'p-v1', label: 'Componente 1X (mm/s RMS)', min: 0, max: 12, value: 2.5, step: 0.1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-v2', label: 'Componente 2X (mm/s RMS)', min: 0, max: 8, value: 1.2, step: 0.1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-vh', label: 'Resto de la banda (mm/s RMS)', min: 0, max: 8, value: 0.8, step: 0.1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-base', label: 'Línea base de la máquina (mm/s RMS)', min: 0.3, max: 6, value: 1.8, step: 0.1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad del eje', min: 1000, max: 15000, value: 3600, step: 100, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-shaft', label: 'Desplazamiento relativo del eje (µm pp)', min: 5, max: 300, value: 70, step: 1, unit: '', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function bands(b, top) {
    const edges = [0, ...b, top];
    return ['A', 'B', 'C', 'D'].map((z, i) => ({ type: 'rect', xref: 'paper', x0: 0, x1: 1, y0: edges[i], y1: edges[i + 1], fillcolor: ZONE_COLORS[z], line: { width: 0 }, layer: 'below' }));
  }

  function simulate() {
    const group = getSelect('p-group') || '1', found = getSelect('p-found') || 'rigid';
    const b = ISO_VELOCITY[group][found];
    const v = overallRms([getValue('p-v1'), getValue('p-v2'), getValue('p-vh')]);
    const zone = zoneOf(v, b);
    const base = getValue('p-base');
    const { alarm, trip } = isoAlarmTrip(base, b);
    const rpm = getValue('p-rpm'), sd = getValue('p-shaft');
    const sb = isoShaftBoundaries(rpm);
    const szone = zoneOf(sd, sb);

    let info = '';
    info += chip('Velocidad global =', `${fmtNum(v, 3)} mm/s RMS`);
    info += chip('Zona (caja) =', zone);
    info += chip('Límites A/B, B/C, C/D =', b.map(x => `${x} mm/s`).join(' / '));
    info += chip('ALARMA =', `${fmtNum(alarm, 3)} mm/s`);
    info += chip('DISPARO =', `${fmtNum(trip, 3)} mm/s`);
    info += chip('Eje: zona =', `${szone} (B/C = ${fmtNum(sb[1], 3)} µm pp)`);
    info += badge(ZONE_TEXT[zone], zone === 'A' || zone === 'B' ? 'ok' : 'warn');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'zones') {
      const top = Math.max(b[2] * 1.5, v * 1.15);
      plotGeneric('plot-zones', [
        { x: ['1X', '2X', 'Resto', 'Global'], y: [getValue('p-v1'), getValue('p-v2'), getValue('p-vh'), v], name: 'Medición', mode: 'markers+lines', color: '#ffffff', size: 11 },
        { x: ['1X', 'Global'], y: [alarm, alarm], name: 'Alarma', color: '#ffd740', dash: 'dash' },
        { x: ['1X', 'Global'], y: [trip, trip], name: 'Disparo', color: '#ff5252', dash: 'dash' },
      ], {
        title: `Zonas ISO 20816-3, grupo ${group}, soporte ${found === 'rigid' ? 'rígido' : 'flexible'}`,
        xLabel: '', yLabel: 'Velocidad (mm/s RMS)', yaxis: { range: [0, top] }, shapes: bands(b, top),
        annotations: ['A', 'B', 'C', 'D'].map((z, i) => ({ xref: 'paper', x: 1.0, y: ([0, ...b, top][i] + [0, ...b, top][i + 1]) / 2, text: z, showarrow: false, xanchor: 'right', font: { size: 14, color: '#ddd' } })),
      });
    } else if (tab === 'shaft') {
      const r = [], ab = [], bc = [], cd = [];
      for (let n = 1000; n <= 30000; n += 250) { const s = isoShaftBoundaries(n); r.push(n); ab.push(s[0]); bc.push(s[1]); cd.push(s[2]); }
      plotGeneric('plot-shaft', [
        { x: r, y: ab, name: 'A/B = 4800/√n', color: '#00e676' },
        { x: r, y: bc, name: 'B/C = 9000/√n', color: '#ffd740' },
        { x: r, y: cd, name: 'C/D = 13200/√n', color: '#ff5252' },
        { x: [rpm], y: [sd], name: 'Medición', mode: 'markers', color: '#ffffff', size: 11 },
      ], { title: 'Desplazamiento relativo del eje: límites según la velocidad', xLabel: 'Velocidad (RPM)', yLabel: 'Desplazamiento (µm pp)' });
    } else {
      // twelve monthly readings growing from the baseline to today's value
      const months = Array.from({ length: 13 }, (_, i) => i);
      const trend = months.map(m => base + (v - base) * (m / 12) ** 2);
      const cross = months.find(m => trend[m] >= alarm);
      plotGeneric('plot-trend', [
        { x: months, y: trend, name: 'Velocidad global', mode: 'lines+markers', color: '#00d4ff', size: 6 },
        { x: [0, 12], y: [alarm, alarm], name: 'Alarma', color: '#ffd740', dash: 'dash' },
        { x: [0, 12], y: [trip, trip], name: 'Disparo', color: '#ff5252', dash: 'dash' },
        { x: [0, 12], y: [base, base], name: 'Línea base', color: '#888', dash: 'dot' },
      ], { title: cross != null ? `Tendencia: la alarma se activa en el mes ${cross}` : 'Tendencia: por debajo de la alarma', xLabel: 'Mes', yLabel: 'Velocidad (mm/s RMS)' });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
