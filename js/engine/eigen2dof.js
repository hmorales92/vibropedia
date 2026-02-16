// ===== Eigenvalue Solver for 2-DOF Systems =====

/**
 * Solve the 2x2 generalized eigenvalue problem [K]{phi} = lambda[M]{phi}
 * analytically via the quadratic formula in lambda = omega^2.
 *
 * @param {number[]} M - [m11, m22] diagonal mass matrix
 * @param {number[][]} K - [[k11,k12],[k21,k22]] stiffness matrix
 * @returns {{ omega: number[], phi: number[][] }} natural frequencies and mode shapes
 */
export function solveEigen2x2(M, K) {
  const [m1, m2] = M;
  // [K - lambda*M] = 0  =>  det = 0
  // (k11 - lambda*m1)(k22 - lambda*m2) - k12*k21 = 0
  // lambda^2*(m1*m2) - lambda*(k11*m2 + k22*m1) + (k11*k22 - k12*k21) = 0
  const a = m1 * m2;
  const b = -(K[0][0] * m2 + K[1][1] * m1);
  const c = K[0][0] * K[1][1] - K[0][1] * K[1][0];

  const disc = b * b - 4 * a * c;
  const sqrtDisc = Math.sqrt(Math.max(disc, 0));

  let lambda1 = (-b - sqrtDisc) / (2 * a);
  let lambda2 = (-b + sqrtDisc) / (2 * a);

  // Ensure lambda1 <= lambda2
  if (lambda1 > lambda2) [lambda1, lambda2] = [lambda2, lambda1];

  // Clamp to non-negative
  lambda1 = Math.max(lambda1, 0);
  lambda2 = Math.max(lambda2, 0);

  const omega1 = Math.sqrt(lambda1);
  const omega2 = Math.sqrt(lambda2);

  // Mode shapes: from (K - lambda*M){phi} = 0
  // phi2/phi1 = (k11 - lambda*m1) / (-k12)  (normalize phi1 = 1)
  const phi1 = [1, K[0][1] !== 0 ? (K[0][0] - lambda1 * m1) / (-K[0][1]) : 1];
  const phi2 = [1, K[0][1] !== 0 ? (K[0][0] - lambda2 * m1) / (-K[0][1]) : -1];

  return {
    omega: [omega1, omega2],
    lambda: [lambda1, lambda2],
    phi: [phi1, phi2],
  };
}

/**
 * Build mass and stiffness matrices for a chain of 2 masses:
 * [wall]--k1--[m1]--k2--[m2]--k3--[wall]
 *
 * M = diag(m1, m2)
 * K = [[k1+k2, -k2], [-k2, k2+k3]]
 *
 * @param {number} m1
 * @param {number} m2
 * @param {number} k1
 * @param {number} k2
 * @param {number} [k3=0] - optional third spring to right wall
 * @returns {{ M: number[], K: number[][] }}
 */
export function buildChainMatrices(m1, m2, k1, k2, k3 = 0) {
  return {
    M: [m1, m2],
    K: [
      [k1 + k2, -k2],
      [-k2, k2 + k3],
    ],
  };
}

/**
 * Build matrices for absorber configuration (chain with k3=0).
 * [wall]--k1--[m1]--k2--[m2]
 */
export function buildAbsorberMatrices(m1, m2, k1, k2) {
  return buildChainMatrices(m1, m2, k1, k2, 0);
}
