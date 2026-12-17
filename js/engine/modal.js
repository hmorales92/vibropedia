// ===== Modal quantities for N-DOF systems with diagonal mass matrix =====
// (versión original extraída de analisis-modal.js; se corrige en el commit siguiente)

/** Generalized (modal) mass M_r = phi_r^T M phi_r. phi[r][i], Mdiag[i]. */
export function modalMasses(phi, Mdiag) {
  return phi.map(p => p.reduce((s, v, i) => s + v * Mdiag[i] * v, 0));
}

/** Participation factor Gamma_r = phi_r^T M {1} / M_r. */
export function participationFactors(phi, Mdiag) {
  const Mr = modalMasses(phi, Mdiag);
  return phi.map((p, r) => p.reduce((s, v, i) => s + v * Mdiag[i], 0) / Mr[r]);
}

/** Percentage shown for each mode (original: Gamma^2 / sum Gamma^2). */
export function participationPercent(phi, Mdiag) {
  const g = participationFactors(phi, Mdiag);
  const tot = g.reduce((s, v) => s + v * v, 0);
  return g.map(v => (v * v) / tot * 100);
}
