// ===== Random vibration of a 1-DOF system =====
//
// Convention used everywhere in the simulator (Rao, "Mechanical Vibrations"):
// S_FF(ω) is a TWO-SIDED power spectral density per rad/s (units N²·s/rad),
// defined for -∞ < ω < ∞, so that
//      σ_F² = ∫_{-∞}^{∞} S_FF dω = 2 ∫_0^∞ S_FF dω
//      σ_x² = ∫_{-∞}^{∞} |H(ω)|² S_FF dω
// For white noise S_FF = S0 this gives σ_x² = π S0 / (k c).
// The equivalent one-sided PSD in Hz (what an analyser shows) is G(f) = 4π S0.

/** |H(ω)|² for x/F of m x'' + c x' + k x = F. */
export function receptance2(m, k, c, w) {
  const re = k - m * w * w;
  const im = c * w;
  return 1 / (re * re + im * im);
}

/** Exact RMS displacement for two-sided white noise S0: σ² = π S0 / (k c). */
export function sigmaWhiteAnalytic(S0, m, k, c) {
  if (c <= 0) return Infinity;
  return Math.sqrt(Math.PI * S0 / (k * c));
}

/**
 * RMS displacement by numerical integration σ² = 2 ∫_0^{wMax} |H|² S_FF dω.
 * The grid is refined so that the resonance peak (half-power width 2ζωn)
 * is resolved by at least ~20 points.
 */
export function sigmaNumeric(Sff, m, k, c, wMax, Nw = 2000) {
  if (c <= 0) return Infinity;
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * m * wn);
  const dwPeak = (2 * zeta * wn) / 20;
  const n = Math.min(400000, Math.max(Nw, Math.ceil(wMax / dwPeak)));
  const dw = wMax / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const w = i * dw;
    const wt = (i === 0 || i === n) ? 0.5 : 1;
    sum += wt * receptance2(m, k, c, w) * Sff(w);
  }
  return Math.sqrt(2 * sum * dw);
}

/**
 * Amplitude of one cosine in the spectral-representation synthesis of a
 * process with two-sided PSD S on a band of width dω (the band and its mirror
 * at negative ω carry 2·S·dω of variance; a cosine of amplitude a carries a²/2).
 */
export function synthesisAmplitude(S, dw) {
  return 2 * Math.sqrt(S * dw);
}

/** One-sided PSD in N²/Hz equivalent to the two-sided S0 in N²·s/rad. */
export function oneSidedHz(S0) {
  return 4 * Math.PI * S0;
}

/** Small, seedable PRNG (mulberry32) so a realisation can be reproduced. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stationary sample of force and response by spectral representation:
 *   F(t) = Σ a_i cos(ω_i t + φ_i),   x(t) = Σ a_i |H(ω_i)| cos(ω_i t + φ_i − θ_i)
 * The response is the exact steady state for that force, so no start-up
 * transient has to be discarded (important for light damping, where it lasts 5/(ζωn)).
 *
 * @returns {{t:number[], F:number[], x:number[], nFreqs:number, dw:number}}
 */
export function synthesizeStationary({ m, k, c, Sff, wMax, tEnd, dt, seed = 1, maxFreqs = 4000 }) {
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * m * wn);
  // Resolve the resonance peak: at least ~5 lines across the half-power band.
  let dw = Math.min(wMax / 200, Math.max((2 * zeta * wn) / 5, 1e-6));
  let n = Math.ceil(wMax / dw);
  if (n > maxFreqs) { n = maxFreqs; dw = wMax / n; }
  const rng = mulberry32(seed);
  const w = new Float64Array(n), aF = new Float64Array(n), aX = new Float64Array(n);
  const phF = new Float64Array(n), phX = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    w[i] = (i + 0.5) * dw;
    aF[i] = synthesisAmplitude(Sff(w[i]), dw);
    const re = k - m * w[i] * w[i], im = c * w[i];
    aX[i] = aF[i] / Math.hypot(re, im);
    phF[i] = rng() * 2 * Math.PI;
    phX[i] = phF[i] - Math.atan2(im, re);
  }
  const nT = Math.round(tEnd / dt) + 1;
  const t = new Array(nT), F = new Array(nT), x = new Array(nT);
  for (let j = 0; j < nT; j++) {
    const tj = j * dt;
    let f = 0, xx = 0;
    for (let i = 0; i < n; i++) {
      if (aF[i] === 0) continue;
      const wt = w[i] * tj;
      f += aF[i] * Math.cos(wt + phF[i]);
      xx += aX[i] * Math.cos(wt + phX[i]);
    }
    t[j] = tj; F[j] = f; x[j] = xx;
  }
  return { t, F, x, nFreqs: n, dw };
}
