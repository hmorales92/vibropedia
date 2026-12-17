// ===== Interactive teacher ("Profesor") =====
// A side panel (a bottom sheet on narrow screens) that teaches each
// laboratory in three steps:
//   1. Leer      — the lesson: the phenomenon, its equations, the model's
//                  assumptions and where to read more (js/lessons/).
//   2. Simular   — what to watch and guided experiments. "Probar" puts the
//                  laboratory back to its default values and then sets the
//                  experiment's controls; the explanation is revealed after
//                  the student has tried it (js/tour/).
//   3. Verificar — short questions, some answered by reading the simulator,
//                  with feedback. Passing marks the laboratory as understood.
// The panel also walks through all the laboratories in menu order (the
// guided tour). Progress is kept in js/ui/progress.js.
//
// The router announces each mounted page with the `vibropedia:route` event
// (detail.route is 'home' or 'nivelN/sim-id'), so the panel follows the user
// when they open another laboratory from the menu.

import { TOUR_INTRO, TOUR_OUTRO, TOUR_LABS } from '../tour/tour-content.js';
import { TOUR_EN } from '../tour/tour-content-en.js';
import { LESSONS } from '../lessons/index.js';
import { resizePlots } from './plotter.js';
import { pick, isEnglish } from './settings.js';
import { richText } from './rich-text.js';
import { getProgress, markRead, markSimulated, recordQuiz, PASS_RATIO } from './progress.js';

export const TOUR_STEPS = [TOUR_INTRO, ...TOUR_LABS, TOUR_OUTRO];
export const TABS = ['read', 'sim', 'verify'];

const STORAGE_KEY = 'vibropedia.tour';
const wait = ms => new Promise(r => setTimeout(r, ms));
const L = (es, en) => (isEnglish() ? en : es);

const state = { active: false, index: 0, minimized: false, tab: 'read' };
let panel = null;
let currentRoute = null;
let applying = false;
const revealed = new Set();           // "route#i": explanation already shown
const quizState = new Map();          // route → { answers, checked }

function load() {
  try {
    Object.assign(state, JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {});
  } catch { /* storage unavailable (private mode): start fresh */ }
  state.index = Math.min(Math.max(Number(state.index) || 0, 0), TOUR_STEPS.length - 1);
  if (!TABS.includes(state.tab)) state.tab = 'read';
}

function save() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* the panel still works, it just won't remember the stop */ }
}

const routeHash = route => (route === 'home' ? '#/home' : `#/${route}`);
const hashRoute = () => {
  const h = (window.location.hash || '#/home').replace(/^#\//, '');
  return h === '' || h === 'home' ? 'home' : h;
};

// ===== Content in the current language =====

/** Tour stop of a laboratory with its texts in the selected language. */
export function labContent(step) {
  if (!isEnglish()) return step;
  const en = TOUR_EN[step.route];
  if (!en) return step;
  return {
    ...step,
    title: en.title ?? step.title,
    what: en.what ?? step.what,
    equation: en.equation ?? step.equation,
    watch: en.watch ?? step.watch,
    experiments: step.experiments.map((e, i) => ({ ...e, ...(en.experiments?.[i] || {}) })),
  };
}

function introContent(step) {
  if (!isEnglish()) return step;
  const en = TOUR_EN[step === TOUR_INTRO ? '@intro' : '@outro'];
  return en ? { ...step, ...en } : step;
}

// ===== Applying an experiment =====

function defaultOfSelect(sel) {
  const opt = [...sel.options].find(o => o.defaultSelected) || sel.options[0];
  return opt ? opt.value : sel.value;
}

function flash(el) {
  const ctrl = el.closest('.control') || el;
  ctrl.classList.remove('tour-flash');
  void ctrl.offsetWidth; // restart the animation
  ctrl.classList.add('tour-flash');
  setTimeout(() => ctrl.classList.remove('tour-flash'), 1600);
}

/**
 * Reset every control of the mounted laboratory to its default value and then
 * apply the experiment. Selects go first (some rebuild other selects when
 * they change), then sliders, then the button and the chart tab.
 * @param {HTMLElement} root container of the mounted simulator
 * @param {{set?: object, tab?: string, click?: string}} exp
 * @param {{keepOthers?: boolean, quiet?: boolean}} [opts] keepOthers: leave
 *   controls the experiment does not name as they are (used to restore a page)
 */
export async function applyExperiment(root, exp, opts = {}) {
  const set = exp.set || {};
  const { Event } = root.ownerDocument.defaultView;
  // Two passes: a select rebuilt by the first pass gets its value in the second
  for (let pass = 0; pass < 2; pass++) {
    let changed = false;
    for (const sel of root.querySelectorAll('select')) {
      if (opts.keepOthers && !(sel.id in set)) continue;
      const want = sel.id in set ? String(set[sel.id]) : defaultOfSelect(sel);
      if (sel.value === want || ![...sel.options].some(o => o.value === want)) continue;
      sel.value = want;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (sel.id in set && !opts.quiet) flash(sel);
      changed = true;
    }
    if (!changed) break;
    await wait(150);
  }
  for (const input of root.querySelectorAll('input[type=range]')) {
    if (opts.keepOthers && !(input.id in set)) continue;
    const want = input.id in set ? Number(set[input.id]) : Number(input.defaultValue);
    if (Number(input.value) === want) continue;
    input.value = String(want);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input.id in set && !opts.quiet) flash(input);
  }
  for (const input of root.querySelectorAll('input[type=checkbox]')) {
    if (opts.keepOthers && !(input.id in set)) continue;
    const want = input.id in set ? !!set[input.id] : input.defaultChecked;
    if (input.checked === want) continue;
    input.checked = want;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (exp.click) {
    const btn = root.ownerDocument.getElementById(exp.click);
    if (btn) { btn.click(); if (!opts.quiet) flash(btn); }
  }
  const tab = exp.tab
    ? root.querySelector(`.chart-tab[data-chart="${exp.tab}"]`)
    : null;
  if (tab) {
    tab.click();
    tab.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
}

// Wait until the router has mounted `route` (or give up after 4 s)
function whenMounted(route) {
  if (currentRoute === route) return Promise.resolve(true);
  return new Promise(resolve => {
    const done = ok => { window.removeEventListener('vibropedia:route', onRoute); clearTimeout(timer); resolve(ok); };
    const onRoute = e => { if (e.detail?.route === route) done(true); };
    const timer = setTimeout(() => done(false), 4000);
    window.addEventListener('vibropedia:route', onRoute);
  });
}

async function runExperiment(step, i, button) {
  if (applying) return;
  applying = true;
  button.disabled = true;
  try {
    if (hashRoute() !== step.route) window.location.hash = routeHash(step.route);
    if (!(await whenMounted(step.route))) return;
    await applyExperiment(document.getElementById('content'), step.experiments[i]);
    revealed.add(`${step.route}#${i}`);
    markSimulated(step.route);
  } finally {
    applying = false;
    button.disabled = false;
    render();
  }
}

// ===== Rendering =====

function levelOf(route) {
  const n = /^nivel(\d+)/.exec(route);
  return n ? `${L('Nivel', 'Level')} ${n[1]}` : '';
}

const check = on => `<span class="tour__check ${on ? 'is-on' : ''}" aria-hidden="true">${on ? '&#10003;' : ''}</span>`;

function renderTabs(route) {
  const p = getProgress(route);
  const done = { read: p.read, sim: p.sim, verify: p.passed };
  const names = { read: L('1 · Leer', '1 · Read'), sim: L('2 · Simular', '2 · Simulate'), verify: L('3 · Verificar', '3 · Check') };
  return `<div class="tour__tabs" role="tablist">${TABS.map(tab => `
    <button class="tour__tab ${state.tab === tab ? 'active' : ''}" role="tab" data-tab="${tab}"
      aria-selected="${state.tab === tab}">${check(done[tab])}<span>${names[tab]}</span></button>`).join('')}</div>`;
}

function renderRead(step, lesson) {
  if (!lesson) return `<p>${L('Esta lección aún no tiene texto.', 'This lesson has no text yet.')}</p>`;
  const assumptions = pick(lesson.assumptions) || [];
  const refs = lesson.refs || [];
  const read = getProgress(step.route).read;
  return `
    <div class="lesson">${richText(pick(lesson.read))}</div>
    ${assumptions.length ? `<h4 class="tour__sub">${L('Supuestos del modelo', 'Model assumptions')}</h4>
      <ul class="tour__list">${assumptions.map(a => `<li>${richText(a)}</li>`).join('')}</ul>` : ''}
    ${refs.length ? `<h4 class="tour__sub">${L('Para leer más', 'Further reading')}</h4>
      <ul class="tour__list tour__refs">${refs.map(r => `<li>${pick(r)}</li>`).join('')}</ul>` : ''}
    <div class="tour__next-step">
      <button class="btn btn--primary" data-act="read-done">${read
        ? L('Ir a simular &#8594;', 'Go to simulate &#8594;')
        : L('Entendido, a simular &#8594;', 'Got it, let&#39;s simulate &#8594;')}</button>
    </div>`;
}

function renderSim(step) {
  const watch = step.watch.map(w => `<li>${w}</li>`).join('');
  const exps = step.experiments.map((e, i) => {
    const shown = revealed.has(`${step.route}#${i}`);
    return `
    <li class="tour__exp ${shown ? 'is-done' : ''}">
      <div class="tour__exp-head">
        <span class="tour__exp-title">${i + 1}. ${e.label}</span>
        <button class="btn btn--primary tour__try" data-exp="${i}">${shown ? L('Repetir', 'Again') : L('Probar', 'Try it')}</button>
      </div>
      ${shown
        ? `<p class="tour__exp-expect">${e.expect}</p>`
        : `<p class="tour__exp-predict">${L('Antes de probar, piensa qué va a pasar. La explicación aparece después.',
          'Before trying, predict what will happen. The explanation appears afterwards.')}</p>`}
    </li>`;
  }).join('');
  return `
    <p>${step.what}</p>
    <div class="tour__eq">${step.equation}</div>
    <h4 class="tour__sub">${L('Qué observar', 'What to watch')}</h4>
    <ul class="tour__list">${watch}</ul>
    <h4 class="tour__sub">${L('Experimentos guiados', 'Guided experiments')}</h4>
    <ol class="tour__exps">${exps}</ol>
    <div class="tour__next-step">
      <button class="btn btn--primary" data-act="to-verify">${L('Verificar lo aprendido &#8594;', 'Check what you learned &#8594;')}</button>
    </div>`;
}

function quizFor(route) {
  if (!quizState.has(route)) quizState.set(route, { answers: {}, checked: false });
  return quizState.get(route);
}

/** Is an answer right? Choice: index; numeric: relative tolerance (default 5 %). */
export function isCorrect(q, answer) {
  if (q.type === 'num') {
    const v = Number(String(answer ?? '').replace(',', '.'));
    if (!Number.isFinite(v) || String(answer ?? '').trim() === '') return false;
    const tol = q.tol ?? 0.05;
    return Math.abs(v - q.answer) <= tol * Math.max(Math.abs(q.answer), 1e-12);
  }
  return Number(answer) === q.answer;
}

function renderVerify(step, lesson) {
  const quiz = lesson?.quiz || [];
  if (!quiz.length) return `<p>${L('Este laboratorio aún no tiene preguntas.', 'This laboratory has no questions yet.')}</p>`;
  const qs = quizFor(step.route);
  const p = getProgress(step.route);
  let correct = 0;
  const items = quiz.map((q, i) => {
    const ans = qs.answers[i];
    const ok = qs.checked && isCorrect(q, ans);
    if (ok) correct++;
    const status = qs.checked ? (ok ? 'is-right' : 'is-wrong') : '';
    let field;
    if (q.type === 'num') {
      field = `<label class="quiz__num">
        <input type="text" inputmode="decimal" data-q="${i}" value="${ans ?? ''}" ${qs.checked ? 'disabled' : ''}
          aria-label="${L('Respuesta', 'Answer')}">
        <span>${q.unit || ''}</span></label>`;
    } else {
      field = `<div class="quiz__choices">${pick(q.choices).map((c, j) => `
        <label class="quiz__choice ${qs.checked && j === q.answer ? 'is-answer' : ''}">
          <input type="radio" name="q${i}" data-q="${i}" value="${j}" ${String(ans) === String(j) ? 'checked' : ''} ${qs.checked ? 'disabled' : ''}>
          <span>${richText(c)}</span></label>`).join('')}</div>`;
    }
    const feedback = qs.checked
      ? `<div class="quiz__feedback">${ok ? L('&#10003; Correcto.', '&#10003; Correct.') : (q.type === 'num'
        ? L(`&#10007; La respuesta es ${q.answer} ${q.unit || ''}.`, `&#10007; The answer is ${q.answer} ${q.unit || ''}.`)
        : L('&#10007; Revisa la opción marcada.', '&#10007; See the highlighted option.'))} ${richText(pick(q.explain))}</div>`
      : '';
    return `<li class="quiz__q ${status}">
      <p class="quiz__prompt">${q.sim ? `<span class="quiz__tag">${L('Usa el simulador', 'Use the simulator')}</span> ` : ''}${richText(pick(q.q))}</p>
      ${field}${feedback}</li>`;
  }).join('');
  const total = quiz.length;
  const passedNow = qs.checked && correct / total >= PASS_RATIO;
  const result = qs.checked
    ? `<div class="quiz__result ${passedNow ? 'is-pass' : 'is-fail'}">
        ${L(`${correct} de ${total} correctas.`, `${correct} of ${total} right.`)}
        ${passedNow
          ? L(' Laboratorio comprendido.', ' Laboratory understood.')
          : L(' Repasa la lección o vuelve a simular, y reintenta.', ' Review the lesson or simulate again, then retry.')}
      </div>`
    : (p.passed ? `<div class="quiz__result is-pass">${L(`Ya lo aprobaste (mejor: ${p.best}/${p.total}).`, `Already passed (best: ${p.best}/${p.total}).`)}</div>` : '');
  return `
    <p class="quiz__intro">${L(`Responde y comprueba. Necesitas ${Math.ceil(PASS_RATIO * total)} de ${total} para dar el laboratorio por comprendido.`,
      `Answer and check. You need ${Math.ceil(PASS_RATIO * total)} of ${total} to mark the laboratory as understood.`)}</p>
    <ol class="quiz">${items}</ol>
    ${result}
    <div class="tour__next-step">
      ${qs.checked
        ? `<button class="btn" data-act="quiz-retry">${L('Reintentar', 'Retry')}</button>`
        : `<button class="btn btn--primary" data-act="quiz-check">${L('Comprobar respuestas', 'Check answers')}</button>`}
    </div>`;
}

function render() {
  if (!panel) return;
  const raw = TOUR_STEPS[state.index];
  const isLab = state.index >= 1 && state.index <= TOUR_LABS.length;
  const step = isLab ? labContent(raw) : introContent(raw);
  const last = TOUR_STEPS.length - 1;
  const labNo = isLab ? L(`Laboratorio ${state.index} de ${TOUR_LABS.length}`, `Laboratory ${state.index} of ${TOUR_LABS.length}`) : '';
  panel.classList.toggle('tour--min', state.minimized);
  document.getElementById('app')?.classList.toggle('tour-open', state.active && !state.minimized);

  if (state.minimized) {
    panel.innerHTML = `
      <button class="tour__pill" data-act="expand" aria-label="${L('Abrir el profesor', 'Open the teacher')}">
        &#127891; ${L('Profesor', 'Teacher')} ${isLab ? `${state.index}/${TOUR_LABS.length}` : ''}
      </button>`;
    return;
  }
  const lesson = isLab ? LESSONS[raw.route] : null;
  let body;
  if (!isLab) body = step.body;
  else if (state.tab === 'read') body = renderRead(step, lesson);
  else if (state.tab === 'sim') body = renderSim(step);
  else body = renderVerify(step, lesson);

  panel.innerHTML = `
    <div class="tour__head">
      <div class="tour__meta">
        <span class="tour__badge">&#127891; ${L('Profesor interactivo', 'Interactive teacher')}</span>
        <span class="tour__count">${[levelOf(raw.route), labNo].filter(Boolean).join(' · ')}</span>
      </div>
      <div class="tour__head-btns">
        <button class="tour__icon" data-act="minimize" title="${L('Minimizar', 'Minimize')}" aria-label="${L('Minimizar', 'Minimize')}">&#8211;</button>
        <button class="tour__icon" data-act="close" title="${L('Cerrar', 'Close')}" aria-label="${L('Cerrar', 'Close')}">&#215;</button>
      </div>
    </div>
    <div class="tour__progress"><span style="width:${(100 * state.index / last).toFixed(1)}%"></span></div>
    <div class="tour__body">
      <h3 class="tour__title">${step.title}</h3>
      ${isLab ? renderTabs(raw.route) : ''}
      <div class="tour__pane">${body}</div>
    </div>
    <div class="tour__foot">
      <button class="btn" data-act="prev" ${state.index === 0 ? 'disabled' : ''}>&#8592; ${L('Anterior', 'Previous')}</button>
      <span class="tour__step">${state.index + 1} / ${TOUR_STEPS.length}</span>
      ${state.index === last
        ? `<button class="btn btn--primary" data-act="close">${L('Terminar', 'Finish')}</button>`
        : `<button class="btn btn--primary" data-act="next">${state.index === 0 ? L('Empezar', 'Start') : L('Siguiente', 'Next')} &#8594;</button>`}
    </div>`;
  // The content area changes width when the panel opens or closes
  requestAnimationFrame(() => resizePlots(document.getElementById('content')));
}

function scrollTop() {
  const b = panel?.querySelector('.tour__body');
  if (b) b.scrollTop = 0;
}

function goTo(index, tab) {
  state.index = Math.min(Math.max(index, 0), TOUR_STEPS.length - 1);
  state.minimized = false;
  if (tab) state.tab = tab;
  else if (index >= 1 && index <= TOUR_LABS.length) state.tab = firstOpenTab(TOUR_STEPS[state.index].route);
  save();
  render();
  scrollTop();
  const route = TOUR_STEPS[state.index].route;
  if (hashRoute() !== route) window.location.hash = routeHash(route);
}

/** The first step of the cycle the student has not done yet. */
function firstOpenTab(route) {
  const p = getProgress(route);
  if (!p.read) return 'read';
  if (!p.sim) return 'sim';
  return 'verify';
}

function setTab(tab) {
  state.tab = tab;
  save();
  render();
  scrollTop();
}

function onPanelClick(e) {
  const step = TOUR_STEPS[state.index];
  const tryBtn = e.target.closest('.tour__try');
  if (tryBtn) {
    runExperiment(step, Number(tryBtn.dataset.exp), tryBtn);
    return;
  }
  const tabBtn = e.target.closest('.tour__tab');
  if (tabBtn) { setTab(tabBtn.dataset.tab); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'next') goTo(state.index + 1);
  else if (act === 'prev') goTo(state.index - 1);
  else if (act === 'close') stopTour();
  else if (act === 'minimize' || act === 'expand') {
    state.minimized = act === 'minimize';
    save();
    render();
  } else if (act === 'read-done') {
    markRead(step.route);
    setTab('sim');
  } else if (act === 'to-verify') {
    setTab('verify');
  } else if (act === 'quiz-check') {
    const qs = quizFor(step.route);
    const quiz = LESSONS[step.route]?.quiz || [];
    qs.checked = true;
    const correct = quiz.filter((q, i) => isCorrect(q, qs.answers[i])).length;
    recordQuiz(step.route, correct, quiz.length);
    render();
  } else if (act === 'quiz-retry') {
    quizState.set(step.route, { answers: {}, checked: false });
    render();
  }
}

function onPanelInput(e) {
  const el = e.target.closest('[data-q]');
  if (!el) return;
  const qs = quizFor(TOUR_STEPS[state.index].route);
  qs.answers[Number(el.dataset.q)] = el.value;
}

function ensurePanel() {
  if (panel) return;
  panel = document.createElement('aside');
  panel.className = 'tour';
  panel.id = 'tour';
  panel.setAttribute('data-noi18n', '');
  panel.setAttribute('aria-label', 'Profesor interactivo');
  panel.addEventListener('click', onPanelClick);
  panel.addEventListener('input', onPanelInput);
  panel.addEventListener('change', onPanelInput);
  document.body.appendChild(panel);
}

/**
 * Open the teacher. Without an index it starts at the laboratory on screen,
 * or where the user left it, or at the beginning.
 * @param {number} [index]
 * @param {string} [tab] 'read' | 'sim' | 'verify'
 */
export function startTour(index, tab) {
  ensurePanel();
  state.active = true;
  if (index === undefined) {
    const here = TOUR_STEPS.findIndex(s => s.route === hashRoute() && s.route !== 'home');
    if (here >= 0) index = here;
    else index = state.index > 0 && state.index < TOUR_STEPS.length - 1 ? state.index : 0;
  }
  goTo(index, tab);
}

/** Open the lesson of a laboratory at one of its three steps. */
export function openLesson(route, tab) {
  const i = TOUR_STEPS.findIndex(s => s.route === route);
  if (i >= 0) startTour(i, tab);
}

export function stopTour() {
  state.active = false;
  state.minimized = false;
  save();
  panel?.remove();
  panel = null;
  document.getElementById('app')?.classList.remove('tour-open');
  requestAnimationFrame(() => resizePlots(document.getElementById('content')));
}

export const isTourOpen = () => state.active && !!panel;

/** Call once at start-up: follows the router and restores an open panel. */
export function initTour() {
  window.addEventListener('vibropedia:route', e => {
    currentRoute = e.detail?.route ?? null;
    if (!state.active || !panel || currentRoute === 'home') return;
    // The user opened another laboratory from the menu: follow them
    const i = TOUR_STEPS.findIndex(s => s.route === currentRoute);
    if (i >= 0 && i !== state.index) {
      state.index = i;
      state.tab = firstOpenTab(currentRoute);
      save();
      render();
      scrollTop();
    }
  });
  window.addEventListener('vibropedia:settings', () => render());
  window.addEventListener('vibropedia:progress', () => { if (state.tab !== 'verify') render(); });
  load();
  if (state.active) {
    ensurePanel();
    render();
  }
}
