// ===== Experimental modal analysis and damping identification =====
// Impact (hammer) test of a lightly damped structure, FRF estimators,
// coherence, logarithmic decrement and half-power bandwidth. Pure functions.

import { fft, rng, gaussian } from './signal.js';
import { buildChainMatricesN, solveEigenNxN } from './eigenNdof.js';

// ===== Damping identification =====

/** Logarithmic decrement of a free decay: δ = ln(x_i/x_{i+1}) = 2πζ/√(1 − ζ²). */
export const logDecrement = zeta => 2 * Math.PI * zeta / Math.sqrt(1 - zeta * zeta);

/** Damping ratio from the logarithmic decrement: ζ = δ/√(4π² + δ²). */
export const zetaFromLogDec = delta => delta / Math.sqrt(4 * Math.PI * Math.PI + delta * delta);

/** δ measured over n cycles: δ = (1/n)·ln(x_0/x_n). */
export const logDecOverCycles = (x0, xn, n) => Math.log(x0 / xn) / n;

/**
 * Exact half-power frequencies of the displacement FRF of a 1-DOF system
 * (|H| = |H|max/√2, valid for ζ < 1/(2√2)):
 *   (ω/ωn)² = 1 − 2ζ² ∓ 2ζ√(1 − ζ²)
 * The peak is at ωp = ωn√(1 − 2ζ²) with |H|max = 1/(2ζ√(1 − ζ²)·k).
 */
export function halfPowerPoints(zeta, wn = 1) {
  const a = 1 - 2 * zeta * zeta, b = 2 * zeta * Math.sqrt(1 - zeta * zeta);
  return { w1: wn * Math.sqrt(a - b), w2: wn * Math.sqrt(a + b), wp: wn * Math.sqrt(a) };
}

/** Half-power estimate ζ ≈ (ω2 − ω1)/(2·ωp), what an analyst computes from the peak. */
export function zetaHalfPower(w1, w2, wp) {
  return (w2 - w1) / (2 * wp);
}

/** |H(ω)|·k of a 1-DOF system (dynamic amplification). */
export const sdofAmp = (r, zeta) => 1 / Math.hypot(1 - r * r, 2 * zeta * r);

// ===== Structure for the impact test: N masses in a chain =====

/**
 * Modal model of a fixed-free chain of N equal masses (a cantilever-like
 * structure), with modal damping ζ in every mode. Modes are normalised to
 * unit modal mass.
 */
export function chainModel(N, m, k, zeta) {
  const ks = new Array(N + 1).fill(k);
  ks[N] = 0; // free end
  const { M, K } = buildChainMatricesN(new Array(N).fill(m), ks);
  const { omega, phi } = solveEigenNxN(M, K);
  const modes = omega.map((w, r) => {
    const mr = phi[r].reduce((s, v) => s + m * v * v, 0);
    return { w, zeta: Array.isArray(zeta) ? zeta[r] : zeta, phi: phi[r].map(v => v / Math.sqrt(mr)) };
  });
  return { N, m, k, modes };
}

/**
 * Receptance FRF H_ij(ω) = Σ φ_ir φ_jr/(ωr² − ω² + j2ζr ωr ω), m/N.
 * @returns {{re:number, im:number}}
 */
export function receptance(model, i, j, w) {
  let re = 0, im = 0;
  for (const { w: wr, zeta, phi } of model.modes) {
    const a = wr * wr - w * w, b = 2 * zeta * wr * w;
    const d = a * a + b * b;
    const num = phi[i] * phi[j];
    re += num * a / d;
    im -= num * b / d;
  }
  return { re, im };
}

/** Impulse response h_ij(t) (displacement per unit impulse), modal sum. */
export function impulseResponseIJ(model, i, j, t) {
  let h = 0;
  for (const { w: wr, zeta, phi } of model.modes) {
    const wd = wr * Math.sqrt(1 - zeta * zeta);
    h += phi[i] * phi[j] * Math.exp(-zeta * wr * t) * Math.sin(wd * t) / wd;
  }
  return h;
}

/**
 * Half-sine force pulse of peak F and duration tau, sampled at fs.
 * Its spectrum is flat at low frequency and has its first zero at
 * f = 3/(2τ): a harder tip (shorter τ) excites a wider band.
 */
export function halfSinePulse(F, tau, fs, n, t0 = 0) {
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / fs - t0;
    if (t >= 0 && t <= tau) x[i] = F * Math.sin(Math.PI * t / tau);
  }
  return x;
}

/** First zero of the half-sine pulse spectrum. */
export const halfSineFirstZero = tau => 1.5 / tau;

/** Exponential window w = e^{−t/τw}; adds ζ_add = 1/(τw·ωr) to every mode. */
export function exponentialWindow(n, fs, tauW) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = Math.exp(-i / fs / tauW);
  return w;
}

/**
 * Simulated impact test: `averages` hits at point j (random force level
 * ±20 %), response at point i, noise added to both channels, optional
 * double hit, optional exponential window. Returns the averaged auto and
 * cross spectra, the H1 estimate and the coherence, plus the last record.
 *   H1 = Gfx/Gff,    γ² = |Gfx|²/(Gff·Gxx)
 */
export function impactTest(model, { i, j, fs, n, tau, F = 100, averages = 5, noiseF = 0, noiseX = 0,
  doubleHit = false, expWindow = 0, seed = 7 }) {
  const rand = rng(seed);
  const g = gaussian(rand);
  const half = n / 2;
  const Gff = new Float64Array(half + 1), Gxx = new Float64Array(half + 1);
  const GfxRe = new Float64Array(half + 1), GfxIm = new Float64Array(half + 1);
  const t0 = 0.01;
  // impulse response sampled once (the convolution is done by FFT)
  const h = new Float64Array(n);
  for (let k = 0; k < n; k++) h[k] = impulseResponseIJ(model, i, j, k / fs) / fs;
  const hRe = Float64Array.from(h), hIm = new Float64Array(n);
  // zero-pad to 2n for a linear convolution
  const N2 = 2 * n;
  const HRe = new Float64Array(N2), HIm = new Float64Array(N2);
  HRe.set(hRe);
  fft(HRe, HIm);
  const win = expWindow > 0 ? exponentialWindow(n, fs, expWindow) : null;
  let last = null;
  for (let a = 0; a < averages; a++) {
    const level = F * (1 + 0.2 * (rand() * 2 - 1));
    const f = halfSinePulse(level, tau, fs, n, t0);
    if (doubleHit) {
      const f2 = halfSinePulse(0.6 * level, tau, fs, n, t0 + 0.012 + 0.004 * rand());
      for (let k = 0; k < n; k++) f[k] += f2[k];
    }
    // response = f * h
    const FR = new Float64Array(N2), FI = new Float64Array(N2);
    FR.set(f);
    fft(FR, FI);
    for (let k = 0; k < N2; k++) {
      const r = FR[k] * HRe[k] - FI[k] * HIm[k];
      const im = FR[k] * HIm[k] + FI[k] * HRe[k];
      FR[k] = r; FI[k] = im;
    }
    fft(FR, FI, true);
    const x = new Float64Array(n);
    let xPk = 0;
    for (let k = 0; k < n; k++) { x[k] = FR[k]; xPk = Math.max(xPk, Math.abs(x[k])); }
    const fm = Float64Array.from(f);
    for (let k = 0; k < n; k++) {
      fm[k] += noiseF * level * g();
      x[k] += noiseX * xPk * g();
    }
    // force window: keep only the pulse region (transient window)
    const fw = Float64Array.from(fm);
    const cut = Math.floor((t0 + (doubleHit ? 0.03 : 0) + 3 * tau) * fs);
    for (let k = cut; k < n; k++) fw[k] = 0;
    const xw = Float64Array.from(x);
    if (win) for (let k = 0; k < n; k++) { xw[k] *= win[k]; fw[k] *= win[k]; }
    const fr = Float64Array.from(fw), fi = new Float64Array(n);
    const xr = Float64Array.from(xw), xi = new Float64Array(n);
    fft(fr, fi); fft(xr, xi);
    for (let k = 0; k <= half; k++) {
      Gff[k] += fr[k] * fr[k] + fi[k] * fi[k];
      Gxx[k] += xr[k] * xr[k] + xi[k] * xi[k];
      // Gfx = F* · X
      GfxRe[k] += fr[k] * xr[k] + fi[k] * xi[k];
      GfxIm[k] += fr[k] * xi[k] - fi[k] * xr[k];
    }
    last = { force: fm, response: x };
  }
  const f = [], H1 = [], H1re = [], H1im = [], coh = [];
  for (let k = 0; k <= half; k++) {
    f.push(k * fs / n);
    const re = GfxRe[k] / Gff[k], im = GfxIm[k] / Gff[k];
    H1re.push(re); H1im.push(im); H1.push(Math.hypot(re, im));
    coh.push(Gff[k] > 0 && Gxx[k] > 0 ? Math.min(1, (GfxRe[k] ** 2 + GfxIm[k] ** 2) / (Gff[k] * Gxx[k])) : 0);
  }
  return { f, H1, H1re, H1im, coh, Gff: Array.from(Gff), last, t0 };
}

// ===== Vibration isolation =====

/** Natural frequency (Hz) of a mount from its static deflection: fn = (1/2π)√(g/δ). */
export const fnFromDeflection = (delta, g = 9.80665) => Math.sqrt(g / delta) / (2 * Math.PI);

/** Force (or base-motion) transmissibility of a viscous mount. */
export const transmissibility = (r, zeta) =>
  Math.sqrt((1 + (2 * zeta * r) ** 2) / ((1 - r * r) ** 2 + (2 * zeta * r) ** 2));

/** Isolation efficiency in % (negative: amplification). */
export const isolationEfficiency = (r, zeta) => 100 * (1 - transmissibility(r, zeta));

/**
 * Static deflection needed so an undamped mount isolates a fraction η
 * (0..1) at the forcing frequency f (Hz): T = 1/(r² − 1) = 1 − η.
 */
export function deflectionForIsolation(eta, f, g = 9.80665) {
  const r2 = 1 + 1 / (1 - eta);
  const wn = 2 * Math.PI * f / Math.sqrt(r2);
  return g / (wn * wn);
}
