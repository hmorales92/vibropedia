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
