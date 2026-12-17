// ===== Signal processing for the measurement and diagnostics laboratories =====
// Pure functions, no DOM. Complex arrays are kept as two Float64Arrays (re, im).

/** Seeded random generator (mulberry32) so noisy results are repeatable. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal samples from a uniform generator (Box-Muller). */
export function gaussian(rand) {
  let spare = null;
  return () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0;
    while (u === 0) u = rand();
    const v = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
}

export const isPow2 = n => n > 0 && (n & (n - 1)) === 0;
export const nextPow2 = n => 2 ** Math.ceil(Math.log2(Math.max(1, n)));

/**
 * In-place radix-2 FFT. X[k] = Σ x[n]·e^{-j2πkn/N}; inverse divides by N.
 * @param {Float64Array} re
 * @param {Float64Array} im
 * @param {boolean} [inverse=false]
 */
export function fft(re, im, inverse = false) {
  const n = re.length;
  if (!isPow2(n)) throw new Error(`fft: N = ${n} no es potencia de 2`);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inverse ? 2 : -2) * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// ===== Windows =====
// Flat-top coefficients: HFT/"SRS" flat top as used by most analyzers
// (Heinzel, Rüdiger & Schilling 2002, "Spectrum and spectral density
// estimation by the DFT", window "FTSRS"): coherent gain 0.2156.

const FLATTOP = [1.0, 1.93, 1.29, 0.388, 0.028];

export const WINDOWS = {
  rect: () => 1,
  hann: (i, n) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n),
  hamming: (i, n) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / n),
  flattop: (i, n) => {
    const x = 2 * Math.PI * i / n;
    return (FLATTOP[0] - FLATTOP[1] * Math.cos(x) + FLATTOP[2] * Math.cos(2 * x)
      - FLATTOP[3] * Math.cos(3 * x) + FLATTOP[4] * Math.cos(4 * x)) / 4.636;
  },
};

/** Periodic ("DFT-even") window of length n. */
export function windowArray(type, n) {
  const f = WINDOWS[type] || WINDOWS.rect;
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = f(i, n);
  return w;
}

/** Coherent gain (mean of w) and equivalent noise bandwidth in bins. */
export function windowStats(type, n = 4096) {
  const w = windowArray(type, n);
  let s1 = 0, s2 = 0;
  for (const v of w) { s1 += v; s2 += v * v; }
  return { coherentGain: s1 / n, enbw: n * s2 / (s1 * s1) };
}

/**
 * Single-sided amplitude spectrum (zero-to-peak) of a real signal, corrected
 * for the window's coherent gain so a sine on a bin centre reads its true
 * amplitude. Returns {f, amp, re, im} with f in Hz, N/2+1 lines.
 */
export function amplitudeSpectrum(x, fs, windowType = 'hann') {
  const n = x.length;
  const w = windowArray(windowType, n);
  const re = new Float64Array(n), im = new Float64Array(n);
  let s1 = 0;
  for (let i = 0; i < n; i++) { re[i] = x[i] * w[i]; s1 += w[i]; }
  fft(re, im);
  const half = n / 2;
  const f = new Array(half + 1), amp = new Array(half + 1);
  for (let k = 0; k <= half; k++) {
    f[k] = k * fs / n;
    const mag = Math.hypot(re[k], im[k]) / s1;
    amp[k] = k === 0 || k === half ? mag : 2 * mag;
  }
  return { f, amp, re, im };
}

/**
 * Averaged amplitude spectrum of several records (RMS average of the
 * magnitudes, as a "linear/RMS" average in an analyzer).
 */
export function averagedSpectrum(records, fs, windowType = 'hann') {
  let acc = null, f = null;
  for (const rec of records) {
    const s = amplitudeSpectrum(rec, fs, windowType);
    f = s.f;
    if (!acc) acc = s.amp.map(a => a * a);
    else s.amp.forEach((a, i) => { acc[i] += a * a; });
  }
  return { f, amp: acc.map(v => Math.sqrt(v / records.length)) };
}

/** Frequency at which a sine of frequency f appears after sampling at fs. */
export function aliasFrequency(f, fs) {
  const r = ((f % fs) + fs) % fs;
  return r > fs / 2 ? fs - r : r;
}

/** RMS of an array. */
export function rms(x) {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / x.length);
}

/** Peak-to-peak of an array. */
export function peakToPeak(x) {
  let lo = Infinity, hi = -Infinity;
  for (const v of x) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return hi - lo;
}

/**
 * Band-pass by zeroing FFT lines outside [f1, f2] (zero-phase, for envelope
 * analysis of a whole record) and analytic signal via the Hilbert transform.
 * Returns the envelope |x + j·H{x}| of the band-passed signal.
 */
export function envelope(x, fs, f1 = 0, f2 = Infinity) {
  const n = x.length;
  const re = Float64Array.from(x), im = new Float64Array(n);
  fft(re, im);
  for (let k = 0; k < n; k++) {
    const fk = (k <= n / 2 ? k : n - k) * fs / n;
    const inBand = fk >= f1 && fk <= f2;
    // analytic signal: keep DC and Nyquist, double positive, drop negative
    let g;
    if (!inBand) g = 0;
    else if (k === 0 || k === n / 2) g = 1;
    else if (k < n / 2) g = 2;
    else g = 0;
    re[k] *= g; im[k] *= g;
  }
  fft(re, im, true);
  const env = new Array(n);
  for (let i = 0; i < n; i++) env[i] = Math.hypot(re[i], im[i]);
  return env;
}

/**
 * Full spectrum of an orbit (x, y): FFT of x + j·y. Positive frequencies
 * are forward precession (same direction as rotation, X→Y), negative
 * frequencies reverse. Returns lines from −fs/2 to fs/2 with the amplitude
 * of each circular component (zero-to-peak radius).
 */
export function fullSpectrum(x, y, fs, windowType = 'hann') {
  const n = x.length;
  const w = windowArray(windowType, n);
  const re = new Float64Array(n), im = new Float64Array(n);
  let s1 = 0;
  for (let i = 0; i < n; i++) { re[i] = x[i] * w[i]; im[i] = y[i] * w[i]; s1 += w[i]; }
  fft(re, im);
  const f = [], amp = [];
  for (let k = -n / 2 + 1; k < n / 2; k++) {
    const idx = (k + n) % n;
    f.push(k * fs / n);
    amp.push(Math.hypot(re[idx], im[idx]) / s1);
  }
  return { f, amp };
}

/**
 * Amplitude and phase of the component at frequency f (a "1X filter"):
 * correlates the signal with a sine of that frequency over the record.
 * Phase in the Bently Nevada convention: degrees of lag from the reference
 * (t = 0, the Keyphasor event) to the next positive peak, 0–360.
 */
export function synchronousVector(x, fs, f) {
  let c = 0, s = 0;
  const n = x.length;
  for (let i = 0; i < n; i++) {
    const th = 2 * Math.PI * f * i / fs;
    c += x[i] * Math.cos(th);
    s += x[i] * Math.sin(th);
  }
  c *= 2 / n; s *= 2 / n;
  // x ≈ c·cos θ + s·sin θ = A·cos(θ − φ), φ = atan2(s, c) is the lag
  const amp = Math.hypot(c, s);
  let lag = Math.atan2(s, c) * 180 / Math.PI;
  if (lag < 0) lag += 360;
  return { amp, lag };
}

/** Pick the largest line in [fLo, fHi]. */
export function peakIn(f, amp, fLo, fHi) {
  let best = -1, bi = -1;
  for (let i = 0; i < f.length; i++) {
    if (f[i] >= fLo && f[i] <= fHi && amp[i] > best) { best = amp[i]; bi = i; }
  }
  return bi < 0 ? null : { f: f[bi], amp: best, index: bi };
}
