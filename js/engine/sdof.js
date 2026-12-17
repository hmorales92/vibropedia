// ===== 1-DOF helpers: impulse response and Duhamel's integral =====

/**
 * Unit impulse response h(t) of m x'' + c x' + k x = δ(t), for any damping:
 *  ζ < 1: e^{-ζωn t} sin(ωd t) / (m ωd)
 *  ζ = 1: t e^{-ωn t} / m
 *  ζ > 1: e^{-ζωn t} sinh(ω* t) / (m ω*),  ω* = ωn √(ζ² − 1)
 */
export function impulseResponse(m, c, k, t) {
  if (t < 0) return 0;
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const decay = Math.exp(-zeta * wn * t);
  if (Math.abs(zeta - 1) < 1e-9) return (t * decay) / m;
  if (zeta < 1) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    return (decay * Math.sin(wd * t)) / (m * wd);
  }
  const ws = wn * Math.sqrt(zeta * zeta - 1);
  // e^{-ζωn t} sinh(ω* t) written with exponentials that cannot overflow
  return (Math.exp((-zeta * wn + ws) * t) - Math.exp((-zeta * wn - ws) * t)) / (2 * m * ws);
}

/**
 * Duhamel's integral x(t_i) = ∫_0^{t_i} h(t_i − τ) F(τ) dτ by the trapezoidal
 * rule on a uniform grid (F and h sampled at the same dt, starting at t = 0).
 */
export function duhamel(F, h, dt) {
  const n = F.length;
  const x = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    let s = 0.5 * (h[i] * F[0] + h[0] * F[i]);
    for (let j = 1; j < i; j++) s += h[i - j] * F[j];
    x[i] = s * dt;
  }
  return x;
}

/** Exact response to a step F0 applied at t = 0 from rest (0 < ζ < 1). */
export function stepResponse(m, c, k, F0, t) {
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const wd = wn * Math.sqrt(1 - zeta * zeta);
  return (F0 / k) * (1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t)));
}

/**
 * Fastest rate (1/s) of the free response of m x'' + c x' + k x = 0.
 * Underdamped: ωn. Overdamped: the fast real root ζωn + ωn√(ζ²−1), which can be
 * far larger than ωn and sets the explicit RK4 stability limit.
 */
export function sdofMaxRate(m, c, k) {
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  return zeta <= 1 ? wn : wn * (zeta + Math.sqrt(zeta * zeta - 1));
}

/**
 * Time window and step for showing the free response: several periods or
 * most of the decay, with dt limited by the fastest rate of the system.
 */
export function sdofFreeWindow(m, c, k, { maxSteps = 20000 } = {}) {
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const Tn = (2 * Math.PI) / wn;
  let tEnd;
  if (zeta < 1) tEnd = zeta > 0 ? Math.min(Math.max(10, 3 * Tn, 4 / (zeta * wn)), 20 * Tn) : Math.max(10, 6 * Tn);
  else tEnd = Math.min(Math.max(10, 5 / (wn * (zeta - Math.sqrt(zeta * zeta - 1)))), 200);
  const rate = sdofMaxRate(m, c, k);
  let dt = Math.min(0.005, 0.1 / rate);
  if (tEnd / dt > maxSteps) tEnd = maxSteps * dt;
  return { tEnd, dt };
}
