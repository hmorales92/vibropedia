// Pruebas de los motores de los niveles 6 a 9 (node --test). Cada valor
// esperado sale de una solución exacta, de una identidad o de un valor
// publicado (se cita la fuente en cada prueba).
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  fft, windowStats, amplitudeSpectrum, aliasFrequency, rms, envelope, fullSpectrum,
  synchronousVector, peakIn,
} from '../js/engine/signal.js';
import {
  bearingFrequencies, gearFrequencies, ISO_VELOCITY, zoneOf, isoShaftBoundaries, isoAlarmTrip,
  overallRms, jeffcott1X,
} from '../js/engine/machine.js';
import {
  cantileverStiffness, whirlFrequencies, forwardCriticals, overhungUnbalance, whirlThreshold,
  rigidWhirlRoots, flexibleWhirlRoots, thresholdSpeed, maxGrowth, simulateWhirl,
  balanceSinglePlane, balanceTwoPlane, rotorResponse, splitWeight,
  torsionalModes, twoInertiaFrequency, shaftTorsionalStiffness, torsionalForced, diskProps,
} from '../js/engine/rotordyn.js';
import {
  logDecrement, zetaFromLogDec, halfPowerPoints, zetaHalfPower, sdofAmp, chainModel, receptance,
  halfSinePulse, halfSineFirstZero, impactTest, fnFromDeflection, transmissibility,
  deflectionForIsolation,
} from '../js/engine/modaltest.js';
import { solveEigen2x2 } from '../js/engine/eigen2dof.js';
import { polar, toPolar, cmul, cadd } from '../js/engine/poly.js';

const close = (a, b, rel, msg) =>
  assert.ok(Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-300), `${msg}: ${a} vs ${b} (tol ${rel * 100}%)`);
const near = (a, b, abs, msg) => assert.ok(Math.abs(a - b) <= abs, `${msg}: ${a} vs ${b} (±${abs})`);

const sine = (n, fs, f, A = 1, ph = 0) => Float64Array.from({ length: n }, (_, i) => A * Math.cos(2 * Math.PI * f * i / fs + ph));

// ---------- Señales ----------
test('fft: Parseval (energía en tiempo = energía en frecuencia / N)', () => {
  const n = 1024, x = Float64Array.from({ length: n }, (_, i) => Math.sin(i * 0.37) + 0.3 * Math.cos(i * 1.9));
  const re = Float64Array.from(x), im = new Float64Array(n);
  fft(re, im);
  let et = 0, ef = 0;
  for (let i = 0; i < n; i++) { et += x[i] ** 2; ef += re[i] ** 2 + im[i] ** 2; }
  close(ef / n, et, 1e-12, 'Parseval');
  fft(re, im, true);
  near(Math.max(...re.map((v, i) => Math.abs(v - x[i]))), 0, 1e-12, 'FFT inversa');
});

test('ventanas: ganancia coherente y ancho de banda de ruido (Heinzel et al. 2002)', () => {
  const r = windowStats('rect'), h = windowStats('hann'), f = windowStats('flattop');
  close(r.coherentGain, 1, 1e-12, 'rect CG'); close(r.enbw, 1, 1e-12, 'rect ENBW');
  close(h.coherentGain, 0.5, 1e-12, 'Hann CG'); close(h.enbw, 1.5, 1e-9, 'Hann ENBW');
  close(f.coherentGain, 1 / 4.636, 1e-9, 'flat top CG');
  close(f.enbw, 3.7702, 2e-3, 'flat top FTSRS ENBW');
});

test('espectro: amplitud correcta en el centro de una línea y pérdida por festoneo', () => {
  const n = 4096, fs = 4096;
  close(peakIn(...Object.values(amplitudeSpectrum(sine(n, fs, 100, 2), fs, 'hann')).slice(0, 2), 90, 110).amp, 2, 1e-9, 'Hann en línea');
  // a medio camino entre dos líneas: rect pierde 3.92 dB (2/π), Hann 1.42 dB, flat top < 0.01 dB
  const off = sine(n, fs, 100.5);
  const pk = w => { const s = amplitudeSpectrum(off, fs, w); return peakIn(s.f, s.amp, 95, 105).amp; };
  close(pk('rect'), 2 / Math.PI, 3e-3, 'rect medio bin');
  close(pk('hann'), 10 ** (-1.4236 / 20), 2e-3, 'Hann medio bin');
  close(pk('flattop'), 1, 2e-3, 'flat top medio bin');
});

test('alias: frecuencia aparente al muestrear (pliegue en fs/2)', () => {
  assert.equal(aliasFrequency(900, 1000), 100);
  assert.equal(aliasFrequency(1100, 1000), 100);
  assert.equal(aliasFrequency(480, 1000), 480);
  assert.equal(aliasFrequency(2600, 1000), 400);
  // la FFT de un seno de 900 Hz muestreado a 1000 Hz muestra 100 Hz
  const n = 1000, x = sine(1024, 1000, 900);
  const s = amplitudeSpectrum(x, 1000, 'hann');
  near(peakIn(s.f, s.amp, 0, 500).f, 100, 1000 / 1024, 'pico alias');
  assert.ok(n > 0);
});

test('envolvente: recupera la modulación de una señal AM', () => {
  const n = 8192, fs = 8192, fc = 1500, fm = 64;
  const x = Float64Array.from({ length: n }, (_, i) => (1 + 0.5 * Math.cos(2 * Math.PI * fm * i / fs)) * Math.cos(2 * Math.PI * fc * i / fs));
  const env = envelope(x, fs, 1000, 2000);
  const s = amplitudeSpectrum(env, fs, 'hann');
  close(s.amp[0], 1, 2e-3, 'media de la envolvente');
  close(peakIn(s.f, s.amp, 50, 80).amp, 0.5, 2e-3, 'línea de modulación');
});

test('espectro completo: precesión directa en frecuencia positiva, inversa en negativa', () => {
  const n = 1024, fs = 1024, f = 32;
  const x = sine(n, fs, f), yF = sine(n, fs, f, 1, -Math.PI / 2), yR = sine(n, fs, f, 1, Math.PI / 2);
  const fwd = fullSpectrum(x, yF, fs), rev = fullSpectrum(x, yR, fs);
  near(peakIn(fwd.f, fwd.amp, -500, 500).f, 32, 1e-9, 'directa'); close(peakIn(fwd.f, fwd.amp, -500, 500).amp, 1, 1e-9, 'radio');
  near(peakIn(rev.f, rev.amp, -500, 500).f, -32, 1e-9, 'inversa');
});

test('vector 1X: amplitud y retraso de fase (convención Bently Nevada)', () => {
  const v = synchronousVector(sine(2048, 2048, 16, 3, -60 * Math.PI / 180), 2048, 16);
  close(v.amp, 3, 1e-9, 'amplitud'); close(v.lag, 60, 1e-9, 'retraso');
  close(rms(sine(4096, 4096, 64, 2)), Math.SQRT2, 1e-9, 'RMS de un seno');
});

// ---------- Máquinas ----------
test('rodamiento 6205 (datos del CWRU Bearing Data Center): BPFI, BPFO, FTF, BSF', () => {
  const b = bearingFrequencies({ n: 9, d: 0.3126, D: 1.537 }, 1);
  close(b.bpfi, 5.4152, 1e-4, 'BPFI'); close(b.bpfo, 3.5848, 1e-4, 'BPFO');
  close(b.ftf, 0.39828, 1e-4, 'FTF');
  close(2 * b.bsf, 4.7135, 1e-4, 'BSF (el CWRU lista 2·BSF)');
  close(b.bpfi + b.bpfo, 9, 1e-12, 'BPFI + BPFO = N·fr');
});

test('engranes: GMF y frecuencia de diente cazador (Randall 2011)', () => {
  const g = gearFrequencies(10, 15, 30);
  assert.equal(g.gmf, 300); close(g.f2, 20, 1e-12, 'f2');
  close(g.fht, 10, 1e-12, 'f_ht = fr1/3 con 10 y 15 dientes');
  close(gearFrequencies(23, 61, 50).fht, 23 * 50 / (23 * 61), 1e-12, 'primos entre sí');
});

test('ISO 20816-3: zonas de velocidad, desplazamiento de eje y alarmas', () => {
  const g1 = ISO_VELOCITY[1].rigid;
  assert.equal(zoneOf(2.0, g1), 'A'); assert.equal(zoneOf(3.0, g1), 'B');
  assert.equal(zoneOf(6.0, g1), 'C'); assert.equal(zoneOf(8.0, g1), 'D');
  const s = isoShaftBoundaries(3600);
  close(s[0], 80, 1e-12, 'A/B a 3600 r/min'); close(s[1], 150, 1e-12, 'B/C'); close(s[2], 220, 1e-12, 'C/D');
  const a = isoAlarmTrip(2.0, g1);
  close(a.alarm, 3.125, 1e-12, 'alarma'); close(a.trip, 8.875, 1e-12, 'disparo');
  close(isoAlarmTrip(5.0, g1).alarm, 5.625, 1e-12, 'alarma limitada a 1.25·B/C');
  close(overallRms([3, 4]), 5, 1e-12, 'global RMS');
});

test('Jeffcott 1X: en la crítica la fase es 90° y la amplitud 1/(2ζ)', () => {
  const j = jeffcott1X(1, 0.05);
  close(j.amp, 10, 1e-12, 'amplitud'); close(j.lag * 180 / Math.PI, 90, 1e-12, 'fase');
  close(jeffcott1X(20, 0.05).amp, 1, 5e-3, 'supercrítico → e');
});

// ---------- Rotodinámica ----------
const shaft = { E: 2.07e11, d: 0.05, L: 0.6 };
const I = Math.PI * shaft.d ** 4 / 64;
const Kc = cantileverStiffness(shaft.E, I, shaft.L);

test('rotor en voladizo: sin giro, masa puntual → ω = √(3EI/(mL³))', () => {
  const m = 20;
  const w = whirlFrequencies(Kc, { m, Id: 1e-9, Ip: 0 }, 0);
  close(w.forward[0], Math.sqrt(3 * shaft.E * I / (m * shaft.L ** 3)), 1e-6, 'primera');
});

test('rotor en voladizo: sin giro coincide con el problema de autovalores 2×2', () => {
  const disk = diskProps(0.4, 0.04);
  const w = whirlFrequencies(Kc, disk, 0);
  const e = solveEigen2x2([disk.m, disk.Id], [[Kc.k11, Kc.k12], [Kc.k12, Kc.k22]]);
  close(w.forward[0], e.omega[0], 1e-8, 'modo 1'); close(w.forward[1], e.omega[1], 1e-8, 'modo 2');
  close(w.backward[0], e.omega[0], 1e-8, 'inverso = directo sin giro');
});

test('efecto giroscópico: rigidiza la precesión directa y ablanda la inversa', () => {
  const disk = diskProps(0.4, 0.04);
  const w0 = whirlFrequencies(Kc, disk, 0), w = whirlFrequencies(Kc, disk, 600);
  assert.ok(w.forward[0] > w0.forward[0] && w.forward[1] > w0.forward[1], 'directa sube');
  assert.ok(w.backward[0] < w0.backward[0] && w.backward[1] < w0.backward[1], 'inversa baja');
  // cada raíz cumple la ecuación característica
  for (const om of [...w.forward, ...w.backward.map(x => -x)]) {
    const res = (Kc.k11 - disk.m * om * om) * (Kc.k22 - disk.Id * om * om + disk.Ip * 600 * om) - Kc.k12 ** 2;
    near(res / (Kc.k11 * Kc.k22), 0, 1e-8, 'residuo');
  }
});

test('críticas directas: un disco (Ip > Id) tiene una sola; es el cruce con 1X', () => {
  const disk = diskProps(0.4, 0.04);
  assert.ok(disk.Ip > disk.Id);
  const cr = forwardCriticals(Kc, disk);
  assert.equal(cr.length, 1);
  const w = whirlFrequencies(Kc, disk, cr[0]);
  near(Math.min(...w.forward.map(x => Math.abs(x - cr[0]))) / cr[0], 0, 1e-7, 'ω = Ω');
  const drum = { m: disk.m, Ip: 0.2 * disk.Id, Id: disk.Id };
  assert.equal(forwardCriticals(Kc, drum).length, 2, 'un tambor largo tiene dos');
});

test('desbalance en voladizo: a baja velocidad, flexibilidad estática L³/(3EI)', () => {
  const disk = diskProps(0.4, 0.04);
  const O = 1, mu = 1e-3;
  const r = overhungUnbalance(Kc, disk, { mu, c: 0 }, O);
  close(r.amp, mu * O * O * shaft.L ** 3 / (3 * shaft.E * I), 1e-3, 'amplitud');
  assert.ok(r.lag < 1 || r.lag > 359, 'en fase con el pesado');
});

test('oil whirl: umbral exacto Ω = √(K/M)/λ del modelo de Bently-Muszynska', () => {
  const M = 50, D = 4000, K = 1.5e6, lambda = 0.48;
  const th = whirlThreshold(K, M, lambda);
  const r = rigidWhirlRoots(M, D, K, lambda, th);
  near(maxGrowth(r) / Math.sqrt(K / M), 0, 1e-9, 'Re(s) = 0 en el umbral');
  close(Math.max(...r.map(z => z.im)), Math.sqrt(K / M), 1e-9, 'frecuencia del remolino = √(K/M)');
  // eje muy rígido: el modelo de dos estaciones vuelve al rígido
  const thFlex = thresholdSpeed(O => flexibleWhirlRoots({ M, Ks: 1e13, Ds: 0, Kb: K, Db: D, lambda }, O), 3 * th);
  close(thFlex, th, 1e-3, 'eje rígido');
});

test('oil whirl y oil whip (simulación no lineal, valores didácticos)', () => {
  const p = { M: 50, Ks: 1e7, Ds: 200, K0: 1.5e6, D0: 4e3, lambda: 0.48, clearance: 150e-6, mu: 2.5e-4 };
  const sub = rpm => {
    const O = rpm * Math.PI / 30, s = simulateWhirl(p, O, { revs: 64 });
    const fs = fullSpectrum(s.x2, s.y2, s.fs), f1 = O / (2 * Math.PI);
    const pk = peakIn(fs.f, fs.amp, 0.1 * f1, 0.9 * f1), one = peakIn(fs.f, fs.amp, 0.97 * f1, 1.03 * f1);
    return { ratio: pk.f / f1, hz: pk.f, strong: pk.amp > 3 * one.amp };
  };
  assert.equal(sub(2500).strong, false, 'debajo del umbral no hay subsíncrona');
  const w = sub(6000);
  assert.ok(w.strong && w.ratio > 0.44 && w.ratio < 0.5, `whirl ≈ λ·X (${w.ratio})`);
  const wh = sub(12000);
  close(wh.hz, Math.sqrt(p.Ks / p.M) / (2 * Math.PI), 0.08, 'whip se fija cerca de la natural del eje');
});

test('balanceo: los coeficientes de influencia anulan la vibración (sin ruido)', () => {
  const H = [[polar(2.0, 40), polar(0.7, 200)], [polar(0.6, 160), polar(1.8, 75)]];
  const U = [{ amp: 8, deg: 30 }, { amp: 5, deg: 250 }];
  const Hp = H.map(r => r.map(toPolar));
  const V0 = rotorResponse(Hp, U, [{ amp: 0, deg: 0 }, { amp: 0, deg: 0 }]);
  const T1 = { amp: 10, deg: 0 }, T2 = { amp: 10, deg: 90 };
  const V1 = rotorResponse(Hp, [T1, null], V0), V2 = rotorResponse(Hp, [null, T2], V0);
  const b = balanceTwoPlane(V0, V1, V2, T1, T2);
  const res = rotorResponse(Hp, [b.W1, b.W2], V0);
  near(res[0].amp, 0, 1e-9, 'residual 1'); near(res[1].amp, 0, 1e-9, 'residual 2');
  close(b.W1.amp, 8, 1e-9, '|W1| = |U1|'); close((b.W1.deg + 180) % 360, 30, 1e-6, 'W1 opuesto al pesado');
  // un plano
  const s = balanceSinglePlane(V0[0], rotorResponse(Hp, [T1, null], V0)[0], T1);
  close(s.H.amp, 2, 1e-9, 'coeficiente de influencia');
  // repartir un peso en dos agujeros conserva el vector
  const parts = splitWeight({ amp: 10, deg: 50 }, 12);
  const sum = toPolar(cadd(polar(parts[0].amp, parts[0].deg), polar(parts[1].amp, parts[1].deg)));
  close(sum.amp, 10, 1e-12, 'suma'); close(sum.deg, 50, 1e-9, 'ángulo');
  assert.deepEqual([parts[0].hole, parts[1].hole], [1, 2]);
  void cmul;
});

test('torsional: dos inercias ω = √(k(J1+J2)/(J1J2)) y modo rígido a 0 Hz', () => {
  const k = shaftTorsionalStiffness(79.3e9, 0.08, 1.2);
  close(k, 79.3e9 * Math.PI * 0.08 ** 4 / (32 * 1.2), 1e-12, 'rigidez del eje');
  const m = torsionalModes([12, 4], [k]);
  near(m.omega[0], 0, 1e-3, 'modo rígido');
  close(m.omega[1], twoInertiaFrequency(12, 4, k), 1e-9, 'modo elástico');
  // par lento: el eje transmite T0·J2/(J1+J2)
  const tw = torsionalForced([12, 4], [k], 0.02, 1000, 0, 0.01 * m.omega[1]);
  close(tw[0], 1000 * 4 / 16 / k, 2e-3, 'torsión cuasiestática');
});

// ---------- Pruebas modales y amortiguamiento ----------
test('decremento logarítmico: δ = 2πζ/√(1−ζ²) (Rao, cap. 2)', () => {
  close(logDecrement(0.05), 0.31455, 1e-4, 'δ con ζ = 0.05');
  close(zetaFromLogDec(logDecrement(0.12)), 0.12, 1e-12, 'inversa');
});

test('medio ancho de banda: puntos exactos a |H|max/√2 y error del estimador', () => {
  for (const z of [0.01, 0.05, 0.15]) {
    const { w1, w2, wp } = halfPowerPoints(z);
    const hmax = sdofAmp(wp, z);
    close(sdofAmp(w1, z), hmax / Math.SQRT2, 1e-10, `ω1 ζ=${z}`);
    close(sdofAmp(w2, z), hmax / Math.SQRT2, 1e-10, `ω2 ζ=${z}`);
  }
  const p = halfPowerPoints(0.02);
  close(zetaHalfPower(p.w1, p.w2, p.wp), 0.02, 1e-3, 'estimador con poco amortiguamiento');
});

test('pulso de medio seno: primer cero del espectro en 3/(2τ)', () => {
  const fs = 20000, n = 8192, tau = 0.002;
  const x = halfSinePulse(1, tau, fs, n);
  const re = Float64Array.from(x), im = new Float64Array(n);
  fft(re, im);
  const mag = k => Math.hypot(re[k], im[k]);
  const k0 = Math.round(halfSineFirstZero(tau) * n / fs);
  let kmin = 1;
  kmin = Math.round(k0 / 2);
  for (let k = kmin; k < 1.3 * k0; k++) if (mag(k) < mag(kmin)) kmin = k;
  near(kmin, k0, 2, 'línea del mínimo');
  close(halfSineFirstZero(tau), 750, 1e-12, '750 Hz');
});

test('prueba de impacto: H1 = FRF analítica y coherencia 1 sin ruido', () => {
  const model = chainModel(3, 1, 1e4, 0.02);
  close(chainModel(1, 2, 800, 0.01).modes[0].w, 20, 1e-9, 'una masa');
  const fs = 1024, n = 32768;
  const r = impactTest(model, { i: 2, j: 2, fs, n, tau: 0.002, averages: 3 });
  for (const mode of model.modes) {
    const k = Math.round(mode.w / (2 * Math.PI) * n / fs);
    const ex = receptance(model, 2, 2, 2 * Math.PI * r.f[k]);
    close(r.H1[k], Math.hypot(ex.re, ex.im), 0.01, `|H1| en el modo de ${(mode.w / 2 / Math.PI).toFixed(1)} Hz`);
    assert.ok(r.coh[k] > 0.999, 'coherencia');
  }
  const noisy = impactTest(model, { i: 2, j: 2, fs, n: 8192, tau: 0.002, averages: 8, noiseX: 0.01 });
  const minCoh = Math.min(...noisy.coh.slice(5, 200));
  assert.ok(minCoh < 0.9, `el ruido baja la coherencia en las antirresonancias (${minCoh})`);
});

test('aislamiento: fn = (1/2π)√(g/δ), T(√2) = 1 y deflexión para aislar', () => {
  close(fnFromDeflection(0.0254), 3.1273, 1e-4, 'δ = 1 in → 3.13 Hz (188 cpm)');
  for (const z of [0, 0.1, 0.5]) close(transmissibility(Math.SQRT2, z), 1, 1e-12, `T(√2) ζ=${z}`);
  const d = deflectionForIsolation(0.9, 30);
  close(transmissibility(30 / fnFromDeflection(d), 0), 0.1, 1e-9, '90 % de aislamiento');
});
