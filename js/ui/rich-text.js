// ===== Lesson text with equations =====
// $…$ and $$…$$ are replaced by the MathML built by scripts/build-math.mjs.
// If an equation is missing from the generated file (npm run math was not
// run) the LaTeX source is shown instead, so nothing breaks.

import { MATH } from '../lessons/math.generated.js';

const escapeHtml = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function mathHtml(tex, block = false) {
  const key = `${block ? 'block' : 'inline'}:${tex.trim()}`;
  const ml = MATH[key];
  if (ml) return block ? `<div class="math-block">${ml}</div>` : `<span class="math-inline">${ml}</span>`;
  return `<code class="math-fallback">${escapeHtml(tex)}</code>`;
}

export function richText(html) {
  if (!html) return '';
  return String(html)
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => mathHtml(tex, true))
    .replace(/\$([^$\n]+?)\$/g, (_, tex) => mathHtml(tex, false));
}
