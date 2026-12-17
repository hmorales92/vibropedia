// ===== Modal participation for a lumped chain (diagonal mass matrix) =====
//
// For base excitation of a chain, the participation factor of mode r is
//   Γ_r = φ_rᵀ M 1 / (φ_rᵀ M φ_r)
// and the effective modal mass is
//   M_eff,r = (φ_rᵀ M 1)² / (φ_rᵀ M φ_r) = Γ_r² · M_r .
// Effective masses are independent of how the mode shapes are scaled and
// add up to the total mass, so M_eff,r / Σm is the % of mass in each mode.

/** Generalised (modal) masses M_r = φ_rᵀ M φ_r. phi[r][i] = mode r, dof i. */
export function modalMasses(phi, Mdiag) {
  return phi.map(p => p.reduce((s, v, i) => s + Mdiag[i] * v * v, 0));
}

/** Participation factors Γ_r. */
export function participationFactors(phi, Mdiag) {
  const Mr = modalMasses(phi, Mdiag);
  return phi.map((p, r) => p.reduce((s, v, i) => s + Mdiag[i] * v, 0) / Mr[r]);
}

/** Effective modal masses (kg). */
export function effectiveModalMasses(phi, Mdiag) {
  const Mr = modalMasses(phi, Mdiag);
  return phi.map((p, r) => {
    const L = p.reduce((s, v, i) => s + Mdiag[i] * v, 0);
    return (L * L) / Mr[r];
  });
}

/** Effective modal mass of each mode as % of the total mass. */
export function participationPercent(phi, Mdiag) {
  const total = Mdiag.reduce((s, v) => s + v, 0);
  return effectiveModalMasses(phi, Mdiag).map(v => (100 * v) / total);
}
