// ===== Time-step selection for explicit RK4 integration =====
// (versión original extraída de los simuladores; se corrige en el commit siguiente)

/** Rotor: dt = Texc/100 (only the forcing period is considered). */
export function rotorTimeStep(omegaExc /*, wn */) {
  const Texc = omegaExc > 0 ? (2 * Math.PI) / omegaExc : 1;
  return Texc / 100;
}

/** Nonlinear oscillator: dt = max(Texc, Tn)/200. */
export function nonlinearTimeStep(omegaExc, wn) {
  const T = Math.max(2 * Math.PI / omegaExc, 2 * Math.PI / (wn || 1));
  return T / 200;
}
