// ===== Lessons: the "Leer" and "Verificar" steps of every laboratory =====
// Each lesson, keyed by route ('nivelN/sim-id'):
//   read:        {es, en} HTML; equations in LaTeX between $…$ or $$…$$
//                (converted to MathML by `npm run math`)
//   assumptions: {es: [...], en: [...]} what the model leaves out
//   refs:        ['…'] books and standards to read more (text, both languages)
//   quiz:        questions; {q:{es,en}, choices:{es:[],en:[]}, answer: index,
//                explain:{es,en}} or a numeric one {type:'num', q, answer, tol,
//                unit, explain, sim: true when it is answered with the simulator}
// The "Simular" step comes from js/tour/tour-content.js.

import { LESSONS_1 } from './nivel1.js';
import { LESSONS_2 } from './nivel2.js';
import { LESSONS_3 } from './nivel3.js';
import { LESSONS_4 } from './nivel4.js';
import { LESSONS_5 } from './nivel5.js';
import { LESSONS_6 } from './nivel6.js';
import { LESSONS_7 } from './nivel7.js';
import { LESSONS_8 } from './nivel8.js';
import { LESSONS_9 } from './nivel9.js';

export const LESSONS = {
  ...LESSONS_1, ...LESSONS_2, ...LESSONS_3, ...LESSONS_4, ...LESSONS_5,
  ...LESSONS_6, ...LESSONS_7, ...LESSONS_8, ...LESSONS_9,
};
