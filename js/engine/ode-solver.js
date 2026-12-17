// ===== Runge-Kutta 4th Order ODE Solver =====

/**
 * Single RK4 step for a system of ODEs.
 * @param {Function} f - dy/dt = f(t, y), returns array
 * @param {number[]} y - state vector
 * @param {number} t - current time
 * @param {number} dt - time step
 * @returns {number[]} new state vector
 */
export function rk4Step(f, y, t, dt) {
  const n = y.length;
  const k1 = f(t, y);

  const y2 = new Array(n);
  for (let i = 0; i < n; i++) y2[i] = y[i] + 0.5 * dt * k1[i];
  const k2 = f(t + 0.5 * dt, y2);

  const y3 = new Array(n);
  for (let i = 0; i < n; i++) y3[i] = y[i] + 0.5 * dt * k2[i];
  const k3 = f(t + 0.5 * dt, y3);

  const y4 = new Array(n);
  for (let i = 0; i < n; i++) y4[i] = y[i] + dt * k3[i];
  const k4 = f(t + dt, y4);

  const yNew = new Array(n);
  for (let i = 0; i < n; i++) {
    yNew[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return yNew;
}

/**
 * Solve ODE system over a time span.
 * @param {Function} f - dy/dt = f(t, y)
 * @param {number[]} y0 - initial conditions
 * @param {number[]} tSpan - [tStart, tEnd]
 * @param {number} dt - time step
 * @returns {{t: number[], y: number[][]}} solution arrays
 */
export function solve(f, y0, tSpan, dt) {
  const [tStart, tEnd] = tSpan;
  // The small tolerance avoids an extra, nearly zero-length step when
  // (tEnd - tStart) is an exact multiple of dt up to rounding error.
  const steps = Math.max(1, Math.ceil((tEnd - tStart) / dt - 1e-9));
  const t = new Array(steps + 1);
  const y = new Array(steps + 1);

  t[0] = tStart;
  y[0] = [...y0];

  for (let i = 0; i < steps; i++) {
    const currentDt = i === steps - 1 ? tEnd - t[i] : dt;
    t[i + 1] = i === steps - 1 ? tEnd : tStart + (i + 1) * dt;
    y[i + 1] = rk4Step(f, y[i], t[i], currentDt);
  }

  return { t, y };
}

/**
 * Extract a specific component from the solution.
 * @param {number[][]} y - solution array from solve()
 * @param {number} index - component index
 * @returns {number[]}
 */
export function extractComponent(y, index) {
  return y.map(state => state[index]);
}
