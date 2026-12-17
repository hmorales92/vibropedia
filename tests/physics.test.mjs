// Pruebas de física de Vibropedia (node --test). Sin dependencias.
import test from 'node:test';
import assert from 'node:assert/strict';

import { solve, extractComponent } from '../js/engine/ode-solver.js';
import { fourierCoefficients, reconstructSignal, exactWaveform } from '../js/engine/fourier.js';
import { sigmaWhiteAnalytic, sigmaNumeric, synthesisAmplitude } from '../js/engine/random-vibration.js';
import { rotorTimeStep, nonlinearTimeStep } from '../js/engine/timestep.js';
import { linearReferenceRhs, naturalFrequency } from '../js/engine/nonlinear.js';
import { participationPercent } from '../js/engine/modal.js';
import { buildChainMatricesN, solveEigenNxN } from '../js/engine/eigenNdof.js';
import { speedRegion } from '../js/engine/rotor.js';
import { denHartogOptimum, absorberAmplitudes } from '../js/engine/absorber.js';

const close = (a, b, rel, msg) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${msg}: ${a} vs ${b} (tol ${rel * 100}%)`);
const maxAbs = arr => arr.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// ---------- 1. Vibración aleatoria: una sola convención de PSD ----------
test('aleatoria: σ numérico = σ analítico para ruido blanco (misma convención)', () => {
  const m = 1, wn = 10, zeta = 0.05, S0 = 0.1;
  const k = m * wn * wn, c = 2 * m * wn * zeta;
  const analytic = sigmaWhiteAnalytic(S0, m, k, c);
  const numeric = sigmaNumeric(() => S0, m, k, c, 50 * wn);
  close(numeric, analytic, 0.02, 'σ numérico vs analítico');
});

test('aleatoria: integral numérica precisa con poco amortiguamiento (ζ = 0.01)', () => {
  const m = 1, wn = 10, zeta = 0.01, S0 = 0.1;
  const k = m * wn * wn, c = 2 * m * wn * zeta;
  close(sigmaNumeric(() => S0, m, k, c, 5 * wn), sigmaWhiteAnalytic(S0, m, k, c), 0.02, 'σ con ζ=0.01');
});

test('aleatoria: la fuerza sintetizada tiene la varianza que dice su PSD', () => {
  // PSD bilateral S0 en ω: σF² = ∫_{-ωmax}^{ωmax} S0 dω = 2·S0·ωmax.
  // Cada coseno a·cos(ωi t + φ) aporta a²/2 de varianza.
  const S0 = 0.1, wMax = 50, n = 200, dw = wMax / n;
  const varSynth = n * synthesisAmplitude(S0, dw) ** 2 / 2;
  close(varSynth, 2 * S0 * wMax, 1e-9, 'varianza de la fuerza');
});

// ---------- 2. Paso de tiempo de RK4 debe respetar ωn ----------
test('rotor: a baja velocidad y cojinetes rígidos la integración no diverge', () => {
  const m = 1, k = 50000, c = 20, me = 0.05, rpm = 10;
  const w = rpm * 2 * Math.PI / 60, wn = Math.sqrt(k / m);
  const dt = rotorTimeStep(w, wn);
  const f = (t, s) => [s[1], (me * w * w * Math.cos(w * t) - c * s[1] - k * s[0]) / m];
  const sol = solve(f, [0, 0], [0, 20 * 2 * Math.PI / w], dt);
  const x = extractComponent(sol.y, 0);
  const xss = me * w * w / Math.hypot(k - m * w * w, c * w);
  assert.ok(Number.isFinite(maxAbs(x)) && maxAbs(x) < 10 * xss,
    `max|x| = ${maxAbs(x)} (estacionaria ${xss}); ωn·dt = ${(wn * dt).toFixed(2)}`);
});

test('no lineal: excitación lenta con resorte rígido no diverge', () => {
  const m = 0.1, k = 200, c = 0.1, F0 = 5, w = 0.1;
  const wn = Math.sqrt(k / m);
  const dt = nonlinearTimeStep(w, wn);
  const f = (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - k * y[0] - 10 * y[0] ** 3) / m];
  const sol = solve(f, [0.5, 0], [0, 2 * 2 * Math.PI / w], dt);
  const x = extractComponent(sol.y, 0);
  assert.ok(Number.isFinite(maxAbs(x)) && maxAbs(x) < 1, `max|x| = ${maxAbs(x)}; ωn·dt = ${(wn * dt).toFixed(2)}`);
});

// ---------- 3. Serie de Fourier del diente de sierra ----------
test('Fourier: la serie del diente de sierra reproduce la onda exacta dibujada', () => {
  const A = 1, f = 1, T = 1 / f;
  const ts = [0.1, 0.25, 0.4, 0.6, 0.75, 0.9].map(x => x * T);
  const exact = exactWaveform('sawtooth', A, f, ts);
  const series = reconstructSignal(fourierCoefficients('sawtooth', A), f, 400, ts);
  ts.forEach((t, i) =>
    assert.ok(Math.abs(series[i] - exact[i]) < 0.02, `t=${t}: serie ${series[i].toFixed(3)} vs exacta ${exact[i].toFixed(3)}`));
});

test('Fourier: cuadrada y triangular coinciden con la onda exacta', () => {
  for (const type of ['square', 'triangle']) {
    const ts = [0.1, 0.25, 0.4, 0.6, 0.75, 0.9];
    const exact = exactWaveform(type, 2, 1, ts);
    const series = reconstructSignal(fourierCoefficients(type, 2), 1, 400, ts);
    ts.forEach((t, i) => assert.ok(Math.abs(series[i] - exact[i]) < 0.02, `${type} t=${t}`));
  }
});

// ---------- 4. Péndulo: referencia lineal y ωn ----------
test('péndulo: la referencia lineal es θ\'\' = -(g/L)θ y ωn = √(g/L)', () => {
  const p = { m: 1, c: 0, k: 20, F0: 0, w: 1 };
  const acc = linearReferenceRhs('pendulum', p)(0, [0.1, 0])[1];
  close(acc, -9.81 * 0.1, 1e-6, 'aceleración lineal del péndulo');
  close(naturalFrequency('pendulum', p), Math.sqrt(9.81), 1e-6, 'ωn del péndulo');
});

// ---------- 5. Análisis modal: masa modal efectiva ----------
function chain(N, m, k) {
  const st = new Array(N + 1).fill(k); st[N] = 0;
  const { M, K } = buildChainMatricesN(new Array(N).fill(m), st);
  return { M, K, masses: new Array(N).fill(m), ...solveEigenNxN(M, K) };
}

test('modal: el % de participación no depende de cómo se normalizan los modos', () => {
  const { phi, masses } = chain(4, 2, 200);
  const scaled = phi.map((p, r) => p.map(v => v * (r + 1) * 3));
  const a = participationPercent(phi, masses);
  const b = participationPercent(scaled, masses);
  a.forEach((v, r) => assert.ok(Math.abs(v - b[r]) < 1e-9, `modo ${r + 1}: ${v.toFixed(2)}% vs ${b[r].toFixed(2)}%`));
});

test('modal: las masas modales efectivas suman el 100 % de la masa', () => {
  const { phi, masses } = chain(5, 1.5, 300);
  const sum = participationPercent(phi, masses).reduce((s, v) => s + v, 0);
  close(sum, 100, 1e-9, 'suma de %');
  // Cadena empotrada-libre de 3 masas iguales: modo 1 ≈ 91.4 % (valor conocido)
  const c3 = chain(3, 1, 1);
  close(participationPercent(c3.phi, c3.masses)[0], 91.41, 1e-3, 'modo 1 de 3 masas');
});

// ---------- 6. Rotor: región de velocidad ----------
test('rotor: 0.8 ≤ r < 0.9 sigue siendo subcrítico', () => {
  assert.equal(speedRegion(0.5), 'subcritico');
  assert.equal(speedRegion(0.85), 'subcritico');
  assert.equal(speedRegion(0.95), 'critica');
  assert.equal(speedRegion(1.5), 'supercritico');
});

// ---------- 7. Absorsor: óptimo de Den Hartog ----------
test('absorsor: el diseño de Den Hartog deja picos iguales de |X1|/Xst ≈ √(1+2/μ)', () => {
  const m1 = 10, k1 = 1000, m2 = 1;
  const mu = m2 / m1, w1 = Math.sqrt(k1 / m1);
  const opt = denHartogOptimum(m1, k1, m2);
  let peak = 0;
  for (let w = 0.3 * w1; w <= 2 * w1; w += 0.0005 * w1) {
    peak = Math.max(peak, absorberAmplitudes(m1, k1, m2, opt.k2, opt.c2, 1, w).X1 * k1);
  }
  close(peak, Math.sqrt(1 + 2 / mu), 0.03, 'pico máximo de Den Hartog');
});

// ---------- 8. Coulomb: pegado-deslizamiento sin vibración espuria ----------
import { solveCoulomb, nonlinearRhs, divergenceIndex } from '../js/engine/nonlinear.js';
test('Coulomb: la amplitud baja 2μN/k cada medio ciclo y la masa queda pegada', () => {
  const m = 1, k = 100, muN = 5, dt = 0.001;
  const sol = solveCoulomb({ m, c: 0, k, muN, F0: 0, w: 1 }, [1.02, 0], 10, dt);
  const x = sol.y.map(s => s[0]);
  const v = sol.y.map(s => s[1]);
  // Extremos (v cambia de signo o se anula)
  const peaks = [x[0]];
  for (let i = 1; i < x.length - 1; i++) {
    if (v[i] === 0 && v[i - 1] !== 0) peaks.push(x[i]);
  }
  for (let j = 1; j < 5; j++) {
    close(Math.abs(peaks[j - 1]) - Math.abs(peaks[j]), 2 * muN / k, 0.02, `decremento ${j}`);
  }
  const last = x.length - 1;
  assert.ok(Math.abs(x[last]) <= muN / k + 1e-9, `queda dentro de la banda muerta: ${x[last]}`);
  assert.equal(v[last], 0, 'velocidad final exactamente cero (pegada)');
  close(x[last], 0.02, 0.05, 'posición final');
  assert.ok(sol.stuck[last]);
});

test('Duffing con α<0 grande: se detecta que la respuesta escapa', () => {
  const f = nonlinearRhs('duffing', { m: 1, c: 0.1, k: 20, alpha: -100, F0: 5, w: 4 });
  const sol = solve(f, [2, 0], [0, 10], 0.001);
  assert.ok(divergenceIndex(extractComponent(sol.y, 0)) > 0);
});

// ---------- 9. Realización estacionaria ----------
import { synthesizeStationary } from '../js/engine/random-vibration.js';
test('aleatoria: la realización sintetizada tiene el σ teórico (sin transitorio)', () => {
  const m = 1, k = 100, c = 1, S0 = 0.1;
  const s = synthesizeStationary({ m, k, c, Sff: w => (w <= 50 ? S0 : 0), wMax: 50, tEnd: 300, dt: 0.01, seed: 3 });
  const rms = Math.sqrt(s.x.reduce((a, v) => a + v * v, 0) / s.x.length);
  close(rms, sigmaWhiteAnalytic(S0, m, k, c), 0.05, 'σ de la muestra');
});

// ---------- 10. Rotor de Jeffcott: respuesta estacionaria ----------
import { unbalanceResponse } from '../js/engine/rotor.js';
function rotorOde({ m, kx, ky, c, me, omega }) {
  const F = me * omega * omega;
  return (t, s) => [s[1], (F * Math.cos(omega * t) - c * s[1] - kx * s[0]) / m,
    s[3], (F * Math.sin(omega * t) - c * s[3] - ky * s[2]) / m];
}
test('rotor: la amplitud y fase analíticas coinciden con la integración', () => {
  const p = { m: 10, kx: 10000, ky: 20000, c: 40, me: 0.05, omega: 40 };
  const r = unbalanceResponse({ ...p, cx: p.c, cy: p.c });
  const T = 2 * Math.PI / p.omega;
  const dt = T / 400;
  const sol = solve(rotorOde(p), [0, 0, 0, 0], [0, 200 * T], dt); // transitorio τ = 2m/c = 0.5 s
  const n = sol.t.length - 1;
  // En t = 200T (ωt múltiplo de 2π): x = Re X, y = Re Y
  close(sol.y[n][0], r.X.re, 0.01, 'x en la marca de fase');
  close(sol.y[n][2], r.Y.re, 0.01, 'y en la marca de fase');
});
test('rotor: cojinetes isótropos dan precesión directa circular; entre críticas es inversa', () => {
  const iso = unbalanceResponse({ m: 10, kx: 1e4, ky: 1e4, cx: 20, cy: 20, me: 0.05, omega: 20 });
  assert.equal(iso.precession, 'directa');
  assert.ok(iso.Rb < 1e-12 * iso.Rf);
  close(iso.Rf, iso.ampX, 1e-9, 'radio = amplitud');
  // ωx = 31.6, ωy = 44.7 rad/s: a 38 rad/s gira entre las dos críticas
  const between = unbalanceResponse({ m: 10, kx: 1e4, ky: 2e4, cx: 1, cy: 1, me: 0.05, omega: 38 });
  assert.equal(between.precession, 'inversa');
});

// ---------- 11. Integral de Duhamel ----------
import { impulseResponse, duhamel, stepResponse } from '../js/engine/sdof.js';
test('Duhamel: la convolución con h(t) reproduce la respuesta exacta al escalón', () => {
  const m = 2, k = 50, c = 4, F0 = 10, dt = 0.002;
  const t = Array.from({ length: 2001 }, (_, i) => i * dt);
  const h = t.map(tt => impulseResponse(m, c, k, tt));
  const x = duhamel(t.map(() => F0), h, dt);
  [0.5, 1, 2, 4].forEach(tt => {
    const i = Math.round(tt / dt);
    close(x[i], stepResponse(m, c, k, F0, tt), 2e-3, `x(${tt})`);
  });
});
test('h(t) es continua al pasar por amortiguamiento crítico', () => {
  const m = 1, k = 100, cCrit = 2 * Math.sqrt(k * m);
  [0.05, 0.2, 0.5].forEach(t => {
    close(impulseResponse(m, cCrit * 0.9999, k, t), impulseResponse(m, cCrit, k, t), 1e-3, `ζ<1, t=${t}`);
    close(impulseResponse(m, cCrit * 1.0001, k, t), impulseResponse(m, cCrit, k, t), 1e-3, `ζ>1, t=${t}`);
  });
});

import { sdofMaxRate, sdofFreeWindow } from '../js/engine/sdof.js';
import { solve as solveOde } from '../js/engine/ode-solver.js';
test('vibración libre: el paso fijo de 0.005 s diverge con m pequeña y c grande; el paso elegido no', () => {
  const m = 0.1, k = 500, c = 100; // ζ ≈ 7.1, raíz rápida ≈ 995 1/s
  const f = (t, y) => [y[1], -(c / m) * y[1] - (k / m) * y[0]];
  const viejo = solveOde(f, [0.1, 0], [0, 10], 0.005);
  assert.ok(!Number.isFinite(viejo.y.at(-1)[0]), 'con dt = 0.005 s la solución explota (NaN)');
  assert.ok(sdofMaxRate(m, c, k) * 0.005 > 2.8, 'λ·dt supera el límite de estabilidad de RK4');
  const { tEnd, dt } = sdofFreeWindow(m, c, k);
  const nuevo = solveOde(f, [0.1, 0], [0, tEnd], dt);
  const x = nuevo.y.map(r => r[0]);
  assert.ok(x.every(Number.isFinite));
  assert.ok(Math.max(...x.map(Math.abs)) <= 0.1 + 1e-9, 'la respuesta sobreamortiguada nunca supera x0');
  // exact solution at t = 0.05 s
  const wn = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m)), s = wn * Math.sqrt(z * z - 1);
  const r1 = -z * wn + s, r2 = -z * wn - s, A = 0.1 * r2 / (r2 - r1), B = 0.1 - A;
  const i = Math.round(0.05 / dt);
  assert.ok(Math.abs(x[i] - (A * Math.exp(r1 * i * dt) + B * Math.exp(r2 * i * dt))) < 1e-6);
});
