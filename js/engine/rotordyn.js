// ===== Rotordynamics for the level 8 laboratories =====
// Overhung rotor with gyroscopic effect (Campbell diagram), fluid-film
// instability (oil whirl and whip), influence-coefficient balancing and
// torsional natural frequencies. Pure functions, SI units.

import { C, cadd, csub, cmul, cdiv, cabs, cscale, polar, toPolar, polyRoots, realRoots, solve2 } from './poly.js';
import { buildChainMatricesN, solveEigenNxN } from './eigenNdof.js';

export const STEEL = { E: 2.07e11, rho: 7850 };

// ===== 1. Overhung rotor: Campbell diagram =====

/**
 * Overhung (cantilever) rotor: massless shaft of length L clamped at the
 * bearing, rigid disk at the free end. Tip stiffness for deflection u and
 * slope θ (Euler-Bernoulli cantilever):
 *   [F; M] = EI/L³ · [12, −6L; −6L, 4L²] · [u; θ]
 */
export function cantileverStiffness(E, I, L) {
  const s = E * I / L ** 3;
  return { k11: 12 * s, k12: -6 * L * s, k22: 4 * L * L * s };
}

/** Mass properties of a solid disk (diameter D, thickness h). */
export function diskProps(D, h, rho = STEEL.rho) {
  const m = rho * Math.PI * D * D / 4 * h;
  const Ip = m * D * D / 8;
  const Id = m * (3 * (D / 2) ** 2 + h * h) / 12;
  return { m, Ip, Id };
}

/** Second moment of area of a solid round shaft. */
export const shaftI = d => Math.PI * d ** 4 / 64;

/**
 * Whirl frequencies of the overhung rotor at spin speed Ω (rad/s). For
 * circular whirl z = Z·e^{jωt} (z = x + jy, rotation X→Y positive), the
 * gyroscopic moment Ip·Ω·ω stiffens forward whirl (ω > 0) and softens
 * backward whirl (ω < 0):
 *   (k11 − m ω²)(k22 − Id ω² + Ip Ω ω) − k12² = 0
 * a quartic in ω with four real roots: two forward (ω > 0), two backward.
 * @returns {{forward:number[], backward:number[]}} rad/s, ascending in |ω|
 */
export function whirlFrequencies({ k11, k12, k22 }, { m, Id, Ip }, Omega) {
  const coef = [
    m * Id,
    -m * Ip * Omega,
    -(k11 * Id + m * k22),
    k11 * Ip * Omega,
    k11 * k22 - k12 * k12,
  ];
  const roots = realRoots(coef, 1e-6);
  return {
    forward: roots.filter(r => r > 0).sort((a, b) => a - b),
    backward: roots.filter(r => r < 0).map(r => -r).sort((a, b) => a - b),
  };
}

/**
 * Forward synchronous critical speeds: whirl frequency equal to the spin
 * speed (ω = Ω) gives (k11 − mΩ²)(k22 − (Id − Ip)Ω²) − k12² = 0, a quadratic
 * in Ω². When Ip > Id (a disk) the second forward mode never reaches 1X.
 * @returns {number[]} rad/s, ascending
 */
export function forwardCriticals({ k11, k12, k22 }, { m, Id, Ip }) {
  const a = m * (Id - Ip);
  const b = -(k11 * (Id - Ip) + m * k22);
  const c = k11 * k22 - k12 * k12;
  let lambdas;
  if (Math.abs(a) < 1e-14 * Math.abs(b)) lambdas = [-c / b];
  else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return [];
    const sq = Math.sqrt(disc);
    lambdas = [(-b - sq) / (2 * a), (-b + sq) / (2 * a)];
  }
  return lambdas.filter(l => l > 0).map(Math.sqrt).sort((x, y) => x - y);
}

/**
 * Steady unbalance response of the overhung rotor at speed Ω: unbalance
 * mu = m·e on the disk, viscous damping c on the tip deflection (a didactic
 * equivalent of the bearing damping). Forward synchronous whirl:
 *   [k11 − mΩ² + jcΩ, k12; k12, k22 − (Id − Ip)Ω²]·[U; Θ] = [mu Ω²; 0]
 * @returns {{amp:number, lag:number, tilt:number}} tip amplitude (m, 0-pk),
 *   phase lag in degrees (Bently convention), tilt amplitude (rad)
 */
export function overhungUnbalance({ k11, k12, k22 }, { m, Id, Ip }, { mu, c }, Omega) {
  const w2 = Omega * Omega;
  const [U, T] = solve2(
    C(k11 - m * w2, c * Omega), C(k12),
    C(k12), C(k22 - (Id - Ip) * w2),
    C(mu * w2), C(0),
  );
  const p = toPolar(U);
  // response = Re{U e^{jΩt}} → lag = −arg U
  return { amp: p.amp, lag: (360 - p.deg) % 360, tilt: cabs(T) };
}

// ===== 2. Fluid-film bearing instability (Bently-Muszynska model) =====
// Journal force: F = −K_b·z − D_b·(ż − jλΩ z). The fluid rotates at λΩ
// (λ ≈ 0.48 for a plain circular bearing), which produces a tangential
// force that drives forward whirl.

/**
 * Rigid rotor of mass M in the fluid bearing: M s² + D s + K − jλΩD = 0.
 * Instability threshold (exact for this model): Ω_th = √(K/M)/λ, where the
 * whirl frequency equals λ·Ω_th = √(K/M).
 */
export const whirlThreshold = (K, M, lambda) => Math.sqrt(K / M) / lambda;

/** Eigenvalues s of the rigid-rotor model at speed Ω (two roots). */
export function rigidWhirlRoots(M, D, K, lambda, Omega) {
  return polyRoots([C(M), C(D), C(K, -lambda * Omega * D)]);
}

/**
 * Linear eigenvalues of the flexible two-station model (disk M on a shaft of
 * stiffness Ks, massless journal in the bearing):
 *   (M s² + Ds s + Ks)(Db s + Kb + Ks − jλΩDb) − Ks² = 0
 */
export function flexibleWhirlRoots({ M, Ks, Ds, Kb, Db, lambda }, Omega) {
  const a = [C(M), C(Ds), C(Ks)];
  const b = [C(Db), C(Kb + Ks, -lambda * Omega * Db)];
  const coef = [
    cmul(a[0], b[0]),
    cadd(cmul(a[0], b[1]), cmul(a[1], b[0])),
    cadd(cmul(a[1], b[1]), cmul(a[2], b[0])),
    csub(cmul(a[2], b[1]), C(Ks * Ks)),
  ];
  return polyRoots(coef);
}

/** Largest real part (growth rate, 1/s) of a set of roots. */
export const maxGrowth = roots => roots.reduce((m, r) => Math.max(m, r.re), -Infinity);

/**
 * Speed where the largest growth rate crosses zero (bisection on Ω).
 * @param {(Omega:number)=>{re:number,im:number}[]} rootsAt
 */
export function thresholdSpeed(rootsAt, OmegaMax) {
  let lo = 0, hi = OmegaMax;
  if (maxGrowth(rootsAt(hi)) <= 0) return Infinity;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (maxGrowth(rootsAt(mid)) > 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Nonlinear time simulation of the two-station model. The bearing stiffness
 * and damping grow with the journal eccentricity e = |z2|/c (c = radial
 * clearance): Kb = K0/(1 − e²)^1.5, Db = D0/(1 − e²)^1.5. The journal is
 * massless, so its equation is first order:
 *   M z1'' + Ds z1' + Ks (z1 − z2) = mu Ω² e^{jΩt}
 *   Db (z2' − jλΩ z2) + Kb z2 + Ks (z2 − z1) = 0
 * Returns synchronously sampled disk and journal motion after the
 * transient: `perRev` samples per revolution over `revs` revolutions.
 */
export function simulateWhirl(p, Omega, { settleRevs = 80, revs = 32, perRev = 64, seed = 1e-6 } = {}) {
  const { M, Ks, Ds, K0, D0, lambda, clearance, mu } = p;
  const T = 2 * Math.PI / Omega;
  // time step: accuracy for the oscillating shaft mode and the spin
  // (ω·dt ≤ 0.25), RK4 stability for the journal's first-order pole, whose
  // largest rate is (K0 + Ks)/D0 at the bearing centre
  const dtMax = Math.min(0.25 / Math.max(Math.sqrt(Ks / M), Omega), 2 / ((K0 + Ks) / D0));
  const sub = Math.max(1, Math.ceil((T / perRev) / dtMax));
  const dt = T / perRev / sub;
  const fu = mu * Omega * Omega;
  const rhs = (t, s, out) => {
    const [x1, y1, u1, v1, x2, y2] = s;
    const e = Math.min(Math.hypot(x2, y2) / clearance, 0.995);
    const g = (1 - e * e) ** 1.5;
    const Kb = K0 / g, Db = D0 / g;
    const ct = Math.cos(Omega * t), st = Math.sin(Omega * t);
    out[0] = u1; out[1] = v1;
    out[2] = (fu * ct - Ds * u1 - Ks * (x1 - x2)) / M;
    out[3] = (fu * st - Ds * v1 - Ks * (y1 - y2)) / M;
    // z2' = jλΩ z2 − (Kb z2 + Ks (z2 − z1))/Db
    out[4] = -lambda * Omega * y2 - (Kb * x2 + Ks * (x2 - x1)) / Db;
    out[5] = lambda * Omega * x2 - (Kb * y2 + Ks * (y2 - y1)) / Db;
  };
  let s = [seed * clearance, 0, 0, 0, 0, 0];
  const k1 = new Array(6), k2 = new Array(6), k3 = new Array(6), k4 = new Array(6), tmp = new Array(6);
  let t = 0;
  const step = () => {
    rhs(t, s, k1);
    for (let i = 0; i < 6; i++) tmp[i] = s[i] + dt / 2 * k1[i];
    rhs(t + dt / 2, tmp, k2);
    for (let i = 0; i < 6; i++) tmp[i] = s[i] + dt / 2 * k2[i];
    rhs(t + dt / 2, tmp, k3);
    for (let i = 0; i < 6; i++) tmp[i] = s[i] + dt * k3[i];
    rhs(t + dt, tmp, k4);
    for (let i = 0; i < 6; i++) s[i] += dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    t += dt;
  };
  for (let i = 0; i < settleRevs * perRev * sub; i++) step();
  const n = revs * perRev;
  const out = { x1: new Float64Array(n), y1: new Float64Array(n), x2: new Float64Array(n), y2: new Float64Array(n), fs: perRev * Omega / (2 * Math.PI) };
  for (let i = 0; i < n; i++) {
    // phase reference: t = whole revolutions (Keyphasor at ωt = 0)
    out.x1[i] = s[0]; out.y1[i] = s[1]; out.x2[i] = s[4]; out.y2[i] = s[5];
    for (let j = 0; j < sub; j++) step();
  }
  return out;
}

// ===== 3. Influence-coefficient balancing =====
// Vectors are {amp, deg}. Vibration phase is the lag from the Keyphasor
// (Bently convention, against rotation) and weight angles are measured
// against rotation from the Keyphasor mark too, so the rotor is linear in
// that convention: response = H · weight.

const V = p => polar(p.amp, p.deg);

/** Single plane: H = (V1 − V0)/T, correction W = −V0/H. */
export function balanceSinglePlane(V0, V1, trial) {
  const H = cdiv(csub(V(V1), V(V0)), V(trial));
  const W = cdiv(cscale(V(V0), -1), H);
  return { H: toPolar(H), correction: toPolar(W) };
}

/**
 * Two planes, two sensors, one trial run per plane (trial removed before
 * the next run): H_ij = (V_i(run j) − V_i(run 0))/T_j, W = −H⁻¹·V0.
 * @param {[object, object]} V0  sensors 1, 2 in the reference run
 * @param {[object, object]} V1  run with trial T1 in plane 1
 * @param {[object, object]} V2  run with trial T2 in plane 2
 */
export function balanceTwoPlane(V0, V1, V2, T1, T2) {
  const h11 = cdiv(csub(V(V1[0]), V(V0[0])), V(T1));
  const h21 = cdiv(csub(V(V1[1]), V(V0[1])), V(T1));
  const h12 = cdiv(csub(V(V2[0]), V(V0[0])), V(T2));
  const h22 = cdiv(csub(V(V2[1]), V(V0[1])), V(T2));
  const [W1, W2] = solve2(h11, h12, h21, h22, cscale(V(V0[0]), -1), cscale(V(V0[1]), -1));
  return { H: [[h11, h12], [h21, h22]].map(r => r.map(toPolar)), W1: toPolar(W1), W2: toPolar(W2) };
}

/** Response of a linear rotor: sensors = H · weights + V_initial. */
export function rotorResponse(H, weights, Vinit) {
  return Vinit.map((v0, i) => {
    let acc = V(v0);
    weights.forEach((w, j) => { if (w && w.amp) acc = cadd(acc, cmul(V(H[i][j]), V(w))); });
    return toPolar(acc);
  });
}

/**
 * Split a weight between the two neighbouring holes of a pattern of
 * nHoles equally spaced holes (hole 0 at 0°):
 *   W_a = W·sin(θ_b − θ)/sin β,   W_b = W·sin(θ − θ_a)/sin β
 */
export function splitWeight({ amp, deg }, nHoles) {
  const beta = 360 / nHoles;
  const ia = Math.floor(((deg % 360) + 360) % 360 / beta);
  const a = ia * beta, b = a + beta;
  const r = Math.PI / 180;
  const s = Math.sin(beta * r);
  return [
    { hole: ia % nHoles, deg: a, amp: amp * Math.sin((b - deg) * r) / s },
    { hole: (ia + 1) % nHoles, deg: b % 360, amp: amp * Math.sin((deg - a) * r) / s },
  ];
}

// ===== 4. Torsional vibration of a shaft line =====

/**
 * Free-free torsional chain: inertias J[i] (kg·m²) joined by shaft
 * stiffnesses k[i] (N·m/rad). The first mode is the rigid rotation (0 Hz).
 * @returns {{omega:number[], phi:number[][]}}
 */
export function torsionalModes(J, k) {
  const { M, K } = buildChainMatricesN(J, [0, ...k, 0]);
  return solveEigenNxN(M, K);
}

/** Two inertias on one shaft: ω = √(k(J1 + J2)/(J1·J2)). */
export const twoInertiaFrequency = (J1, J2, k) => Math.sqrt(k * (J1 + J2) / (J1 * J2));

/** Torsional stiffness of a solid round shaft: k = G·π d⁴/(32 L). */
export const shaftTorsionalStiffness = (G, d, L) => G * Math.PI * d ** 4 / (32 * L);

/**
 * Steady twist amplitude of each shaft of the chain under a harmonic torque
 * T0 on inertia `at`, modal damping ζ in every mode (rigid mode excluded
 * from damping). Returns the twist (rad, 0-pk) of each shaft section.
 */
export function torsionalForced(J, k, zeta, T0, at, omega) {
  const { omega: wn, phi } = torsionalModes(J, k);
  const n = J.length;
  const x = Array.from({ length: n }, () => C(0));
  for (let r = 0; r < n; r++) {
    const ph = phi[r];
    const mr = ph.reduce((s, v, i) => s + J[i] * v * v, 0);
    const den = C(wn[r] * wn[r] - omega * omega, 2 * zeta * wn[r] * omega);
    const q = cdiv(C(ph[at] * T0 / mr), den);
    for (let i = 0; i < n; i++) x[i] = cadd(x[i], cscale(q, ph[i]));
  }
  return k.map((_, i) => cabs(csub(x[i + 1], x[i])));
}
