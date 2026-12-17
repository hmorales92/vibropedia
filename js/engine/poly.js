// ===== Polynomial roots and small complex helpers =====
// Complex numbers are plain {re, im} objects.

export const C = (re, im = 0) => ({ re, im });
export const cadd = (a, b) => C(a.re + b.re, a.im + b.im);
export const csub = (a, b) => C(a.re - b.re, a.im - b.im);
export const cmul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const cdiv = (a, b) => {
  const d = b.re * b.re + b.im * b.im;
  return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const cabs = a => Math.hypot(a.re, a.im);
export const cscale = (a, s) => C(a.re * s, a.im * s);
export const cexpj = th => C(Math.cos(th), Math.sin(th));
export function csqrt(a) {
  const r = cabs(a);
  const re = Math.sqrt((r + a.re) / 2);
  const im = Math.sign(a.im || 1) * Math.sqrt(Math.max(0, (r - a.re) / 2));
  return C(re, im);
}
/** Polar → complex, angle in degrees. */
export const polar = (amp, deg) => C(amp * Math.cos(deg * Math.PI / 180), amp * Math.sin(deg * Math.PI / 180));
/** Complex → {amp, deg} with the angle in 0..360. */
export function toPolar(a) {
  let deg = Math.atan2(a.im, a.re) * 180 / Math.PI;
  if (deg < 0) deg += 360;
  if (deg >= 359.9999995) deg = 0;
  return { amp: cabs(a), deg };
}

/** Evaluate a polynomial with complex coefficients, highest power first. */
export function polyval(coef, z) {
  let acc = C(0, 0);
  for (const c of coef) acc = cadd(cmul(acc, z), typeof c === 'number' ? C(c) : c);
  return acc;
}

/**
 * All roots of a polynomial (Durand-Kerner / Weierstrass iteration, then a
 * few Newton polishing steps). Coefficients, highest power first, may be
 * numbers or {re, im}.
 * @returns {{re:number, im:number}[]}
 */
export function polyRoots(coefIn) {
  let coef = coefIn.map(c => (typeof c === 'number' ? C(c) : c));
  while (coef.length > 1 && cabs(coef[0]) === 0) coef = coef.slice(1);
  const n = coef.length - 1;
  if (n < 1) return [];
  const lead = coef[0];
  const a = coef.map(c => cdiv(c, lead));
  // initial guesses on a circle that bounds the roots (Cauchy bound)
  let bound = 0;
  for (let i = 1; i <= n; i++) bound = Math.max(bound, cabs(a[i]));
  const R = 1 + bound;
  let z = Array.from({ length: n }, (_, k) => cmul(C(R * 0.9), cexpj(2 * Math.PI * k / n + 0.4)));
  for (let it = 0; it < 500; it++) {
    let delta = 0;
    const next = z.map((zi, i) => {
      let den = C(1);
      for (let j = 0; j < n; j++) if (j !== i) den = cmul(den, csub(zi, z[j]));
      const step = cdiv(polyval(a, zi), den);
      delta = Math.max(delta, cabs(step) / Math.max(1, cabs(zi)));
      return csub(zi, step);
    });
    z = next;
    if (delta < 1e-15) break;
  }
  // Newton polishing
  const der = a.slice(0, n).map((c, i) => cscale(c, n - i));
  return z.map(zi => {
    let r = zi;
    for (let k = 0; k < 3; k++) {
      const d = polyval(der, r);
      if (cabs(d) === 0) break;
      r = csub(r, cdiv(polyval(a, r), d));
    }
    return r;
  });
}

/** Real roots (imaginary part negligible), sorted ascending. */
export function realRoots(coef, tol = 1e-7) {
  return polyRoots(coef)
    .filter(r => Math.abs(r.im) <= tol * Math.max(1, Math.abs(r.re)))
    .map(r => r.re)
    .sort((x, y) => x - y);
}

/** Solve a 2×2 complex linear system [[a, b], [c, d]]·[x, y] = [e, f]. */
export function solve2(a, b, c, d, e, f) {
  const det = csub(cmul(a, d), cmul(b, c));
  return [cdiv(csub(cmul(e, d), cmul(b, f)), det), cdiv(csub(cmul(a, f), cmul(c, e)), det)];
}
