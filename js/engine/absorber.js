// ===== Dynamic vibration absorber (2-DOF) =====
// (versión original extraída de absorsor-vibraciones.js; se corrige en el commit siguiente)

/**
 * "Den Hartog optimum" as computed originally: only the tuning f = 1/(1+mu);
 * the absorber damping is left at zero.
 */
export function denHartogOptimum(m1, k1, m2) {
  const mu = m2 / m1;
  const omega1 = Math.sqrt(k1 / m1);
  const f = 1 / (1 + mu);
  const omegaA = f * omega1;
  return { f, k2: m2 * omegaA * omegaA, c2: 0, zeta: 0 };
}

/**
 * Steady-state amplitudes |X1|, |X2| of [wall]-k1-[m1]-(k2,c2)-[m2] with F0 cos(wt) on m1.
 */
export function absorberAmplitudes(m1, k1, m2, k2, c2, F0, w) {
  // Z = [[k1+k2-m1w^2 + i c2 w, -(k2 + i c2 w)], [-(k2 + i c2 w), k2 - m2 w^2 + i c2 w]]
  const a = { re: k1 + k2 - m1 * w * w, im: c2 * w };
  const b = { re: -k2, im: -c2 * w };
  const d = { re: k2 - m2 * w * w, im: c2 * w };
  const det = { re: a.re * d.re - a.im * d.im - (b.re * b.re - b.im * b.im),
                im: a.re * d.im + a.im * d.re - 2 * b.re * b.im };
  const det2 = det.re * det.re + det.im * det.im;
  if (det2 < 1e-30) return { X1: Infinity, X2: Infinity };
  const X1 = F0 * Math.hypot(d.re, d.im) / Math.sqrt(det2);
  const X2 = F0 * Math.hypot(b.re, b.im) / Math.sqrt(det2);
  return { X1, X2 };
}
