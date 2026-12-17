// ===== Dynamic vibration absorber (2-DOF) =====
//   [wall]-k1-[m1]-(k2, c2)-[m2],  F0 cos ωt on m1.

/**
 * Den Hartog optimum for a damped absorber on an undamped main system:
 *   f = ωa/ω1 = 1/(1+μ),  ζ_opt = sqrt(3μ / (8(1+μ)³)),  c2 = 2 ζ m2 ω1
 * (ζ referred to ω1 as in Den Hartog / Rao). The two fixed points then have
 * equal height |X1|/Xst = sqrt(1 + 2/μ).
 */
export function denHartogOptimum(m1, k1, m2) {
  const mu = m2 / m1;
  const omega1 = Math.sqrt(k1 / m1);
  const f = 1 / (1 + mu);
  const omegaA = f * omega1;
  const zeta = Math.sqrt((3 * mu) / (8 * (1 + mu) ** 3));
  return { mu, f, k2: m2 * omegaA * omegaA, c2: 2 * zeta * m2 * omega1, zeta, peak: Math.sqrt(1 + 2 / mu) };
}

/** Steady-state amplitudes |X1|, |X2|. */
export function absorberAmplitudes(m1, k1, m2, k2, c2, F0, w) {
  // Z = [[k1+k2−m1ω² + i c2ω, −(k2 + i c2ω)], [−(k2 + i c2ω), k2 − m2ω² + i c2ω]]
  const a = { re: k1 + k2 - m1 * w * w, im: c2 * w };
  const b = { re: -k2, im: -c2 * w };
  const d = { re: k2 - m2 * w * w, im: c2 * w };
  const det = {
    re: a.re * d.re - a.im * d.im - (b.re * b.re - b.im * b.im),
    im: a.re * d.im + a.im * d.re - 2 * b.re * b.im,
  };
  const det2 = det.re * det.re + det.im * det.im;
  if (det2 < 1e-30) return { X1: Infinity, X2: Infinity };
  const X1 = (F0 * Math.hypot(d.re, d.im)) / Math.sqrt(det2);
  const X2 = (F0 * Math.hypot(b.re, b.im)) / Math.sqrt(det2);
  return { X1, X2 };
}
