// ===== Simulador: Medición del amortiguamiento =====
// Dos métodos clásicos sobre un sistema de 1 GDL: decremento logarítmico de
// la vibración libre y medio ancho de banda (puntos de media potencia) de la
// FRF. Se comparan las fórmulas exactas con las aproximaciones de ζ pequeño
// y se ve cómo afectan el ruido y la resolución en frecuencia.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { zetaFromLogDec, halfPowerPoints, zetaHalfPower, sdofAmp } from '../../engine/modaltest.js';
import { rng, gaussian } from '../../engine/signal.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const TABS = [
  { id: 'decay', label: 'Vibración libre' },
  { id: 'frf', label: 'FRF y media potencia' },
  { id: 'error', label: 'Error de cada fórmula' },
];

/** Peaks of a sampled free decay (local maxima above zero). */
function peaksOf(t, x) {
  const p = [{ t: t[0], x: x[0] }];
  for (let i = 1; i < x.length - 1; i++) if (x[i] > 0 && x[i] >= x[i - 1] && x[i] > x[i + 1]) p.push({ t: t[i], x: x[i] });
  return p;
}

/** Half-power estimate from |H| sampled every df, with linear interpolation. */
function halfPowerFromGrid(fn, zeta, df) {
  const f = [], h = [];
  for (let v = df; v <= 3 * fn; v += df) { f.push(v); h.push(sdofAmp(v / fn, zeta)); }
  let ip = 0;
  for (let i = 1; i < h.length; i++) if (h[i] > h[ip]) ip = i;
  const level = h[ip] / Math.SQRT2;
  let f1 = NaN, f2 = NaN;
  for (let i = ip; i > 0; i--) if (h[i - 1] < level) { f1 = f[i - 1] + (level - h[i - 1]) / (h[i] - h[i - 1]) * df; break; }
  for (let i = ip; i < h.length - 1; i++) if (h[i + 1] < level) { f2 = f[i] + (h[i] - level) / (h[i] - h[i + 1]) * df; break; }
  return { f, h, fp: f[ip], hp: h[ip], level, f1, f2, zeta: zetaHalfPower(f1, f2, f[ip]) };
}

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Medición del amortiguamiento',
    subtitle: 'Decremento logarítmico de la vibración libre y método del medio ancho de banda en la FRF',
    equation: 'δ = (1/n)·ln(x₀/xₙ) &nbsp; ζ = δ/√(4π² + δ²) ≈ δ/2π &nbsp;&nbsp; ζ ≈ (f₂ − f₁)/(2f<sub>p</sub>)',
    tabs: TABS,
    note: 'Sistema de 1 GDL con amortiguamiento viscoso. El ruido se suma a la señal de vibración libre; la FRF se evalúa solo en las líneas de un analizador con la resolución elegida.',
  });
  const live = debounced(simulate, 90);
  const g = page.grid;
  g.appendChild(createSlider({ id: 'p-zeta', label: 'Amortiguamiento real ζ', min: 0.2, max: 30, value: 3, step: 0.1, unit: '%', onChange: live }));
  g.appendChild(createSlider({ id: 'p-fn', label: 'Frecuencia natural', min: 1, max: 100, value: 10, step: 0.5, unit: 'Hz', onChange: live }));
  g.appendChild(createSlider({ id: 'p-cyc', label: 'Ciclos usados en el decremento n', min: 1, max: 20, value: 5, step: 1, onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido en la vibración libre', min: 0, max: 10, value: 0, step: 0.5, unit: '%', onChange: live }));
  g.appendChild(createSelect({ id: 'p-res', label: 'Resolución de la FRF (líneas por fn)', value: '400', onChange: live,
    options: [{ value: '20', text: 'Gruesa (Δf = fn/20)' }, { value: '100', text: 'Media (Δf = fn/100)' }, { value: '400', text: 'Fina (Δf = fn/400)' }] }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function simulate() {
    const zeta = getValue('p-zeta') / 100;
    const fn = getValue('p-fn');
    const nCyc = getValue('p-cyc');
    const noise = getValue('p-noise') / 100;
    const df = fn / Number(getSelect('p-res'));
    const wn = 2 * Math.PI * fn, wd = wn * Math.sqrt(1 - zeta * zeta);

    // free decay from x0 = 1 with zero velocity
    const fs = 200 * fn, T = (nCyc + 2) / fn;
    const n = Math.round(fs * T);
    const randn = gaussian(rng(3));
    const t = [], x = [];
    for (let i = 0; i < n; i++) {
      const ti = i / fs;
      const xi = Math.exp(-zeta * wn * ti) * (Math.cos(wd * ti) + zeta * wn / wd * Math.sin(wd * ti));
      t.push(ti); x.push(xi + noise * randn());
    }
    const pk = peaksOf(t, x);
    // keep one peak per period (noise can add spurious maxima)
    const Td = 2 * Math.PI / wd;
    const byCycle = [];
    for (let c = 0; c <= nCyc; c++) {
      const cand = pk.filter(p => Math.abs(p.t - c * Td) < 0.25 * Td);
      if (cand.length) byCycle.push(cand.reduce((a, b) => (b.x > a.x ? b : a)));
    }
    const ok = byCycle.length === nCyc + 1 && byCycle[nCyc].x > 0;
    const delta = ok ? Math.log(byCycle[0].x / byCycle[nCyc].x) / nCyc : NaN;
    const zLog = zetaFromLogDec(delta);
    const zLogApprox = delta / (2 * Math.PI);
    const hp = halfPowerFromGrid(fn, zeta, df);
    const err = z => 100 * (z / zeta - 1);

    let info = '';
    info += chip('Decremento logarítmico δ =', fmtNum(delta, 4));
    info += chip('ζ por decremento (exacta) =', `${fmtNum(100 * zLog, 4)} % (error ${fmtNum(err(zLog), 2)} %)`);
    info += chip('ζ ≈ δ/2π =', `${fmtNum(100 * zLogApprox, 4)} % (error ${fmtNum(err(zLogApprox), 2)} %)`);
    info += chip('ζ por media potencia =', Number.isFinite(hp.zeta) ? `${fmtNum(100 * hp.zeta, 4)} % (error ${fmtNum(err(hp.zeta), 2)} %)` : 'no se encuentran los dos puntos');
    info += chip('Factor de amplificación Q = 1/(2ζ) =', fmtNum(1 / (2 * zeta), 3));
    if (zeta > 0.15) info += badge('ζ grande: las aproximaciones de ζ pequeño ya no sirven', 'warn');
    const hpExact = zeta < 1 / (2 * Math.SQRT2) ? (() => { const q = halfPowerPoints(zeta, fn); return zetaHalfPower(q.w1, q.w2, q.wp); })() : NaN;
    if (Number.isFinite(hp.zeta) && Math.abs(err(hp.zeta) - err(hpExact)) > 5) info += badge('Pocas líneas dentro del pico: la resolución limita la media potencia', 'warn');
    if (noise > 0 && Math.abs(err(zLog)) > 10) info += badge('El ruido falsea las amplitudes de los últimos ciclos', 'warn');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    if (tab === 'decay') {
      const env = t.map(v => Math.exp(-zeta * wn * v));
      plotGeneric('plot-decay', [
        { x: t, y: x, name: 'Vibración libre', color: '#00d4ff' },
        { x: t, y: env, name: 'Envolvente e^(−ζω<sub>n</sub>t)', color: '#888', dash: 'dot', width: 1 },
        { x: byCycle.map(p => p.t), y: byCycle.map(p => p.x), name: 'Picos x₀ … xₙ', mode: 'markers', color: '#ffd740', size: 9 },
      ], { title: `Vibración libre y picos usados (n = ${nCyc} ciclos)`, xLabel: 'Tiempo (s)', yLabel: 'x/x₀' });
    } else if (tab === 'frf') {
      const exact = halfPowerPoints(zeta, fn);
      plotGeneric('plot-frf', [
        { x: hp.f, y: hp.h, name: '|H|·k en las líneas del analizador', color: '#00d4ff', mode: Number(getSelect('p-res')) <= 20 ? 'lines+markers' : 'lines', size: 6 },
        { x: [hp.f1, hp.f2], y: [hp.level, hp.level], name: 'Puntos de media potencia', mode: 'markers', color: '#ffd740', size: 10 },
      ], {
        title: 'FRF de desplazamiento y nivel de media potencia (pico/√2)', xLabel: 'Frecuencia (Hz)', yLabel: '|H|·k',
        xaxis: { range: [Math.max(0, fn * (1 - 6 * zeta) - 2 * df), fn * (1 + 6 * zeta) + 2 * df] },
        shapes: [
          { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: hp.level, y1: hp.level, line: { color: '#ffd740', dash: 'dot', width: 1 } },
          { type: 'line', x0: exact.w1, x1: exact.w1, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1 } },
          { type: 'line', x0: exact.w2, x1: exact.w2, yref: 'paper', y0: 0, y1: 1, line: { color: '#00e676', dash: 'dot', width: 1 } },
        ],
      });
    } else {
      const zs = Array.from({ length: 120 }, (_, i) => 0.002 + i * 0.3 / 119);
      const eLog = zs.map(z => { const d = 2 * Math.PI * z / Math.sqrt(1 - z * z); return 100 * (d / (2 * Math.PI) / z - 1); });
      const eHp = zs.map(z => {
        if (z >= 1 / (2 * Math.SQRT2)) return null;
        const p = halfPowerPoints(z, 1);
        return 100 * (zetaHalfPower(p.w1, p.w2, p.wp) / z - 1);
      });
      plotGeneric('plot-error', [
        { x: zs.map(z => 100 * z), y: eLog, name: 'ζ ≈ δ/2π', color: '#00d4ff' },
        { x: zs.map(z => 100 * z), y: eHp, name: 'ζ ≈ (f₂ − f₁)/(2f<sub>p</sub>)', color: '#ff6b35' },
        { x: [100 * zeta], y: [0], name: 'ζ actual', mode: 'markers', color: '#00e676', size: 10 },
      ], { title: 'Error de las aproximaciones con datos perfectos', xLabel: 'ζ real (%)', yLabel: 'Error (%)' });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
