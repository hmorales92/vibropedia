// ===== Eigenvalue Solver for N-DOF Systems =====
// Jacobi rotation method for real symmetric matrices

/**
 * Build mass and stiffness matrices for a chain of N masses:
 * [wall]--k[0]--[m0]--k[1]--[m1]--...--[mN-1]--k[N]--[wall]
 *
 * @param {number[]} masses - [m0, m1, ..., mN-1]
 * @param {number[]} stiffnesses - [k0, k1, ..., kN] where k0 = wall-m0, kN = mN-wall (0 if free)
 * @returns {{ M: number[][], K: number[][] }}
 */
export function buildChainMatricesN(masses, stiffnesses) {
  const N = masses.length;
  const M = zeros(N);
  const K = zeros(N);

  for (let i = 0; i < N; i++) {
    M[i][i] = masses[i];
    K[i][i] = stiffnesses[i] + stiffnesses[i + 1];
    if (i < N - 1) {
      K[i][i + 1] = -stiffnesses[i + 1];
      K[i + 1][i] = -stiffnesses[i + 1];
    }
  }

  return { M, K };
}

/**
 * Create an NxN zero matrix.
 * @param {number} n
 * @returns {number[][]}
 */
export function zeros(n) {
  const A = new Array(n);
  for (let i = 0; i < n; i++) {
    A[i] = new Float64Array(n);
  }
  return A;
}

/**
 * Create an NxN identity matrix.
 * @param {number} n
 * @returns {number[][]}
 */
export function eye(n) {
  const A = zeros(n);
  for (let i = 0; i < n; i++) A[i][i] = 1;
  return A;
}

/**
 * Deep copy a matrix.
 * @param {number[][]} A
 * @returns {number[][]}
 */
export function copyMatrix(A) {
  const n = A.length;
  const B = new Array(n);
  for (let i = 0; i < n; i++) {
    B[i] = new Float64Array(A[i]);
  }
  return B;
}

/**
 * Matrix-vector multiplication.
 * @param {number[][]} A - NxN matrix
 * @param {number[]} x - N vector
 * @returns {number[]}
 */
export function matVecMul(A, x) {
  const n = A.length;
  const result = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += A[i][j] * x[j];
    result[i] = s;
  }
  return Array.from(result);
}

/**
 * Matrix-matrix multiplication.
 * @param {number[][]} A - NxM matrix
 * @param {number[][]} B - MxP matrix
 * @returns {number[][]}
 */
export function matMatMul(A, B) {
  const n = A.length;
  const m = B[0].length;
  const p = B.length;
  const C = new Array(n);
  for (let i = 0; i < n; i++) {
    C[i] = new Float64Array(m);
    for (let j = 0; j < m; j++) {
      let s = 0;
      for (let k = 0; k < p; k++) s += A[i][k] * B[k][j];
      C[i][j] = s;
    }
  }
  return C;
}

/**
 * Transpose a matrix.
 * @param {number[][]} A
 * @returns {number[][]}
 */
export function transpose(A) {
  const n = A.length;
  const m = A[0].length;
  const T = new Array(m);
  for (let i = 0; i < m; i++) {
    T[i] = new Float64Array(n);
    for (let j = 0; j < n; j++) T[i][j] = A[j][i];
  }
  return T;
}

/**
 * Jacobi eigenvalue algorithm for real symmetric matrices.
 * Iterates Givens rotations until off-diagonal elements are negligible.
 *
 * @param {number[][]} A - NxN symmetric matrix (will be copied)
 * @returns {{ lambda: number[], V: number[][] }} eigenvalues sorted ascending, eigenvectors as columns
 */
export function jacobiEigen(A) {
  const n = A.length;
  const S = copyMatrix(A);
  const V = eye(n);
  const maxIter = 100 * n * n;
  const tol = 1e-10;

  for (let iter = 0; iter < maxIter; iter++) {
    // Find largest off-diagonal element
    let maxVal = 0;
    let p = 0, q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(S[i][j]) > maxVal) {
          maxVal = Math.abs(S[i][j]);
          p = i;
          q = j;
        }
      }
    }

    if (maxVal < tol) break;

    // Compute rotation angle
    const theta = (S[q][q] - S[p][p]) / (2 * S[p][q]);
    const sign = theta >= 0 ? 1 : -1;
    const t = sign / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    // Apply rotation to S: S' = G^T S G
    const Spp = S[p][p];
    const Sqq = S[q][q];
    const Spq = S[p][q];

    S[p][p] = c * c * Spp - 2 * s * c * Spq + s * s * Sqq;
    S[q][q] = s * s * Spp + 2 * s * c * Spq + c * c * Sqq;
    S[p][q] = 0;
    S[q][p] = 0;

    for (let i = 0; i < n; i++) {
      if (i === p || i === q) continue;
      const Sip = S[i][p];
      const Siq = S[i][q];
      S[i][p] = c * Sip - s * Siq;
      S[p][i] = S[i][p];
      S[i][q] = s * Sip + c * Siq;
      S[q][i] = S[i][q];
    }

    // Accumulate eigenvectors: V' = V * G
    for (let i = 0; i < n; i++) {
      const Vip = V[i][p];
      const Viq = V[i][q];
      V[i][p] = c * Vip - s * Viq;
      V[i][q] = s * Vip + c * Viq;
    }
  }

  // Extract eigenvalues from diagonal
  const lambda = new Array(n);
  for (let i = 0; i < n; i++) lambda[i] = S[i][i];

  // Sort ascending by eigenvalue
  const indices = Array.from({ length: n }, (_, i) => i);
  indices.sort((a, b) => lambda[a] - lambda[b]);

  const sortedLambda = indices.map(i => lambda[i]);
  const sortedV = new Array(n);
  for (let i = 0; i < n; i++) {
    sortedV[i] = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      sortedV[i][j] = V[i][indices[j]];
    }
  }

  return { lambda: sortedLambda, V: sortedV };
}

/**
 * Solve the generalized eigenvalue problem: K*phi = lambda*M*phi
 * where M is diagonal (mass matrix) and K is symmetric (stiffness matrix).
 *
 * Transforms to standard form: A = D^{-1/2} K D^{-1/2}
 * where D = diag(M), then solves A*v = lambda*v via Jacobi,
 * then back-transforms: phi = D^{-1/2} * v.
 *
 * @param {number[][]} M - NxN diagonal mass matrix
 * @param {number[][]} K - NxN symmetric stiffness matrix
 * @returns {{ omega: number[], phi: number[][] }} frequencies and mode shapes (columns of phi)
 */
export function solveEigenNxN(M, K) {
  const n = M.length;

  // Build D^{-1/2}
  const Dinv2 = zeros(n);
  for (let i = 0; i < n; i++) {
    Dinv2[i][i] = 1 / Math.sqrt(M[i][i]);
  }

  // A = D^{-1/2} * K * D^{-1/2}
  const temp = matMatMul(Dinv2, K);
  const A = matMatMul(temp, Dinv2);

  // Solve standard eigenvalue problem
  const { lambda, V } = jacobiEigen(A);

  // Back-transform eigenvectors: phi = D^{-1/2} * V
  const phiMat = matMatMul(Dinv2, V);

  // Extract omega and normalize mode shapes
  const omega = new Array(n);
  const phi = new Array(n); // phi[mode][dof]

  for (let j = 0; j < n; j++) {
    omega[j] = Math.sqrt(Math.max(lambda[j], 0));

    // Extract column j as mode shape
    const mode = new Array(n);
    for (let i = 0; i < n; i++) mode[i] = phiMat[i][j];

    // Normalize so max absolute component = 1
    const maxAbs = Math.max(...mode.map(Math.abs), 1e-15);
    for (let i = 0; i < n; i++) mode[i] /= maxAbs;

    phi[j] = mode;
  }

  return { omega, phi };
}
