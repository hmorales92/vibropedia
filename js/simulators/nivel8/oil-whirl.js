// ===== Simulador: Oil whirl y oil whip =====
// Modelo de dos estaciones (Bently y Muszynska): disco de masa M sobre un eje
// de rigidez Ks, muñón sin masa dentro de un cojinete de película de aceite.
// El fluido gira a λΩ y crea una fuerza tangencial que desestabiliza el
// rotor por encima del umbral. La rigidez y el amortiguamiento de la
// película crecen con la excentricidad, por eso la órbita queda acotada por
// la holgura (ciclo límite). Valores didácticos, no de una máquina real.

import { createSlider, createActions, getValue } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { simulateWhirl, flexibleWhirlRoots, thresholdSpeed } from '../../engine/rotordyn.js';
import { fullSpectrum, synchronousVector, peakIn } from '../../engine/signal.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'orbit', label: 'Órbita del muñón' },
  { id: 'wave', label: 'Forma de onda' },
  { id: 'full', label: 'Espectro completo' },
  { id: 'cascade', label: 'Cascada en arranque' },
];
const M = 50, DS = 200, D0 = 4e3, CLEARANCE = 150e-6;
const PER_REV = 64, REVS = 64;
const rad = rpm => rpm * Math.PI / 30;
const toCpm = hz => hz * 60;

function params() {
  return {
    M, Ds: DS, D0, clearance: CLEARANCE,
    Ks: getValue('p-ks') * 1e6,
    K0: getValue('p-k0') * 1e6,
    lambda: getValue('p-lambda'),
    mu: M * getValue('p-unb') * 1e-6,
  };
}

/** Sub-synchronous peak, 1X and classification for one speed. */
function analyse(p, rpm) {
  const O = rad(rpm), f1 = rpm / 60;
  const s = simulateWhirl(p, O, { revs: REVS, perRev: PER_REV });
  const fsp = fullSpectrum(s.x2, s.y2, s.fs, 'hann');
  const sub = peakIn(fsp.f, fsp.amp, 0.1 * f1, 0.9 * f1);
  const one = synchronousVector(s.x2, s.fs, f1);
  let eMax = 0;
  for (let i = 0; i < s.x2.length; i++) eMax = Math.max(eMax, Math.hypot(s.x2[i], s.y2[i]) / CLEARANCE);
  const fns = Math.sqrt(p.Ks / M) / (2 * Math.PI);
  const subAmp = sub ? sub.amp : 0;
  let regime = 'stable';
  if (sub && subAmp > Math.max(0.2 * one.amp, 1e-6)) {
    regime = (Math.abs(sub.f - fns) < 0.15 * fns && p.lambda * f1 > 1.05 * sub.f) ? 'whip' : 'whirl';
  }
  return { s, fsp, sub, one, eMax, fns, f1, regime };
}

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Inestabilidad del cojinete: oil whirl y oil whip',
    subtitle: 'Rotor en cojinetes de película de aceite: umbral de inestabilidad, precesión subsíncrona directa y bloqueo en la resonancia',
    equation: 'D<sub>b</sub>(ż − jλΩz) + K<sub>b</sub>z = fuerza del eje &nbsp;&nbsp; umbral (rotor rígido): Ω<sub>th</sub> = √(K/M)/λ',
    tabs: TABS,
    note: 'Valores didácticos: disco de 50 kg, holgura radial 150 µm, rigidez y amortiguamiento de la película que crecen como 1/(1 − e²)^1.5 con la excentricidad e. La órbita del muñón es la que ve un par de sondas de proximidad X-Y en el cojinete; giro de X hacia Y.',
  });
  const live = debounced(simulate, 120);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad', min: 1000, max: 12000, value: 3000, step: 100, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-lambda', label: 'Relación de giro del fluido λ', min: 0.3, max: 0.5, value: 0.48, step: 0.01, onChange: live }));
  g.appendChild(createSlider({ id: 'p-k0', label: 'Rigidez del cojinete centrado K₀ (carga o precarga)', min: 0.5, max: 6, value: 1.5, step: 0.1, unit: 'MN/m', onChange: live }));
  g.appendChild(createSlider({ id: 'p-ks', label: 'Rigidez del eje K<sub>s</sub>', min: 3, max: 30, value: 10, step: 0.5, unit: 'MN/m', onChange: live }));
  g.appendChild(createSlider({ id: 'p-unb', label: 'Desbalance (excentricidad de masa)', min: 0, max: 20, value: 5, step: 0.5, unit: 'µm', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  let cascadeKey = '', cascadeRuns = null;

  function simulate() {
    const p = params();
    const rpm = getValue('p-rpm');
    const th = thresholdSpeed(O => flexibleWhirlRoots({ ...p, Kb: p.K0, Db: p.D0 }, O), rad(40000));
    const thRpm = th * 30 / Math.PI;
    const a = analyse(p, rpm);
    // below the linear threshold the model is stable: a subsynchronous line
    // there is the start-up transient still dying out, not a whirl
    if (rpm < thRpm) a.regime = 'stable';
    const ratio = a.sub ? a.sub.f / a.f1 : NaN;

    let info = '';
    info += chip('Umbral de inestabilidad (modelo lineal) =', Number.isFinite(thRpm) ? `${fmtNum(thRpm, 4)} RPM` : 'fuera de rango');
    info += chip('Natural del eje √(K<sub>s</sub>/M) =', `${fmtNum(toCpm(a.fns), 4)} cpm`);
    info += chip('1X en el muñón =', `${fmtNum(2e6 * a.one.amp, 3)} µm pp`);
    info += a.regime === 'stable' ? chip('Componente subsíncrona =', 'ninguna')
      : chip('Subsíncrona =', `${fmtNum(toCpm(a.sub.f), 4)} cpm (${fmtNum(ratio, 3)}X)`);
    info += chip('Excentricidad máxima del muñón e =', fmtNum(a.eMax, 3));
    if (a.regime === 'stable') info += badge('Estable: solo 1X por desbalance', 'ok');
    else if (a.regime === 'whirl') info += badge('Oil whirl: la frecuencia sigue a la velocidad (≈ λ·Ω)', 'warn');
    else info += badge('Oil whip: la frecuencia se bloquea en la resonancia del rotor', 'warn');
    if (a.eMax > 0.9) info += badge('El muñón usa casi toda la holgura', 'warn');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'orbit') {
      const n = 8 * PER_REV; // last 8 revolutions
      const off = a.s.x2.length - n;
      const x = Array.from(a.s.x2.slice(off), v => v * 1e6), y = Array.from(a.s.y2.slice(off), v => v * 1e6);
      const circ = Array.from({ length: 121 }, (_, i) => 2 * Math.PI * i / 120);
      const c = CLEARANCE * 1e6;
      // Keyphasor dots: one sample per revolution
      const kx = [], ky = [];
      for (let i = 0; i < n; i += PER_REV) { kx.push(x[i]); ky.push(y[i]); }
      plotGeneric('plot-orbit', [
        { x: circ.map(t => c * Math.cos(t)), y: circ.map(t => c * Math.sin(t)), name: 'Holgura radial', color: '#888', dash: 'dot', width: 1 },
        { x, y, name: 'Órbita (8 vueltas)', color: '#00d4ff' },
        { x: kx, y: ky, name: 'Marcas Keyphasor', mode: 'markers', color: '#ffd740', size: 7 },
      ], { title: 'Órbita del muñón sin filtrar (8 vueltas)', xLabel: 'X (µm)', yLabel: 'Y (µm)', equalAxes: true });
    } else if (tab === 'wave') {
      const n = 8 * PER_REV;
      const off = a.s.x2.length - n;
      const t = Array.from({ length: n }, (_, i) => i / PER_REV);
      const x = Array.from(a.s.x2.slice(off), v => v * 1e6);
      const kx = [], ky = [];
      for (let i = 0; i < n; i += PER_REV) { kx.push(t[i]); ky.push(x[i]); }
      plotGeneric('plot-wave', [
        { x: t, y: x, name: 'Sonda X', color: '#00d4ff' },
        { x: kx, y: ky, name: 'Keyphasor', mode: 'markers', color: '#ffd740', size: 7 },
      ], { title: 'Forma de onda de la sonda X (marcas una vez por vuelta)', xLabel: 'Vueltas del eje', yLabel: 'X (µm)' });
    } else if (tab === 'full') {
      const ord = a.fsp.f.map(f => f / a.f1);
      const keep = ord.map((o, i) => (Math.abs(o) <= 3 ? i : -1)).filter(i => i >= 0);
      plotGeneric('plot-full', [
        { x: keep.map(i => ord[i]), y: keep.map(i => 2e6 * a.fsp.amp[i]), name: 'Espectro completo', color: '#00d4ff', fill: 'tozeroy' },
      ], {
        title: 'Espectro completo de la órbita (+ directa, − inversa)', xLabel: 'Orden (múltiplos de 1X)', yLabel: 'Amplitud (µm pp)',
        shapes: [p.lambda].map(l => ({ type: 'line', x0: l, x1: l, yref: 'paper', y0: 0, y1: 1, line: { color: '#ffd740', dash: 'dot', width: 1 } })),
        annotations: [{ x: p.lambda, yref: 'paper', y: 1, text: 'λ·Ω', showarrow: false, font: { color: '#ffd740', size: 11 } }],
      });
    } else {
      const key = JSON.stringify(p);
      if (key !== cascadeKey) {
        cascadeKey = key;
        cascadeRuns = [];
        for (let r = 1000; r <= 12000; r += 500) {
          const s = simulateWhirl(p, rad(r), { revs: 32, perRev: 32 });
          const fsp = fullSpectrum(s.x2, s.y2, s.fs, 'hann');
          cascadeRuns.push({ rpm: r, fsp });
        }
      }
      const fMax = 12000 * 1.2;
      let peak = 0;
      cascadeRuns.forEach(run => run.fsp.amp.forEach((v, i) => { if (run.fsp.f[i] > 0) peak = Math.max(peak, v); }));
      const scale = 1500 / Math.max(peak, 1e-9); // the tallest line spans 1500 RPM of the y axis
      const traces = cascadeRuns.map(run => {
        const xs = [], ys = [];
        run.fsp.f.forEach((f, i) => { if (f > 0 && toCpm(f) <= fMax) { xs.push(toCpm(f)); ys.push(run.rpm + scale * run.fsp.amp[i]); } });
        return { x: xs, y: ys, name: `${run.rpm} RPM`, color: run.rpm === Math.round(rpm / 500) * 500 ? '#00e676' : '#00d4ff', width: 1 };
      });
      traces.push({ x: [0, fMax], y: [0, fMax], name: '1X', color: '#ffd740', dash: 'dash', width: 1 });
      traces.push({ x: [0, fMax], y: [0, fMax / p.lambda], name: 'λ·Ω (whirl)', color: '#ff6b35', dash: 'dash', width: 1 });
      const shapes = [{ type: 'line', x0: toCpm(a.fns), x1: toCpm(a.fns), y0: 0, y1: 13500, line: { color: '#ff5252', dash: 'dot', width: 1 } }];
      if (Number.isFinite(thRpm)) shapes.push({ type: 'line', x0: 0, x1: fMax, y0: thRpm, y1: thRpm, line: { color: '#b388ff', dash: 'dot', width: 1 } });
      plotGeneric('plot-cascade', traces, {
        title: 'Cascada del muñón en el arranque (espectro directo cada 500 RPM)', xLabel: 'Frecuencia (cpm)', yLabel: 'Velocidad (RPM)',
        yaxis: { range: [0, 13500] }, xaxis: { range: [0, fMax] }, shapes,
        annotations: [{ x: toCpm(a.fns), y: 13500, text: 'natural del eje', showarrow: false, font: { color: '#ff5252', size: 11 } }],
      });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
