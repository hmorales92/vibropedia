// ===== Nonlinear 1-DOF oscillators =====
// (versión original extraída de vibracion-no-lineal.js; se corrige en el commit siguiente)

/** Right-hand side of the linear reference model used for comparison. */
export function linearReferenceRhs(type, { m, c, k, F0, w }) {
  return (t, y) => [y[1], (F0 * Math.cos(w * t) - c * y[1] - k * y[0]) / m];
}

/** Natural frequency shown in the info chip. */
export function naturalFrequency(type, { m, k }) {
  return Math.sqrt(k / m);
}
