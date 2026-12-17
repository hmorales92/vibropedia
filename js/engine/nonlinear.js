// ===== Nonlinear 1-DOF oscillators =====
//
//  Duffing : m x'' + c x' + k x + α x³ = F0 cos ωt
//  Pendulum: θ'' + (c/m) θ' + (g/L) sin θ = (F0/(m L²)) cos ωt   (L = 1 m)
//            F0 is a torque (N·m) and c a rotational damping (N·m·s/rad).
//  Coulomb : m x'' + c x' + k x + μN·sgn(x') = F0 cos ωt, with sticking.

export const G = 9.81;
export const PENDULUM_LENGTH = 1;

/**
 * Right-hand side y' = f(t, y) for y = [x, x'] (Duffing and pendulum).
 * Coulomb friction is discontinuous and is integrated by solveCoulomb.
 */
export function nonlinearRhs(type, { m, c, k, alpha, F0, w }) {
  switch (type) {
    case 'pendulum': {
      const I = m * PENDULUM_LENGTH * PENDULUM_LENGTH;
      return (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - m * G * PENDULUM_LENGTH * Math.sin(y[0])) / I];
    }
    default: // duffing
      return (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - k * y[0] - alpha * y[0] ** 3) / m];
  }
}

/** Linear model used as the reference curve (small-amplitude linearisation). */
export function linearReferenceRhs(type, { m, c, k, F0, w }) {
  if (type === 'pendulum') {
    const I = m * PENDULUM_LENGTH * PENDULUM_LENGTH;
    return (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - m * G * PENDULUM_LENGTH * y[0]) / I];
  }
  return (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - k * y[0]) / m];
}

/** Small-amplitude natural frequency (rad/s). */
export function naturalFrequency(type, { m, k }) {
  if (type === 'pendulum') return Math.sqrt(G / PENDULUM_LENGTH);
  return Math.sqrt(k / m);
}

/**
 * Highest frequency the solution can reach, used to choose the time step.
 * For a hardening Duffing spring the tangent stiffness k + 3αx² grows with
 * amplitude; A is an estimate of the largest |x|.
 */
export function maxFrequency(type, { m, k, alpha }, A) {
  if (type === 'duffing' && alpha > 0) return Math.sqrt((k + 3 * alpha * A * A) / m);
  return naturalFrequency(type, { m, k });
}

/** Equivalent damping ratio of the linearised system. */
export function dampingRatio(type, { m, c, k }) {
  if (type === 'pendulum') return c / (2 * m * PENDULUM_LENGTH * PENDULUM_LENGTH * Math.sqrt(G / PENDULUM_LENGTH));
  return c / (2 * Math.sqrt(k * m));
}

/**
 * Coulomb oscillator m x'' + c x' + k x + μN sgn(x') = F0 cos ωt with
 * stick-slip. A bare sign(v) inside RK4 makes the mass chatter around v = 0
 * forever; here the mass sticks (v = 0, x constant) whenever the spring,
 * damper and external forces cannot overcome μN, and slips again as soon as
 * they can. The friction direction is held fixed within each RK4 step.
 *
 * @returns {{t:number[], y:number[][], stuck:boolean[]}} same layout as solve()
 */
export function solveCoulomb({ m, c, k, muN, F0, w }, y0, tEnd, dt) {
  const applied = (t, x, v) => F0 * Math.cos(w * t) - k * x - c * v;
  const n = Math.round(tEnd / dt);
  const t = [0], y = [[y0[0], y0[1]]], stuck = [];
  let x = y0[0], v = y0[1];
  let isStuck = v === 0 && Math.abs(applied(0, x, 0)) <= muN;
  stuck.push(isStuck);
  let dir = v !== 0 ? Math.sign(v) : Math.sign(applied(0, x, 0));
  for (let i = 0; i < n; i++) {
    const t0 = i * dt, t1 = (i + 1) * dt;
    if (isStuck) {
      if (Math.abs(applied(t1, x, 0)) > muN) { isStuck = false; dir = Math.sign(applied(t1, x, 0)); }
      t.push(t1); y.push([x, 0]); stuck.push(isStuck);
      continue;
    }
    const f = (tt, s) => [s[1], (applied(tt, s[0], s[1]) - muN * dir) / m];
    const k1 = f(t0, [x, v]);
    const k2 = f(t0 + dt / 2, [x + dt / 2 * k1[0], v + dt / 2 * k1[1]]);
    const k3 = f(t0 + dt / 2, [x + dt / 2 * k2[0], v + dt / 2 * k2[1]]);
    const k4 = f(t1, [x + dt * k3[0], v + dt * k3[1]]);
    let xn = x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    let vn = v + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    if (Math.sign(vn) !== dir) {
      // Velocity reached zero inside the step: stop at the turning point,
      // then decide between sticking and slipping the other way.
      const frac = Math.abs(v) / (Math.abs(v) + Math.abs(vn) || 1);
      xn = x + (xn - x) * frac;
      vn = 0;
      const a = applied(t1, xn, 0);
      if (Math.abs(a) <= muN) isStuck = true;
      else dir = Math.sign(a);
    }
    x = xn; v = vn;
    t.push(t1); y.push([x, v]); stuck.push(isStuck);
  }
  return { t, y, stuck };
}

/** True when a trajectory left the plotted range (e.g. softening spring escape). */
export function divergenceIndex(xArr, limit = 1e3) {
  for (let i = 0; i < xArr.length; i++) {
    if (!Number.isFinite(xArr[i]) || Math.abs(xArr[i]) > limit) return i;
  }
  return -1;
}
