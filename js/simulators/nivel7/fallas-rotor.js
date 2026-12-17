// ===== Simulador: Diagnóstico de fallas del rotor =====
// Señales de sensores de proximidad X-Y en tres cojinetes de un tren motor →
// equipo conducido, con la marca de fase (Keyphasor). Cada falla produce su
// firma: espectro, forma de onda, órbita, espectro completo y fase 1X/2X.
// Las amplitudes son didácticas; las relaciones (fase, órdenes, forma de la
// órbita) son las que usa un analista de vibraciones.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { amplitudeSpectrum, fullSpectrum, synchronousVector, rng, gaussian, peakToPeak } from '../../engine/signal.js';
import { jeffcott1X } from '../../engine/machine.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum, ampAxis } from '../../ui/units.js';

const PER_REV = 64, REVS = 64, N = PER_REV * REVS;
const UM = 1e-6;
const BEARINGS = ['C1 motor lado libre', 'C2 motor lado acople', 'C3 conducido lado acople'];

const FAULTS = {
  normal: 'Máquina en buen estado',
  static: 'Desbalance estático',
  couple: 'Desbalance de par (dinámico)',
  misalign: 'Desalineación (acople)',
  loose: 'Holgura rotativa (cojinete C2)',
  rub: 'Roce parcial (sello junto a C1)',
  bow: 'Eje arqueado (térmico)',
};

const TABS = [
  { id: 'wave', label: 'Forma de onda' },
  { id: 'orbit', label: 'Órbita' },
  { id: 'spec', label: 'Espectro' },
  { id: 'full', label: 'Espectro completo' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Diagnóstico de fallas del rotor',
    subtitle: 'Desbalance, desalineación, holgura, roce y eje arqueado vistos con sensores de proximidad X-Y y Keyphasor',
    equation: 'x(t) = Σ A<sub>n</sub>·cos(n·Ωt − φ<sub>n</sub>) &nbsp;&nbsp; φ = retraso de fase desde la marca del Keyphasor',
    tabs: TABS,
    note: 'Señales sintéticas con amplitudes didácticas. Sensores X (horizontal) e Y (vertical), giro de X hacia Y, Keyphasor en ωt = 0. Fase: retraso en grados (convención Bently Nevada).',
  });
  const tablePanel = document.createElement('div');
  tablePanel.className = 'panel';
  tablePanel.innerHTML = '<div class="panel__title">Vectores 1X y 2X en los tres cojinetes</div><div id="vec-table"></div>';
  container.querySelector('.simulator').appendChild(tablePanel);

  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-fault', label: 'Falla', value: 'static', onChange: live,
    options: Object.entries(FAULTS).map(([value, text]) => ({ value, text })) }));
  g.appendChild(createSelect({ id: 'p-brg', label: 'Cojinete que se grafica', value: '1', onChange: live,
    options: BEARINGS.map((text, i) => ({ value: String(i), text })) }));
  g.appendChild(createSlider({ id: 'p-sev', label: 'Severidad de la falla', min: 0.1, max: 1, value: 0.5, step: 0.05, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad de operación', min: 600, max: 6000, value: 3600, step: 60, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-crit', label: 'Primera velocidad crítica del motor', min: 1200, max: 9000, value: 2400, step: 60, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-heavy', label: 'Ubicación del punto pesado (contra el giro)', min: 0, max: 355, value: 60, step: 5, unit: '°', onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido de la medición (µm RMS)', min: 0, max: 3, value: 0.3, step: 0.1, unit: '', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  // Components of one bearing: [{n, ax, lx, ay, ly}] amplitudes 0-pk in m,
  // lags in degrees; y lags x by ~90° for forward precession (X → Y).
  function comp(n, a, lag, ell = 0.75, dphi = 80) {
    return { n, ax: a, lx: lag, ay: a * ell, ly: lag + dphi };
  }

  function bearingSignals(fault, b, p) {
    const { sev, r, zeta, heavy } = p;
    const j = jeffcott1X(r, zeta);
    const mech = j.lag * 180 / Math.PI;
    const resid = 6 * UM * j.amp + 1 * UM; // residual unbalance of a good machine
    const comps = [comp(1, b === 2 ? 0.6 * resid : resid, heavy + mech + (b === 2 ? 40 : 0))];
    const add = c => comps.push(c);
    let nonlin = null;
    const eu = sev * 30 * UM * j.amp + 2 * UM;
    switch (fault) {
      case 'static':
        comps[0] = comp(1, b === 2 ? 0.25 * eu : eu, heavy + mech + (b === 2 ? 30 : b === 0 ? 8 : 0));
        add(comp(2, 0.03 * eu, 2 * heavy + 40));
        break;
      case 'couple':
        comps[0] = comp(1, b === 2 ? 0.2 * eu : eu, heavy + mech + (b === 1 ? 180 : 0) + (b === 2 ? 210 : 0));
        add(comp(2, 0.03 * eu, 2 * heavy + 40));
        break;
      case 'misalign': {
        const m = sev * 40 * UM;
        if (b === 0) { add(comp(2, 0.1 * m, 120)); break; }
        // across the coupling: 1X and 2X about 180° apart, flattened orbit (preload)
        const s = b === 2 ? 180 : 0;
        comps[0] = comp(1, resid + 0.5 * m, heavy + mech + s, 0.35, 85);
        add(comp(2, (0.5 + 0.9 * sev) * m, 30 + s, 0.6, 95));
        add(comp(3, 0.15 * m, 200 + s, 0.6, 95));
        break;
      }
      case 'loose': {
        if (b !== 1) break;
        const a = sev * 20 * UM;
        comps[0] = comp(1, resid + a, heavy + mech, 0.75, 80);
        add(comp(0.5, 0.35 * a * sev, 50, 0.75, 80));
        nonlin = { kind: 'truncY', limit: (resid + a) * (0.9 - 0.4 * sev) };
        break;
      }
      case 'rub': {
        if (b !== 0) break;
        const a = resid + sev * 15 * UM;
        comps[0] = comp(1, a, heavy + mech, 0.9, 88);
        if (sev > 0.55) add(comp(0.5, (sev - 0.5) * 18 * UM, 20, 0.9, 88));
        nonlin = { kind: 'rub', angle: 45, limit: a * (1.05 - 0.55 * sev) };
        break;
      }
      case 'bow': {
        // the bow is a displacement at slow roll: in phase with the high spot at any speed
        const bow = sev * 25 * UM;
        const dyn = sev * 25 * UM * j.amp;
        const z = { re: bow * Math.cos(heavy * Math.PI / 180) + dyn * Math.cos((heavy + mech) * Math.PI / 180),
          im: bow * Math.sin(heavy * Math.PI / 180) + dyn * Math.sin((heavy + mech) * Math.PI / 180) };
        const amp = Math.hypot(z.re, z.im) * (b === 2 ? 0.3 : 1);
        comps[0] = comp(1, amp, Math.atan2(z.im, z.re) * 180 / Math.PI + (b === 0 ? 5 : 0));
        break;
      }
      default: add(comp(2, 0.4 * UM, 70));
    }
    return { comps, nonlin };
  }

  function synth({ comps, nonlin }, noise, seed) {
    const gauss = gaussian(rng(seed));
    const x = new Float64Array(N), y = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const th = 2 * Math.PI * i / PER_REV;
      let xs = 0, ys = 0;
      for (const c of comps) {
        xs += c.ax * Math.cos(c.n * th - c.lx * Math.PI / 180);
        ys += c.ay * Math.cos(c.n * th - c.ly * Math.PI / 180);
      }
      if (nonlin?.kind === 'truncY' && ys > nonlin.limit) ys = nonlin.limit + 0.15 * (ys - nonlin.limit);
      if (nonlin?.kind === 'rub') {
        const ca = Math.cos(nonlin.angle * Math.PI / 180), sa = Math.sin(nonlin.angle * Math.PI / 180);
        const pr = xs * ca + ys * sa;
        if (pr > nonlin.limit) {
          const cut = (pr - nonlin.limit) * 0.85;
          xs -= cut * ca; ys -= cut * sa;
        }
      }
      x[i] = xs + noise * gauss();
      y[i] = ys + noise * gauss();
    }
    return { x, y };
  }

  function simulate() {
    const fault = getSelect('p-fault') || 'static';
    const sel = Number(getSelect('p-brg') || 1);
    const sev = getValue('p-sev'), rpm = getValue('p-rpm'), crit = getValue('p-crit');
    const heavy = getValue('p-heavy'), noise = getValue('p-noise') * UM * Math.SQRT2 / 2;
    const p = { sev, r: rpm / crit, zeta: 0.12, heavy };
    const fs = PER_REV * rpm / 60;
    const D = ampAxis('disp');
    const sig = BEARINGS.map((_, b) => synth(bearingSignals(fault, b, p), noise, 3 + 17 * b));
    const vec = sig.map(s => ({
      x1: synchronousVector(s.x, fs, rpm / 60), y1: synchronousVector(s.y, fs, rpm / 60),
      x2: synchronousVector(s.x, fs, 2 * rpm / 60), y2: synchronousVector(s.y, fs, 2 * rpm / 60),
      ppx: peakToPeak(s.x), ppy: peakToPeak(s.y),
    }));
    const v = vec[sel], s = sig[sel];
    const pp = a => fmtNum(2 * a * D.f / 2 * 1, 3); // 0-pk (m) → pp in display unit (D.f includes ×2)
    const ratio2 = v.x2.amp / Math.max(v.x1.amp, 1e-12);

    // Diagnostic clue in plain words
    const d12 = Math.abs(((vec[0].x1.lag - vec[1].x1.lag + 540) % 360) - 180);
    const d23 = Math.abs(((vec[1].x1.lag - vec[2].x1.lag + 540) % 360) - 180);
    const clue = {
      normal: 'Niveles bajos, 1X dominante y estable',
      static: `1X dominante; C1 y C2 casi en fase (diferencia ${fmtNum(d12, 3)}°)`,
      couple: `1X dominante; C1 y C2 desfasados ${fmtNum(d12, 3)}°`,
      misalign: `2X/1X = ${fmtNum(ratio2, 2)}; C2 y C3 desfasados ${fmtNum(d23, 3)}° a través del acople; órbita aplanada o en banana`,
      loose: 'Muchos armónicos, ½X y forma de onda recortada en una dirección (C2)',
      rub: 'Órbita aplanada hacia el punto de contacto, armónicos y, con roce fuerte, ½X (C1)',
      bow: '1X alto también a baja velocidad, en fase con el arco; no cambia con el balanceo en vuelo',
    }[fault];

    let info = '';
    info += chip(`1X en ${BEARINGS[sel].split(' ')[0]} X =`, `${fmtNum(v.x1.amp * D.f, 3)} ${D.label} ∠ ${fmtNum(v.x1.lag, 3)}°`);
    info += chip('2X X =', `${fmtNum(v.x2.amp * D.f, 3)} ${D.label} ∠ ${fmtNum(v.x2.lag, 3)}°`);
    info += chip('Directa X =', `${fmtNum(v.ppx * D.f / 2, 3)} ${D.label}`);
    info += chip('Velocidad / crítica =', fmtNum(p.r, 3));
    info += badge(clue, fault === 'normal' ? 'ok' : 'case');
    page.info.innerHTML = info;
    void pp;

    // Vector table
    const row = (b, w) => `<tr><td>${BEARINGS[b]}</td>
      <td>${fmtNum(w.x1.amp * D.f, 3)} ∠ ${fmtNum(w.x1.lag, 3)}°</td><td>${fmtNum(w.y1.amp * D.f, 3)} ∠ ${fmtNum(w.y1.lag, 3)}°</td>
      <td>${fmtNum(w.x2.amp * D.f, 3)} ∠ ${fmtNum(w.x2.lag, 3)}°</td><td>${fmtNum(w.y2.amp * D.f, 3)} ∠ ${fmtNum(w.y2.lag, 3)}°</td>
      <td>${fmtNum(w.ppx * D.f / 2, 3)} / ${fmtNum(w.ppy * D.f / 2, 3)}</td></tr>`;
    container.querySelector('#vec-table').innerHTML = `<table class="sim-table">
      <thead><tr><th>Cojinete</th><th>1X X (${D.label})</th><th>1X Y</th><th>2X X</th><th>2X Y</th><th>Directa X / Y</th></tr></thead>
      <tbody>${vec.map((w, b) => row(b, w)).join('')}</tbody></table>`;

    const tab = page.activeTab();
    const nShow = 4 * PER_REV;
    if (tab === 'wave') {
      const t = Array.from({ length: nShow }, (_, i) => i / PER_REV);
      const kp = [0, 1, 2, 3].map(k => ({ type: 'line', x0: k, x1: k, yref: 'paper', y0: 0, y1: 1, line: { color: '#ffd740', width: 1, dash: 'dot' } }));
      plotGeneric('plot-wave', [
        { x: t, y: Array.from(s.x.slice(0, nShow), v0 => v0 / UM), name: 'Sensor X', color: '#00d4ff' },
        { x: t, y: Array.from(s.y.slice(0, nShow), v0 => v0 / UM), name: 'Sensor Y', color: '#ff6b35' },
      ], { title: `Forma de onda en ${BEARINGS[sel]} (líneas: Keyphasor)`, xLabel: 'Revoluciones', yLabel: 'Desplazamiento (µm)', shapes: kp });
    } else if (tab === 'orbit') {
      const ox = Array.from(s.x.slice(0, nShow), v0 => v0 / UM), oy = Array.from(s.y.slice(0, nShow), v0 => v0 / UM);
      const f1x = [], f1y = [];
      for (let i = 0; i <= PER_REV; i++) {
        const th = 2 * Math.PI * i / PER_REV;
        f1x.push(v.x1.amp / UM * Math.cos(th - v.x1.lag * Math.PI / 180));
        f1y.push(v.y1.amp / UM * Math.cos(th - v.y1.lag * Math.PI / 180));
      }
      const kx = [0, 1, 2, 3].map(k => ox[k * PER_REV]), ky = [0, 1, 2, 3].map(k => oy[k * PER_REV]);
      plotGeneric('plot-orbit', [
        { x: ox, y: oy, name: 'Órbita directa (4 rev)', color: '#00d4ff', width: 1.5, parametric: true },
        { x: f1x, y: f1y, name: 'Órbita filtrada 1X', color: '#00e676', dash: 'dash', parametric: true },
        { x: kx, y: ky, name: 'Marca del Keyphasor', mode: 'markers', color: '#ffd740', size: 8, parametric: true },
      ], { title: `Órbita en ${BEARINGS[sel]} (giro de X hacia Y)`, xLabel: 'X (µm)', yLabel: 'Y (µm)', equalAxes: true });
    } else if (tab === 'spec') {
      const sx = amplitudeSpectrum(s.x, fs, 'hann'), sy = amplitudeSpectrum(s.y, fs, 'hann');
      const ord = sx.f.map(f => f / (rpm / 60));
      const lim = ord.findIndex(o => o > 10.5);
      plotGeneric('plot-spec', [
        { x: ord.slice(0, lim), y: sx.amp.slice(0, lim).map(a => a * D.f), name: 'X', color: '#00d4ff' },
        { x: ord.slice(0, lim), y: sy.amp.slice(0, lim).map(a => a * D.f), name: 'Y', color: '#ff6b35' },
      ], { title: `Espectro en ${BEARINGS[sel]}`, xLabel: 'Frecuencia (órdenes de la velocidad, ×)', yLabel: `Amplitud (${D.label})`,
        xaxis: { dtick: 0.5 } });
    } else {
      const fsp = fullSpectrum(s.x, s.y, fs, 'hann');
      const ord = fsp.f.map(f => f / (rpm / 60));
      const keep = ord.map((o, i) => (Math.abs(o) <= 5.5 ? i : -1)).filter(i => i >= 0);
      plotGeneric('plot-full', [
        { x: keep.map(i => ord[i]), y: keep.map(i => fsp.amp[i] * D.f), name: 'Espectro completo', color: '#b388ff' },
      ], { title: 'Espectro completo: derecha = precesión directa, izquierda = inversa', xLabel: 'Frecuencia (órdenes, ×)', yLabel: `Amplitud (${D.label})`,
        shapes: [{ type: 'line', x0: 0, x1: 0, yref: 'paper', y0: 0, y1: 1, line: { color: '#666', width: 1 } }] });
    }
  }

  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
