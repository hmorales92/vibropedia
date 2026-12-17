// ===== Simulador: Diagnóstico de engranajes =====
// La frecuencia de engrane GMF = z₁·f₁ y sus armónicos dominan el espectro.
// Las fallas modulan esa señal: aparecen bandas laterales espaciadas a la
// velocidad del eje del engranaje dañado. El cepstrum resume esas familias
// de bandas en un solo pico (en la quefrencia 1/f del eje), y el promedio
// sincrónico en el tiempo muestra en qué diente está el daño.

import { createSlider, createSelect, createActions, getValue, getSelect } from '../../ui/controls.js';
import { plotGeneric, purge } from '../../ui/plotter.js';
import { amplitudeSpectrum, fft, rng, gaussian, peakIn } from '../../engine/signal.js';
import { gearFrequencies } from '../../engine/machine.js';
import { buildPage, chip, badge, debounced } from '../lab-kit.js';
import { fmtNum } from '../../ui/units.js';

const FS = 10240, N = 16384;
const TABS = [
  { id: 'spec', label: 'Espectro' },
  { id: 'zoom', label: 'Zoom en la GMF' },
  { id: 'ceps', label: 'Cepstrum' },
  { id: 'tsa', label: 'Promedio sincrónico' },
];

export default function mount(container) {
  const page = buildPage(container, {
    title: 'Diagnóstico de engranajes',
    subtitle: 'Frecuencia de engrane, bandas laterales, frecuencia de diente cazador, cepstrum y promedio sincrónico',
    equation: 'GMF = z₁·f₁ = z₂·f₂ &nbsp;&nbsp; f<sub>ht</sub> = GMF·n<sub>a</sub>/(z₁·z₂) &nbsp;&nbsp; bandas laterales en GMF ± k·f<sub>eje dañado</sub>',
    tabs: TABS,
    note: 'Par de engranajes simple, acelerómetro en la caja. Señal sintética: modulación de amplitud y fase de la GMF con amplitudes didácticas.',
  });
  const live = debounced(simulate, 100);
  const g = page.grid;
  g.appendChild(createSelect({ id: 'p-fault', label: 'Estado', value: 'pinion-tooth', onChange: live, options: [
    { value: 'good', text: 'Engranaje sano' },
    { value: 'wear', text: 'Desgaste uniforme de los dientes' },
    { value: 'ecc', text: 'Excentricidad del piñón' },
    { value: 'pinion-tooth', text: 'Diente roto en el piñón' },
    { value: 'gear-tooth', text: 'Diente roto en la rueda' },
    { value: 'misalign', text: 'Desalineación del engrane' }] }));
  g.appendChild(createSlider({ id: 'p-z1', label: 'Dientes del piñón (z₁)', min: 10, max: 60, value: 23, step: 1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-z2', label: 'Dientes de la rueda (z₂)', min: 20, max: 120, value: 61, step: 1, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-rpm', label: 'Velocidad del piñón', min: 600, max: 3600, value: 1800, step: 30, unit: 'RPM', onChange: live }));
  g.appendChild(createSlider({ id: 'p-sev', label: 'Severidad', min: 0, max: 1, value: 0.5, step: 0.05, unit: '', onChange: live }));
  g.appendChild(createSlider({ id: 'p-noise', label: 'Ruido (g RMS)', min: 0, max: 0.5, value: 0.05, step: 0.01, unit: '', onChange: live }));
  page.actions.appendChild(createActions(simulate, () => {}));
  page.onTab(() => simulate());

  function signal(fault, z1, z2, f1, sev, noise) {
    const gm = gearFrequencies(z1, z2, f1);
    const gauss = gaussian(rng(21));
    const x = new Float64Array(N);
    const H = [1.0, 0.35, 0.12];
    if (fault === 'wear') { H[1] = 0.35 + 0.8 * sev; H[2] = 0.12 + 0.5 * sev; }
    if (fault === 'misalign') { H[1] = 0.35 + 1.1 * sev; }
    const dutyT = 1 / gm.gmf; // one tooth mesh period
    for (let i = 0; i < N; i++) {
      const t = i / FS;
      let am = 1, pm = 0;
      if (fault === 'ecc') { am += 0.5 * sev * Math.cos(2 * Math.PI * f1 * t); pm += 0.3 * sev * Math.sin(2 * Math.PI * f1 * t); }
      if (fault === 'misalign') am += 0.25 * sev * Math.cos(4 * Math.PI * f1 * t);
      if (fault === 'wear') am += 0.1 * sev * Math.cos(2 * Math.PI * f1 * t);
      const local = (fShaft, phase) => {
        // short pulse once per shaft turn, about one tooth mesh wide
        const tau = ((t * fShaft + phase) % 1) / fShaft;
        const d = Math.min(tau, 1 / fShaft - tau);
        return Math.exp(-0.5 * (d / (0.6 * dutyT)) ** 2);
      };
      if (fault === 'pinion-tooth') { const p = local(f1, 0.3); am += 1.6 * sev * p; pm += 0.8 * sev * p; }
      if (fault === 'gear-tooth') { const p = local(gm.f2, 0.7); am += 1.6 * sev * p; pm += 0.8 * sev * p; }
      let s = 0;
      for (let h = 0; h < 3; h++) s += H[h] * Math.cos(2 * Math.PI * (h + 1) * gm.gmf * t + (h + 1) * pm + h);
      x[i] = am * s + 0.1 * Math.cos(2 * Math.PI * f1 * t) + 0.05 * Math.cos(2 * Math.PI * gm.f2 * t) + noise * gauss();
    }
    return { x, gm };
  }

  function cepstrum(x) {
    const n = x.length;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    fft(re, im);
    for (let k = 0; k < n; k++) { re[k] = Math.log(re[k] * re[k] + im[k] * im[k] + 1e-12); im[k] = 0; }
    fft(re, im, true);
    return re;
  }

  function simulate() {
    const fault = getSelect('p-fault') || 'pinion-tooth';
    const z1 = Math.round(getValue('p-z1')), z2 = Math.round(getValue('p-z2'));
    const f1 = getValue('p-rpm') / 60, sev = getValue('p-sev'), noise = getValue('p-noise');
    const { x, gm } = signal(fault, z1, z2, f1, sev, noise);
    const spec = amplitudeSpectrum(x, FS, 'hann');
    const gmfPk = peakIn(spec.f, spec.amp, gm.gmf - 2, gm.gmf + 2);
    const sbF = fault === 'gear-tooth' ? gm.f2 : f1;
    const sbs = [-1, 1].map(s => peakIn(spec.f, spec.amp, gm.gmf + s * sbF - 1, gm.gmf + s * sbF + 1)?.amp || 0);
    const sbRatio = (sbs[0] + sbs[1]) / 2 / Math.max(gmfPk?.amp || 1e-12, 1e-12);

    let info = '';
    info += chip('GMF =', `${fmtNum(gm.gmf, 4)} Hz`);
    info += chip('Piñón f₁ =', `${fmtNum(f1, 4)} Hz`);
    info += chip('Rueda f₂ =', `${fmtNum(gm.f2, 4)} Hz`);
    info += chip('Relación =', `${fmtNum(gm.ratio, 4)} : 1`);
    info += chip('Diente cazador f<sub>ht</sub> =', `${fmtNum(gm.fht, 4)} Hz (cada ${fmtNum(1 / gm.fht, 4)} s)`);
    info += chip('Factor común n<sub>a</sub> =', String(gm.na));
    info += chip('Banda lateral / GMF =', fmtNum(sbRatio, 3));
    info += gm.gmf * 3 > FS / 2 ? badge('3×GMF supera fs/2: sube fs o baja la velocidad', 'warn')
      : fault === 'good' ? badge('Sano: GMF y armónicos con pocas bandas laterales', 'ok')
        : badge({ wear: 'Desgaste: suben 2×GMF y 3×GMF', ecc: 'Excentricidad: bandas a ±f₁ alrededor de la GMF',
          'pinion-tooth': 'Diente roto: familia ancha de bandas a f₁ y pico en el cepstrum en 1/f₁',
          'gear-tooth': 'Diente roto en la rueda: bandas a f₂ y pico del cepstrum en 1/f₂',
          misalign: 'Desalineación: 2×GMF alta y bandas a 2×f₁' }[fault], 'case');
    page.info.innerHTML = info;

    const tab = page.activeTab();
    const vl = (f, color, dash = 'dot') => ({ type: 'line', x0: f, x1: f, yref: 'paper', y0: 0, y1: 1, line: { color, width: 1, dash } });
    if (tab === 'spec') {
      const lim = spec.f.findIndex(f => f > Math.min(FS / 2, 3.6 * gm.gmf));
      const end = lim < 0 ? spec.f.length : lim;
      plotGeneric('plot-spec', [{ x: spec.f.slice(0, end), y: spec.amp.slice(0, end), name: 'Espectro', color: '#00e676', width: 1 }], {
        title: 'Espectro de aceleración', xLabel: 'Frecuencia (Hz)', yLabel: 'Aceleración (g pk)', yType: 'log',
        shapes: [1, 2, 3].map(h => vl(h * gm.gmf, '#ff6b35', 'dash')),
        annotations: [1, 2, 3].map(h => ({ x: h * gm.gmf, yref: 'paper', y: 1, text: `${h}×GMF`, showarrow: false, font: { size: 10, color: '#ff6b35' } })),
      });
    } else if (tab === 'zoom') {
      const span = 8.5 * Math.max(f1, gm.f2);
      const idx = spec.f.map((f, i) => (Math.abs(f - gm.gmf) <= span ? i : -1)).filter(i => i >= 0);
      const shapes = [];
      for (let k = -8; k <= 8; k++) if (k) shapes.push(vl(gm.gmf + k * sbF, fault === 'gear-tooth' ? '#b388ff' : '#ffd740'));
      shapes.push(vl(gm.gmf, '#ff6b35', 'dash'));
      plotGeneric('plot-zoom', [{ x: idx.map(i => spec.f[i]), y: idx.map(i => spec.amp[i]), name: 'Espectro', color: '#00e676', width: 1 }], {
        title: `Zoom alrededor de la GMF (cursores cada ${fault === 'gear-tooth' ? 'f₂' : 'f₁'})`, xLabel: 'Frecuencia (Hz)', yLabel: 'Aceleración (g pk)', yType: 'log', shapes,
      });
    } else if (tab === 'ceps') {
      const c = cepstrum(x);
      const qMax = Math.min(N / 2, Math.round(1.3 * FS / Math.min(f1, gm.f2)));
      const q = [], cv = [];
      for (let i = 20; i < qMax; i++) { q.push(1000 * i / FS); cv.push(c[i]); }
      plotGeneric('plot-ceps', [{ x: q, y: cv, name: 'Cepstrum real', color: '#b388ff', width: 1 }], {
        title: 'Cepstrum: familias de bandas laterales → un pico en la quefrencia 1/f', xLabel: 'Quefrencia (ms)', yLabel: 'Cepstrum',
        shapes: [vl(1000 / f1, '#ffd740', 'dash'), vl(1000 / gm.f2, '#b388ff', 'dash')],
        annotations: [{ x: 1000 / f1, yref: 'paper', y: 1, text: '1/f₁', showarrow: false, font: { size: 11, color: '#ffd740' } },
          { x: 1000 / gm.f2, yref: 'paper', y: 0.92, text: '1/f₂', showarrow: false, font: { size: 11, color: '#b388ff' } }],
      });
    } else {
      // time-synchronous average over pinion revolutions (resampled by interpolation)
      const shaft = fault === 'gear-tooth' ? gm.f2 : f1;
      const per = 256, revs = Math.floor((N / FS) * shaft);
      const avg = new Float64Array(per);
      for (let r = 0; r < revs; r++) {
        for (let k = 0; k < per; k++) {
          const t = (r + k / per) / shaft, s = t * FS, i0 = Math.floor(s);
          if (i0 + 1 >= N) continue;
          avg[k] += (x[i0] + (s - i0) * (x[i0 + 1] - x[i0])) / revs;
        }
      }
      const raw = Array.from({ length: per }, (_, k) => { const s = (k / per) / shaft * FS, i0 = Math.floor(s); return x[i0] + (s - i0) * (x[i0 + 1] - x[i0]); });
      const deg = Array.from({ length: per }, (_, k) => 360 * k / per);
      plotGeneric('plot-tsa', [
        { x: deg, y: raw, name: 'Una vuelta sin promediar', color: '#555', width: 1 },
        { x: deg, y: Array.from(avg), name: `Promedio de ${revs} vueltas`, color: '#00d4ff', width: 1.6 },
      ], { title: `Promedio sincrónico con la vuelta del ${fault === 'gear-tooth' ? 'eje de la rueda' : 'piñón'}`, xLabel: 'Ángulo del eje (°)', yLabel: 'Aceleración (g)' });
    }
  }
  simulate();
  return () => { live.cancel(); TABS.forEach(t => purge(`plot-${t.id}`)); };
}
