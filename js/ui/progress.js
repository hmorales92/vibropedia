// ===== Learning progress =====
// For each laboratory the student goes through three steps:
//   read  — read the lesson (Leer)
//   sim   — tried at least one guided experiment (Simular)
//   quiz  — answered the check questions; passed when ≥ PASS_RATIO right (Verificar)
// Stored in localStorage; changes fire `vibropedia:progress`.

const STORAGE_KEY = 'vibropedia.progress';
export const PASS_RATIO = 0.7;
let data = {};

try {
  data = JSON.parse(globalThis.window?.localStorage?.getItem(STORAGE_KEY) || '{}') || {};
} catch { data = {}; }

function save() {
  try { globalThis.window?.localStorage?.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  globalThis.window?.dispatchEvent(new CustomEvent('vibropedia:progress'));
}

/** Progress of one laboratory: {read, sim, best, total, passed}. */
export function getProgress(route) {
  const p = data[route] || {};
  return { read: !!p.read, sim: !!p.sim, best: p.best || 0, total: p.total || 0, passed: !!p.passed };
}

export function markRead(route) {
  if (getProgress(route).read) return;
  data[route] = { ...data[route], read: true };
  save();
}

export function markSimulated(route) {
  if (getProgress(route).sim) return;
  data[route] = { ...data[route], sim: true };
  save();
}

/** Record a quiz attempt; keeps the best score. Returns true if passed. */
export function recordQuiz(route, correct, total) {
  const prev = getProgress(route);
  const passed = total > 0 && correct / total >= PASS_RATIO;
  data[route] = {
    ...data[route],
    best: Math.max(prev.best, correct),
    total,
    passed: prev.passed || passed,
  };
  save();
  return passed;
}

/** Number of steps done (0–3) for one laboratory. */
export function stepsDone(route) {
  const p = getProgress(route);
  return (p.read ? 1 : 0) + (p.sim ? 1 : 0) + (p.passed ? 1 : 0);
}

/** Overall summary for a list of routes. */
export function summary(routes) {
  let steps = 0, complete = 0;
  for (const r of routes) {
    const n = stepsDone(r);
    steps += n;
    if (n === 3) complete++;
  }
  return { steps, maxSteps: routes.length * 3, complete, total: routes.length };
}

export function resetProgress() {
  data = {};
  save();
}
