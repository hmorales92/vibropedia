// ===== Machinery diagnostics: characteristic frequencies and severity =====

/**
 * Rolling element bearing defect frequencies, as multiples of the shaft
 * speed fr (inner ring rotating, outer ring fixed).
 *   FTF  = fr/2 · (1 − (d/D)·cos φ)               cage (fundamental train)
 *   BPFO = N·fr/2 · (1 − (d/D)·cos φ)             outer race
 *   BPFI = N·fr/2 · (1 + (d/D)·cos φ)             inner race
 *   BSF  = D·fr/(2d) · (1 − ((d/D)·cos φ)²)       ball spin (a defect on a
 *          ball hits both races: the spectrum shows 2·BSF)
 * @param {{n:number, d:number, D:number, phiDeg?:number}} g  balls, ball
 *   diameter, pitch diameter (same units), contact angle in degrees
 * @param {number} [fr=1] shaft speed (Hz); with 1 the result is in orders
 */
export function bearingFrequencies({ n, d, D, phiDeg = 0 }, fr = 1) {
  const r = (d / D) * Math.cos(phiDeg * Math.PI / 180);
  return {
    ftf: fr / 2 * (1 - r),
    bpfo: n * fr / 2 * (1 - r),
    bpfi: n * fr / 2 * (1 + r),
    bsf: D * fr / (2 * d) * (1 - r * r),
  };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/**
 * Gear mesh: GMF = z1·f1, output speed f2 = f1·z1/z2, and the hunting tooth
 * frequency f_ht = GMF·n_a/(z1·z2), where n_a is the greatest common factor
 * of the tooth counts (the same pair of teeth meets again every 1/f_ht s).
 */
export function gearFrequencies(z1, z2, f1) {
  const gmf = z1 * f1;
  const na = gcd(z1, z2);
  return { gmf, f1, f2: f1 * z1 / z2, fht: gmf * na / (z1 * z2), na, ratio: z2 / z1 };
}

// ===== ISO 20816 severity =====
// Bearing-housing vibration velocity, zone boundaries in mm/s RMS, for
// industrial machines above 15 kW (ISO 20816-3:2022, Annex A — the same
// values as ISO 10816-3:2009, Tables A.1 and A.2). Group 1: large machines
// (300 kW to 50 MW, or shaft height ≥ 315 mm); group 2: medium machines
// (15 kW to 300 kW, or 160 mm ≤ shaft height < 315 mm).
export const ISO_VELOCITY = {
  1: { rigid: [2.3, 4.5, 7.1], flexible: [3.5, 7.1, 11.0] },
  2: { rigid: [1.4, 2.8, 4.5], flexible: [2.3, 4.5, 7.1] },
};

/** Zone letter for a value and its three boundaries [A/B, B/C, C/D]. */
export function zoneOf(value, [ab, bc, cd]) {
  if (value <= ab) return 'A';
  if (value <= bc) return 'B';
  if (value <= cd) return 'C';
  return 'D';
}

/**
 * Shaft relative displacement, zone boundaries in µm peak-to-peak for a
 * shaft speed n in r/min (ISO 20816 shaft vibration criteria for industrial
 * machines, formerly ISO 7919-3, Annex A): 4800/√n, 9000/√n, 13200/√n.
 */
export function isoShaftBoundaries(rpm) {
  const s = Math.sqrt(rpm);
  return [4800 / s, 9000 / s, 13200 / s];
}

/**
 * Typical operational limits suggested by the standard: ALARM = baseline
 * plus 25 % of the B/C boundary, not above 1.25·(B/C); TRIP not above
 * 1.25·(C/D).
 */
export function isoAlarmTrip(baseline, [, bc, cd]) {
  return { alarm: Math.min(baseline + 0.25 * bc, 1.25 * bc), trip: 1.25 * cd };
}

/** Overall RMS of a set of RMS components at different frequencies. */
export const overallRms = comps => Math.sqrt(comps.reduce((s, v) => s + v * v, 0));

// ===== Rotor 1X response (Jeffcott, anisotropic supports) =====

/**
 * Complex 1X receptance of one direction normalised by the unbalance
 * eccentricity: X/e = r²/(1 − r² + j·2ζr), r = Ω/ωn. Returns amplitude ratio
 * and phase lag (rad, 0..π).
 */
export function jeffcott1X(r, zeta) {
  const re = 1 - r * r, im = 2 * zeta * r;
  return { amp: r * r / Math.hypot(re, im), lag: Math.atan2(im, re) };
}
