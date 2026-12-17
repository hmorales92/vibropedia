// ===== Jeffcott rotor with unbalance =====
// (versión original extraída de rotor-desbalanceado.js; se corrige en el commit siguiente)

/** Speed-range label shown in the badge. r = w/wn. */
export function speedRegion(r) {
  if (Math.abs(r - 1) < 0.1) return 'critica';
  return r < 0.8 ? 'subcritico' : 'supercritico';
}
