// ===== Global settings: language and unit system =====
// Stored in localStorage; every change fires `vibropedia:settings` on window
// so the app can re-render the page with the new language or units.

const STORAGE_KEY = 'vibropedia.settings';
const DEFAULTS = { lang: 'es', units: 'si' };
const state = { ...DEFAULTS };

try {
  const saved = JSON.parse(globalThis.window?.localStorage?.getItem(STORAGE_KEY) || 'null');
  if (saved && (saved.lang === 'es' || saved.lang === 'en')) state.lang = saved.lang;
  if (saved && (saved.units === 'si' || saved.units === 'imp')) state.units = saved.units;
} catch { /* storage unavailable: defaults */ }

export const getLang = () => state.lang;
export const getUnits = () => state.units;
export const isEnglish = () => state.lang === 'en';
export const isImperial = () => state.units === 'imp';

/** Change one or both settings. */
export function setSettings(patch) {
  let changed = false;
  for (const key of ['lang', 'units']) {
    if (patch[key] && patch[key] !== state[key]) { state[key] = patch[key]; changed = true; }
  }
  if (!changed) return;
  try { globalThis.window?.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  if (typeof document !== 'undefined') document.documentElement.lang = state.lang;
  globalThis.window?.dispatchEvent(new CustomEvent('vibropedia:settings', { detail: { ...state } }));
}

/** Pick the text for the current language from {es, en} (or a plain string). */
export function pick(text) {
  if (text == null) return '';
  if (typeof text !== 'object' || Array.isArray(text)) return text;
  return text[state.lang] ?? text.es ?? '';
}
