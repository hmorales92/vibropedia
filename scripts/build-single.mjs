// ===== Build dist/Vibropedia.html: the whole app in one file =====
//
// The file opens with a double click (file://), needs no internet and no
// installation. It contains:
//   - the three style sheets, inlined;
//   - Plotly (cartesian bundle, same version as the CDN in index.html), inlined;
//   - js/app.js and every simulator, bundled by esbuild into one classic
//     script (the dynamic import() calls in app.js are resolved at build time).
//
// Usage: npm run build   (after npm install)

import { build } from 'esbuild';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const outFile = path.join(root, 'dist', 'Vibropedia.html');

// Text inside <script>/<style> must not close the tag early
const safeScript = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const safeStyle = (css) => css.replace(/<\/style/gi, '<\\/style');

async function main() {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  let html = await readFile(path.join(root, 'index.html'), 'utf8');

  // 1. Style sheets
  const cssLinks = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">\s*/g)];
  if (cssLinks.length === 0) throw new Error('index.html: no se encontraron hojas de estilo');
  const css = (await Promise.all(cssLinks.map(async ([, href]) =>
    `/* ${href} */\n` + await readFile(path.join(root, href), 'utf8')))).join('\n');
  html = html.replace(cssLinks[0][0], `<style>\n${safeStyle(css)}\n</style>\n  `);
  for (const link of cssLinks.slice(1)) html = html.replace(link[0], '');

  // 2. Plotly
  const plotlyTag = html.match(/<script src="https:\/\/cdn\.plot\.ly\/plotly-([\d.]+)\.min\.js"><\/script>/);
  if (!plotlyTag) throw new Error('index.html: no se encontró la etiqueta de Plotly');
  const plotlyPkg = require('plotly.js-cartesian-dist-min/package.json');
  if (plotlyPkg.version !== plotlyTag[1]) {
    throw new Error(`Plotly del CDN (${plotlyTag[1]}) y el de npm (${plotlyPkg.version}) no coinciden`);
  }
  const plotly = await readFile(require.resolve('plotly.js-cartesian-dist-min/plotly-cartesian.min.js'), 'utf8');
  html = html.replace(plotlyTag[0], () => `<script>\n${safeScript(plotly)}\n</script>`);

  // 3. Application code
  const result = await build({
    entryPoints: [path.join(root, 'js', 'app.js')],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
    write: false,
    logLevel: 'warning',
  });
  const app = result.outputFiles[0].text;
  if (/\bimport\s*\(/.test(app)) throw new Error('quedó un import() dinámico sin resolver');
  const appTag = '<script type="module" src="js/app.js"></script>';
  if (!html.includes(appTag)) throw new Error('index.html: no se encontró js/app.js');
  html = html.replace(appTag, () => `<script>\n${safeScript(app)}\n</script>`);

  const stamp = `<!-- Vibropedia ${pkg.version} · archivo único generado con npm run build · ${new Date().toISOString().slice(0, 10)} -->`;
  html = html.replace('<!DOCTYPE html>', `<!DOCTYPE html>\n${stamp}`);

  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, html, 'utf8');
  const { size } = await stat(outFile);
  console.log(`Listo: ${path.relative(root, outFile)} (${(size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
