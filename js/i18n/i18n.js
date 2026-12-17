// ===== Interface language and unit display =====
// The simulators are written with Spanish labels. In English mode the text
// is translated with the phrase dictionary in en.js (longest phrase first,
// whole words only), so labels that include numbers, such as
// "Subamortiguado (ζ = 0.20)", are translated too.
//
// watch(root) keeps a part of the page translated (and its values converted
// to the selected unit system) while the simulators update it. Lesson texts
// are written in both languages and are marked with data-noi18n so the
// dictionary leaves them alone.

import { isEnglish, isImperial } from '../ui/settings.js';
import { convertUnitText } from '../ui/units.js';
import { EN, EN_RULES } from './en.js';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let phraseRe = null;
function getRe() {
  if (!phraseRe) {
    const keys = Object.keys(EN).sort((a, b) => b.length - a.length);
    phraseRe = new RegExp(`(?<![\\p{L}_])(?:${keys.map(esc).join('|')})(?![\\p{L}_])`, 'gu');
  }
  return phraseRe;
}

/** Translate a Spanish interface text to the current language. */
export function t(text) {
  if (!isEnglish() || typeof text !== 'string' || !text) return text;
  if (Object.prototype.hasOwnProperty.call(EN, text)) return EN[text];
  const trimmed = text.trim();
  if (trimmed !== text && Object.prototype.hasOwnProperty.call(EN, trimmed)) {
    return text.replace(trimmed, EN[trimmed]);
  }
  let out = text.replace(getRe(), m => EN[m]);
  for (const [re, rep] of EN_RULES) out = out.replace(re, rep);
  return out;
}

/** Translation plus unit conversion, for plain display text. */
export const localize = text => convertUnitText(t(text));

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'math', 'MATH', 'svg', 'SVG']);
const done = new WeakMap(); // node → text we wrote, to avoid reprocessing

function skipped(node) {
  for (let el = node.nodeType === 1 ? node : node.parentElement; el; el = el.parentElement) {
    if (SKIP_TAGS.has(el.tagName) || el.namespaceURI === 'http://www.w3.org/1998/Math/MathML') return 'all';
    if (el.classList?.contains('js-plotly-plot')) return 'all';
    if (el.hasAttribute?.('data-noi18n')) return 'translate';
  }
  return null;
}

function processText(node) {
  const before = node.data;
  if (!before.trim() || done.get(node) === before) return;
  const skip = skipped(node);
  if (skip === 'all') return;
  let after = skip === 'translate' ? before : t(before);
  after = convertUnitText(after);
  done.set(node, after);
  if (after !== before) node.data = after;
}

const ATTRS = ['title', 'placeholder', 'aria-label'];
function processAttrs(el) {
  if (!isEnglish() || skipped(el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) { const nv = t(v); if (nv !== v) el.setAttribute(a, nv); }
  }
}

/** Translate and convert every text below root once. */
export function localizeTree(root) {
  if (!root || (!isEnglish() && !isImperial())) return;
  const doc = root.ownerDocument || document;
  const walker = doc.createTreeWalker(root, 5 /* elements + text */);
  for (let n = walker.currentNode; n; n = walker.nextNode()) {
    if (n.nodeType === 3) processText(n);
    else processAttrs(n);
  }
}

/** Keep root localized while its contents change. Returns a stop function. */
export function watch(root) {
  if (!root || typeof MutationObserver === 'undefined') return () => {};
  localizeTree(root);
  const obs = new MutationObserver(records => {
    if (!isEnglish() && !isImperial()) return;
    for (const r of records) {
      if (r.type === 'characterData') processText(r.target);
      else if (r.type === 'attributes') processAttrs(r.target);
      else for (const n of r.addedNodes) {
        if (n.nodeType === 3) processText(n);
        else if (n.nodeType === 1) localizeTree(n);
      }
    }
  });
  obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return () => obs.disconnect();
}
