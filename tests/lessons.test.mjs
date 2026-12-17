// Revisa las lecciones del profesor interactivo: cada laboratorio del menú
// tiene lectura en español e inglés, supuestos, referencias y un quiz válido,
// y las ecuaciones convertidas a MathML están al día (npm run math).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS } from '../js/lessons/index.js';
import { MATH } from '../js/lessons/math.generated.js';
import { allLessonMath } from '../scripts/build-math.mjs';

const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const routes = [...appSrc.matchAll(/'(nivel\d)\/([a-z0-9-]+)': \(\) => import\(/g)].map(m => `${m[1]}/${m[2]}`);

test('hay una lección por laboratorio del menú y ninguna sobra', () => {
  assert.equal(routes.length, 31);
  for (const r of routes) assert.ok(LESSONS[r], `falta la lección de ${r}`);
  for (const r of Object.keys(LESSONS)) assert.ok(routes.includes(r), `lección sin laboratorio: ${r}`);
});

for (const r of routes) {
  test(`lección completa y quiz válido: ${r}`, () => {
    const L = LESSONS[r];
    for (const lang of ['es', 'en']) {
      assert.ok(L.read?.[lang]?.length > 300, `${r}: lectura ${lang} corta o vacía`);
      assert.ok(!/\$\{|undefined/.test(L.read[lang]), `${r}: lectura ${lang} con texto sin sustituir`);
      assert.ok(Array.isArray(L.assumptions?.[lang]) && L.assumptions[lang].length > 0, `${r}: supuestos ${lang}`);
    }
    assert.equal(L.assumptions.es.length, L.assumptions.en.length, `${r}: supuestos es/en distintos`);
    assert.ok(Array.isArray(L.refs) && L.refs.length > 0, `${r}: sin referencias`);
    assert.ok(L.quiz.length >= 3, `${r}: menos de 3 preguntas`);
    assert.ok(L.quiz.some(q => q.sim), `${r}: ninguna pregunta usa el simulador`);
    for (const [i, q] of L.quiz.entries()) {
      assert.ok(q.q?.es && q.q?.en, `${r} #${i}: enunciado es/en`);
      assert.ok(q.explain?.es && q.explain?.en, `${r} #${i}: explicación es/en`);
      if (q.type === 'num') {
        assert.ok(Number.isFinite(q.answer), `${r} #${i}: respuesta no numérica`);
        assert.ok(q.tol > 0 && q.tol < 0.2, `${r} #${i}: tolerancia fuera de rango`);
      } else {
        assert.equal(q.choices.es.length, q.choices.en.length, `${r} #${i}: opciones es/en distintas`);
        assert.ok(q.choices.es.length >= 2, `${r} #${i}: pocas opciones`);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.es.length, `${r} #${i}: índice de respuesta`);
      }
    }
  });
}

test('las ecuaciones de las lecciones están convertidas (npm run math)', async () => {
  const items = await allLessonMath();
  const missing = items.map(([k, t]) => `${k}:${t}`).filter(key => !MATH[key]);
  assert.deepEqual(missing, [], 'ecuaciones sin convertir: correr npm run math');
  assert.equal(Object.keys(MATH).length, items.length, 'math.generated.js tiene ecuaciones viejas: correr npm run math');
});
