// ===== Unbalanced Jeffcott rotor (rigid disk on flexible bearings) =====
//
//  m x'' + cx x' + kx x = m0e ω² cos ωt
//  m y'' + cy y' + ky y = m0e ω² sin ωt          (rotation counter-clockwise, x → y)
//
// Steady state: x = Re(X e^{iωt}), y = Re(Y e^{iωt}) with
//  X = m0eω² / (kx − mω² + i cx ω),   Y = −i m0eω² / (ky − mω² + i cy ω).
// Writing z = x + i y = Rf e^{i(ωt+αf)} + Rb e^{−i(ωt−αb)}:
//  Rf = |X + iY| / 2 (forward, with rotation), Rb = |X − iY| / 2 (backward).
// For isotropic bearings Rb = 0 and the orbit is a forward circle.

const cabs = z => Math.hypot(z.re, z.im);
const cdiv = (a, b) => {
  // Undamped and exactly at the critical speed the response is unbounded;
  // a vanishing imaginary part keeps the result finite (and huge) for plotting.
  if (b.re === 0 && b.im === 0) b = { re: 0, im: 1e-12 };
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};

/** Speed region from r = ω/ωn. ±10 % around the critical speed is flagged. */
export function speedRegion(r) {
  if (Math.abs(r - 1) < 0.1) return 'critica';
  return r < 1 ? 'subcritico' : 'supercritico';
}

/**
 * Steady-state unbalance response.
 * @returns {{X, Y, ampX, ampY, lagX, lagY, Rf, Rb, precession}}
 *   lag in degrees (0 below the critical speed, → 180 above it),
 *   precession 'directa' | 'inversa' | 'lineal'.
 */
export function unbalanceResponse({ m, kx, ky = kx, cx, cy = cx, me, omega }) {
  const F = me * omega * omega;
  const X = cdiv({ re: F, im: 0 }, { re: kx - m * omega * omega, im: cx * omega });
  const Y = cdiv({ re: 0, im: -F }, { re: ky - m * omega * omega, im: cy * omega });
  const Rf = Math.hypot(X.re - Y.im, X.im + Y.re) / 2;
  const Rb = Math.hypot(X.re + Y.im, X.im - Y.re) / 2;
  const lagX = (Math.atan2(cx * omega, kx - m * omega * omega) * 180) / Math.PI;
  const lagY = (Math.atan2(cy * omega, ky - m * omega * omega) * 180) / Math.PI;
  let precession = 'directa';
  if (Math.abs(Rf - Rb) < 1e-6 * (Rf + Rb + 1e-30)) precession = 'lineal';
  else if (Rb > Rf) precession = 'inversa';
  return { X, Y, ampX: cabs(X), ampY: cabs(Y), lagX, lagY, Rf, Rb, precession };
}

/** Points of the steady-state orbit over one revolution. */
export function steadyOrbit(resp, omega, n = 181) {
  const xs = [], ys = [];
  for (let i = 0; i < n; i++) {
    const th = (2 * Math.PI * i) / (n - 1);
    xs.push(resp.X.re * Math.cos(th) - resp.X.im * Math.sin(th));
    ys.push(resp.Y.re * Math.cos(th) - resp.Y.im * Math.sin(th));
  }
  return { x: xs, y: ys, keyX: resp.X.re, keyY: resp.Y.re };
}
