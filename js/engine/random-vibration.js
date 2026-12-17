// ===== Random vibration of a 1-DOF system =====
// (versión original extraída de vibracion-aleatoria.js; se corrige en el commit siguiente)

/** |H(w)|^2 for H = 1/(k - m w^2 + i c w) */
export function receptance2(m, k, c, w) {
  const re = k - m * w * w;
  const im = c * w;
  return 1 / (re * re + im * im);
}

/** "Analytical" RMS for white noise of level S0. */
export function sigmaWhiteAnalytic(S0, m, k, c) {
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * m * wn);
  return Math.sqrt(Math.PI * S0 / (2 * zeta * wn * wn * wn * m * m));
}

/** "Numerical" RMS: sigma^2 = (1/pi) * integral_0^wMax Sxx dw (rectangle rule, Nw points). */
export function sigmaNumeric(Sff, m, k, c, wMax, Nw = 500) {
  let s = 0;
  const dw = wMax / Nw;
  for (let i = 1; i <= Nw; i++) {
    const w = i * dw;
    s += receptance2(m, k, c, w) * Sff(w) * dw;
  }
  return Math.sqrt(s / Math.PI);
}

/** Amplitude of each cosine in the random-phase synthesis of the force. */
export function synthesisAmplitude(S, dw) {
  return Math.sqrt(2 * S * dw);
}
