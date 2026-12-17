// ===== Equations of the lessons → MathML =====
// Lessons write equations in LaTeX between $…$ (inline) or $$…$$ (display).
// This script converts every equation with Temml and writes
// js/lessons/math.generated.js, so the app shows MathML (built into every
// modern browser) without loading a math library at run time.
//
// Usage: npm run math   (run it after editing a lesson; npm test checks it)

import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const temml = require('temml');

/** Every LaTeX snippet found in a value (strings, arrays and objects, recursively). */
export function collectMath(value, out = new Set()) {
  if (typeof value === 'string') {
    for (const m of value.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) {
      out.add(JSON.stringify([m[1] !== undefined ? 'block' : 'inline', (m[1] ?? m[2]).trim()]));
    }
  } else if (Array.isArray(value)) {
    value.forEach(v => collectMath(v, out));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(v => collectMath(v, out));
  }
  return out;
}

export async function allLessonMath() {
  const { LESSONS } = await import(pathToFileURL(path.join(root, 'js', 'lessons', 'index.js')).href);
  return [...collectMath(LESSONS)].map(s => JSON.parse(s)).sort((a, b) => (a[1] + a[0]).localeCompare(b[1] + b[0]));
}

async function main() {
  const items = await allLessonMath();
  const out = {};
  for (const [kind, tex] of items) {
    const key = `${kind}:${tex}`;
    try {
      out[key] = temml.renderToString(tex, { displayMode: kind === 'block', throwOnError: true, annotate: false });
    } catch (err) {
      throw new Error(`Ecuación inválida: ${tex}\n${err.message}`);
    }
  }
  const file = path.join(root, 'js', 'lessons', 'math.generated.js');
  const body = `// Generado por scripts/build-math.mjs (npm run math). No editar a mano.\n` +
    `export const MATH = ${JSON.stringify(out, null, 1)};\n`;
  await writeFile(file, body, 'utf8');
  console.log(`Listo: ${items.length} ecuaciones en ${path.relative(root, file)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(err.message || err); process.exit(1); });
}
