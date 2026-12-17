// ===== Unit systems =====
// The physics always runs in SI. In imperial mode the values shown to the
// user (slider read-outs, value chips, chart axes) are converted here, so the
// simulators do not need to know which system is selected.
//
// Vibration amplitudes follow the usual convention of each system:
//   SI:       displacement µm pk-pk, velocity mm/s RMS, acceleration m/s² pk
//   imperial: displacement mil pk-pk, velocity in/s pk,  acceleration g pk
// (see the measurement laboratory, nivel6/unidades-medicion).

import { isImperial } from './settings.js';

export const G = 9.80665; // standard gravity, m/s²

// SI unit → [imperial unit, factor]. Longest units are matched first.
export const UNIT_TABLE = {
  'm/s²': ['in/s²', 39.37007874],
  'm/s': ['in/s', 39.37007874],
  'mm/s': ['in/s', 0.03937007874],
  'mm': ['in', 0.03937007874],
  'µm': ['mil', 0.03937007874],
  'μm': ['mil', 0.03937007874],
  'm': ['in', 39.37007874],
  'cm': ['in', 0.3937007874],
  'm²': ['in²', 1550.0031],
  'm⁴': ['in⁴', 2402509.61],
  'kg': ['lb', 2.204622622],
  'kg/m': ['lb/in', 0.05599741],
  'kg/m³': ['lb/in³', 3.6127292e-5],
  'kg·m': ['lb·in', 86.79616],
  'kg·m²': ['lb·in²', 3417.1719],
  'N': ['lbf', 0.2248089431],
  'kN': ['lbf', 224.8089431],
  'N/m': ['lbf/in', 0.005710147],
  'kN/m': ['lbf/in', 5.710147],
  'MN/m': ['lbf/in', 5710.147],
  'Ns/m': ['lbf·s/in', 0.005710147],
  'N·s/m': ['lbf·s/in', 0.005710147],
  'kN·s/m': ['lbf·s/in', 5.710147],
  'N·s': ['lbf·s', 0.2248089431],
  'N·m': ['lbf·in', 8.850745791],
  'N·m/rad': ['lbf·in/rad', 8.850745791],
  'kN·m/rad': ['lbf·in/rad', 8850.745791],
  'MN·m/rad': ['lbf·in/rad', 8850745.791],
  'N·m²': ['lbf·in²', 348.4523],
  'Pa': ['psi', 1.4503774e-4],
  'kPa': ['psi', 0.14503774],
  'MPa': ['psi', 145.03774],
  'GPa': ['Mpsi', 0.14503774],
  'kW': ['hp', 1.341022],
};

const UNITS_BY_LENGTH = Object.keys(UNIT_TABLE).sort((a, b) => b.length - a.length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_ALT = UNITS_BY_LENGTH.map(esc).join('|');
// a number, optional space, a unit not followed by another unit character
const VALUE_RE = new RegExp(
  `(^|[^\\p{L}\\d.])(-?\\d+(?:[.,]\\d+)?(?:e[+-]?\\d+)?)(\\s?)(${UNIT_ALT})(?![\\p{L}²³⁴·/\\d])`, 'gu');
const AXIS_RE = new RegExp(`\\((${UNIT_ALT})(\\s+(?:pk-pk|pp|pk|RMS|0-pk|rms))?\\)\\s*$`, 'u');

/** Format a number with about `sig` significant digits, without exponents for usual sizes. */
export function fmtNum(v, sig = 4) {
  if (!Number.isFinite(v)) return String(v);
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-4) return v.toExponential(sig - 1);
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
  return v.toFixed(Math.min(digits, 8));
}

/** Convert an SI value for display. Returns {value, unit}. */
export function toDisplay(value, unit) {
  if (!isImperial() || !(unit in UNIT_TABLE)) return { value, unit };
  const [u, f] = UNIT_TABLE[unit];
  return { value: value * f, unit: u };
}

/** Display factor and unit for an SI unit (1 and the same unit in SI mode). */
export function displayFactor(unit) {
  if (!isImperial() || !(unit in UNIT_TABLE)) return { factor: 1, unit };
  const [u, f] = UNIT_TABLE[unit];
  return { factor: f, unit: u };
}

/** Rewrite every "number SI-unit" in a text into imperial (no-op in SI mode). */
export function convertUnitText(text) {
  if (!isImperial() || !text) return text;
  return text.replace(VALUE_RE, (all, pre, num, sp, unit) => {
    const v = Number(num.replace(',', '.'));
    if (!Number.isFinite(v)) return all;
    const [u, f] = UNIT_TABLE[unit];
    const decimals = (num.split(/[.,]/)[1] || '').replace(/e.*/, '').length;
    const sig = Math.max(3, Math.min(5, decimals + 2));
    return `${pre}${fmtNum(v * f, sig)}${sp || ' '}${u}`;
  });
}

/**
 * Axis title "x (m)" → {title: "x (in)", factor}. Titles without a known
 * unit at the end keep factor 1.
 */
export function convertAxisTitle(title) {
  if (!isImperial() || typeof title !== 'string') return { title, factor: 1 };
  const m = AXIS_RE.exec(title);
  if (!m) return { title, factor: 1 };
  const [u, f] = UNIT_TABLE[m[1]];
  return { title: title.slice(0, m.index) + `(${u}${m[2] || ''})`, factor: f };
}

// ===== Vibration amplitude conventions =====

/** Sine amplitude conversions. */
export const sine = {
  ppFromPk: pk => 2 * pk,
  rmsFromPk: pk => pk / Math.SQRT2,
  pkFromRms: rms => rms * Math.SQRT2,
};

/**
 * Amplitudes of a sinusoid of displacement amplitude d0 (m, zero-to-peak) at
 * frequency f (Hz): velocity and acceleration amplitudes (zero-to-peak).
 */
export function sineKinematics(d0, f) {
  const w = 2 * Math.PI * f;
  return { d: d0, v: w * d0, a: w * w * d0 };
}

/** Displacement from peak value in m → shown value and label in the selected system. */
export function fmtDisp(pkMeters, sig = 3) {
  return isImperial()
    ? `${fmtNum(2 * pkMeters / 25.4e-6, sig)} mil pp`
    : `${fmtNum(2 * pkMeters * 1e6, sig)} µm pp`;
}

/** Velocity from peak value in m/s. */
export function fmtVel(pkMs, sig = 3) {
  return isImperial()
    ? `${fmtNum(pkMs / 0.0254, sig)} in/s pk`
    : `${fmtNum(pkMs * 1e3 / Math.SQRT2, sig)} mm/s RMS`;
}

/** Acceleration from peak value in m/s². */
export function fmtAcc(pkMs2, sig = 3) {
  return isImperial()
    ? `${fmtNum(pkMs2 / G, sig)} g pk`
    : `${fmtNum(pkMs2, sig)} m/s² pk`;
}

/**
 * Scale factor and axis label to plot peak amplitudes of a quantity in the
 * convention of the selected system. kind: 'disp' | 'vel' | 'acc'.
 */
export function ampAxis(kind) {
  const imp = isImperial();
  if (kind === 'disp') return imp ? { f: 2 / 25.4e-6, label: 'mil pp' } : { f: 2e6, label: 'µm pp' };
  if (kind === 'vel') return imp ? { f: 1 / 0.0254, label: 'in/s pk' } : { f: 1e3 / Math.SQRT2, label: 'mm/s RMS' };
  return imp ? { f: 1 / G, label: 'g pk' } : { f: 1, label: 'm/s² pk' };
}
