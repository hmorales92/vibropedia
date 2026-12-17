// ===== Guided tour =====
// A side panel (a bottom sheet on narrow screens) that walks through the
// 18 laboratories. Each stop explains the laboratory and offers experiments;
// "Probar" puts the laboratory back to its default values and then sets the
// experiment's controls, opens its chart tab and presses its button.
//
// The router announces each mounted page with the `vibropedia:route` event
// (detail.route is 'home' or 'nivelN/sim-id'), so the panel can follow the
// user when they open another laboratory from the menu.

import { TOUR_INTRO, TOUR_OUTRO, TOUR_LABS } from '../tour/tour-content.js';
import { resizePlots } from './plotter.js';

export const TOUR_STEPS = [TOUR_INTRO, ...TOUR_LABS, TOUR_OUTRO];

const STORAGE_KEY = 'vibropedia.tour';
const wait = ms => new Promise(r => setTimeout(r, ms));

const state = { active: false, index: 0, minimized: false };
let panel = null;
let currentRoute = null;
let applying = false;

function load() {
  try {
    Object.assign(state, JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {});
  } catch { /* storage unavailable (private mode): start fresh */ }
  state.index = Math.min(Math.max(Number(state.index) || 0, 0), TOUR_STEPS.length - 1);
}

function save() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* the tour still works, it just won't remember the stop */ }
}

const routeHash = route => (route === 'home' ? '#/home' : `#/${route}`);
const hashRoute = () => {
  const h = (window.location.hash || '#/home').replace(/^#\//, '');
  return h === '' || h === 'home' ? 'home' : h;
};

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
 */
export async function applyExperiment(root, exp) {
  const set = exp.set || {};
  const { Event } = root.ownerDocument.defaultView;
  // Two passes: a select rebuilt by the first pass gets its value in the second
  for (let pass = 0; pass < 2; pass++) {
    let changed = false;
    for (const sel of root.querySelectorAll('select')) {
      const want = sel.id in set ? String(set[sel.id]) : defaultOfSelect(sel);
      if (sel.value === want || ![...sel.options].some(o => o.value === want)) continue;
      sel.value = want;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (sel.id in set) flash(sel);
      changed = true;
    }
    if (!changed) break;
    await wait(150);
  }
  for (const input of root.querySelectorAll('input[type=range]')) {
    const want = input.id in set ? Number(set[input.id]) : Number(input.defaultValue);
    if (Number(input.value) === want) continue;
    input.value = String(want);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input.id in set) flash(input);
  }
  if (exp.click) {
    const btn = document.getElementById(exp.click);
    if (btn) { btn.click(); flash(btn); }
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

async function runExperiment(step, exp, button) {
  if (applying) return;
  applying = true;
  button.disabled = true;
  try {
    if (hashRoute() !== step.route) window.location.hash = routeHash(step.route);
    if (!(await whenMounted(step.route))) return;
    await applyExperiment(document.getElementById('content'), exp);
  } finally {
    applying = false;
    button.disabled = false;
  }
}

// ===== Panel =====

function levelOf(route) {
  const n = /^nivel(\d)/.exec(route);
  return n ? `Nivel ${n[1]}` : '';
}

function renderLab(step) {
  const watch = step.watch.map(w => `<li>${w}</li>`).join('');
  const exps = step.experiments.map((e, i) => `
    <li class="tour__exp">
      <div class="tour__exp-head">
        <span class="tour__exp-title">${e.label}</span>
        <button class="btn btn--primary tour__try" data-exp="${i}">Probar</button>
      </div>
      <p class="tour__exp-expect">${e.expect}</p>
    </li>`).join('');
  return `
    <p>${step.what}</p>
    <div class="tour__eq">${step.equation}</div>
    <h4 class="tour__sub">Qué observar</h4>
    <ul class="tour__list">${watch}</ul>
    <h4 class="tour__sub">Experimentos</h4>
    <ol class="tour__exps">${exps}</ol>`;
}

function render() {
  if (!panel) return;
  const step = TOUR_STEPS[state.index];
  const last = TOUR_STEPS.length - 1;
  const labNo = state.index >= 1 && state.index <= TOUR_LABS.length
    ? `Laboratorio ${state.index} de ${TOUR_LABS.length}`
    : '';
  panel.classList.toggle('tour--min', state.minimized);
  document.getElementById('app')?.classList.toggle('tour-open', state.active && !state.minimized);

  if (state.minimized) {
    panel.innerHTML = `
      <button class="tour__pill" data-act="expand" aria-label="Abrir el tour guiado">
        &#9654; Tour ${labNo ? `${state.index}/${TOUR_LABS.length}` : ''}
      </button>`;
  } else {
    panel.innerHTML = `
      <div class="tour__head">
        <div class="tour__meta">
          <span class="tour__badge">Tour guiado</span>
          <span class="tour__count">${[levelOf(step.route), labNo].filter(Boolean).join(' · ')}</span>
        </div>
        <div class="tour__head-btns">
          <button class="tour__icon" data-act="minimize" title="Minimizar" aria-label="Minimizar el tour">&#8211;</button>
          <button class="tour__icon" data-act="close" title="Salir del tour" aria-label="Salir del tour">&#215;</button>
        </div>
      </div>
      <div class="tour__progress"><span style="width:${(100 * state.index / last).toFixed(1)}%"></span></div>
      <div class="tour__body">
        <h3 class="tour__title">${step.title}</h3>
        ${step.body || renderLab(step)}
      </div>
      <div class="tour__foot">
        <button class="btn" data-act="prev" ${state.index === 0 ? 'disabled' : ''}>&#8592; Anterior</button>
        <span class="tour__step">${state.index + 1} / ${TOUR_STEPS.length}</span>
        ${state.index === last
          ? '<button class="btn btn--primary" data-act="close">Terminar</button>'
          : `<button class="btn btn--primary" data-act="next">${state.index === 0 ? 'Empezar' : 'Siguiente'} &#8594;</button>`}
      </div>`;
    panel.querySelector('.tour__body').scrollTop = 0;
  }
  // The content area changes width when the panel opens or closes
  requestAnimationFrame(() => resizePlots(document.getElementById('content')));
}

function goTo(index) {
  state.index = Math.min(Math.max(index, 0), TOUR_STEPS.length - 1);
  state.minimized = false;
  save();
  render();
  const route = TOUR_STEPS[state.index].route;
  if (hashRoute() !== route) window.location.hash = routeHash(route);
}

function onPanelClick(e) {
  const tryBtn = e.target.closest('.tour__try');
  if (tryBtn) {
    const step = TOUR_STEPS[state.index];
    runExperiment(step, step.experiments[Number(tryBtn.dataset.exp)], tryBtn);
    return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'next') goTo(state.index + 1);
  else if (act === 'prev') goTo(state.index - 1);
  else if (act === 'close') stopTour();
  else if (act === 'minimize' || act === 'expand') {
    state.minimized = act === 'minimize';
    save();
    render();
  }
}

function ensurePanel() {
  if (panel) return;
  panel = document.createElement('aside');
  panel.className = 'tour';
  panel.id = 'tour';
  panel.setAttribute('aria-label', 'Tour guiado');
  panel.addEventListener('click', onPanelClick);
  document.body.appendChild(panel);
}

/**
 * Open the tour. Without an index it starts at the laboratory on screen, or
 * where the user left it, or at the beginning.
 * @param {number} [index]
 */
export function startTour(index) {
  ensurePanel();
  state.active = true;
  if (index === undefined) {
    const here = TOUR_STEPS.findIndex(s => s.route === hashRoute() && s.route !== 'home');
    if (here >= 0) index = here;
    else index = state.index > 0 && state.index < TOUR_STEPS.length - 1 ? state.index : 0;
  }
  goTo(index);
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

/** Call once at start-up: follows the router and restores an open tour. */
export function initTour() {
  window.addEventListener('vibropedia:route', e => {
    currentRoute = e.detail?.route ?? null;
    if (!state.active || !panel || currentRoute === 'home') return;
    // The user opened another laboratory from the menu: follow them
    const i = TOUR_STEPS.findIndex(s => s.route === currentRoute);
    if (i >= 0 && i !== state.index) {
      state.index = i;
      save();
      render();
    }
  });
  load();
  if (state.active) {
    ensurePanel();
    render();
  }
}
