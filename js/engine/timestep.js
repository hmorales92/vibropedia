// ===== Time-step selection for explicit RK4 integration =====
//
// RK4 is only stable for ω·dt < ~2.8 and only accurate (amplitude and phase
// error well below 1 % over many cycles) for ω·dt ≲ 0.1, where ω is the
// highest frequency present in the solution. The step must therefore be
// chosen from the natural frequency as well as from the forcing frequency.
// When a forcing period exists, dt divides it exactly so that stroboscopic
// (Poincaré / keyphasor) samples fall on integration points.

export const RK4_ACCURACY = 0.1; // ω_max · dt

/**
 * @param {object} o
 * @param {number} o.omegaMax   highest frequency in the solution (rad/s)
 * @param {number} [o.Texc]     forcing period (s); dt is aligned to it
 * @param {number} o.tEnd       desired simulation length (s)
 * @param {number} [o.maxSteps] cap on the number of steps (keeps the UI fast)
 * @param {number} [o.pointsPerPeriod] minimum samples per forcing period
 * @returns {{dt:number, tEnd:number, nSteps:number, shortened:boolean}}
 */
export function chooseTimeStep({ omegaMax, Texc = 0, tEnd, maxSteps = 120000, pointsPerPeriod = 40 }) {
  let dtMax = RK4_ACCURACY / Math.max(omegaMax, 1e-9);
  let dt = dtMax;
  if (Texc > 0 && Number.isFinite(Texc)) {
    dtMax = Math.min(dtMax, Texc / pointsPerPeriod);
    dt = Texc / Math.ceil(Texc / dtMax);
  }
  let end = tEnd;
  let shortened = false;
  if (end / dt > maxSteps) {
    shortened = true;
    end = maxSteps * dt;
    if (Texc > 0 && end >= Texc) end = Math.floor(end / Texc) * Texc;
  }
  return { dt, tEnd: end, nSteps: Math.round(end / dt), shortened };
}

/** Rotor: step from max(ω, ωn), aligned to the rotation period. */
export function rotorTimeStep(omegaExc, wn) {
  const Texc = omegaExc > 0 ? (2 * Math.PI) / omegaExc : 0;
  return chooseTimeStep({ omegaMax: Math.max(omegaExc, wn), Texc, tEnd: 1 }).dt;
}

/** Nonlinear oscillator: step from max(ω, ωn,eff), aligned to the forcing period. */
export function nonlinearTimeStep(omegaExc, wn) {
  const Texc = omegaExc > 0 ? (2 * Math.PI) / omegaExc : 0;
  return chooseTimeStep({ omegaMax: Math.max(omegaExc, wn), Texc, tEnd: 1 }).dt;
}
