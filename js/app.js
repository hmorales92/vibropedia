// ===== Vibropedia - Main Application Router =====

import { resizePlots, setPlotScope } from './ui/plotter.js';
import { initTour, startTour, openLesson, applyExperiment } from './ui/tour.js';
import { mountLabBar, controlValues } from './ui/lab-shell.js';
import { getLang, getUnits, setSettings, isEnglish } from './ui/settings.js';
import { watch, t } from './i18n/i18n.js';
import { stepsDone, summary } from './ui/progress.js';

// Each simulator is loaded on demand. The paths are written out literally
// (instead of a template string) so that the bundler used for the single-file
// build (scripts/build-single.mjs) can find and include every simulator.
const LOADERS = {
  'nivel1/masa-resorte': () => import('./simulators/nivel1/masa-resorte.js'),
  'nivel1/masa-resorte-amort': () => import('./simulators/nivel1/masa-resorte-amort.js'),
  'nivel1/excitacion-armonica': () => import('./simulators/nivel1/excitacion-armonica.js'),
  'nivel1/excitacion-periodica': () => import('./simulators/nivel1/excitacion-periodica.js'),
  'nivel1/respuesta-impulso': () => import('./simulators/nivel1/respuesta-impulso.js'),
  'nivel1/transmisibilidad': () => import('./simulators/nivel1/transmisibilidad.js'),
  'nivel2/dos-gdl-libre': () => import('./simulators/nivel2/dos-gdl-libre.js'),
  'nivel2/dos-gdl-forzada': () => import('./simulators/nivel2/dos-gdl-forzada.js'),
  'nivel2/absorsor-vibraciones': () => import('./simulators/nivel2/absorsor-vibraciones.js'),
  'nivel3/n-gdl-matricial': () => import('./simulators/nivel3/n-gdl-matricial.js'),
  'nivel3/modos-vibracion': () => import('./simulators/nivel3/modos-vibracion.js'),
  'nivel3/analisis-modal': () => import('./simulators/nivel3/analisis-modal.js'),
  'nivel4/cuerda-vibrante': () => import('./simulators/nivel4/cuerda-vibrante.js'),
  'nivel4/viga-euler': () => import('./simulators/nivel4/viga-euler.js'),
  'nivel4/barra-longitudinal': () => import('./simulators/nivel4/barra-longitudinal.js'),
  'nivel5/rotor-desbalanceado': () => import('./simulators/nivel5/rotor-desbalanceado.js'),
  'nivel5/vibracion-aleatoria': () => import('./simulators/nivel5/vibracion-aleatoria.js'),
  'nivel5/vibracion-no-lineal': () => import('./simulators/nivel5/vibracion-no-lineal.js'),
  'nivel6/muestreo-fft': () => import('./simulators/nivel6/muestreo-fft.js'),
  'nivel6/unidades-medicion': () => import('./simulators/nivel6/unidades-medicion.js'),
  'nivel7/fallas-rotor': () => import('./simulators/nivel7/fallas-rotor.js'),
  'nivel7/rodamientos': () => import('./simulators/nivel7/rodamientos.js'),
  'nivel7/engranes': () => import('./simulators/nivel7/engranes.js'),
  'nivel7/severidad-iso': () => import('./simulators/nivel7/severidad-iso.js'),
  'nivel8/campbell-giroscopico': () => import('./simulators/nivel8/campbell-giroscopico.js'),
  'nivel8/oil-whirl': () => import('./simulators/nivel8/oil-whirl.js'),
  'nivel8/balanceo': () => import('./simulators/nivel8/balanceo.js'),
  'nivel8/torsional': () => import('./simulators/nivel8/torsional.js'),
  'nivel9/prueba-impacto': () => import('./simulators/nivel9/prueba-impacto.js'),
  'nivel9/amortiguamiento': () => import('./simulators/nivel9/amortiguamiento.js'),
  'nivel9/aislamiento': () => import('./simulators/nivel9/aislamiento.js'),
};

const LEVELS = [
  {
    id: 'nivel1',
    icon: '&#9881;',
    label: 'Nivel 1 — 1 GDL',
    sims: [
      { id: 'masa-resorte', label: 'Masa-Resorte Simple' },
      { id: 'masa-resorte-amort', label: 'Masa-Resorte-Amortiguador' },
      { id: 'excitacion-armonica', label: 'Excitacion Armonica' },
      { id: 'excitacion-periodica', label: 'Excitacion Periodica' },
      { id: 'respuesta-impulso', label: 'Respuesta a Impulso' },
      { id: 'transmisibilidad', label: 'Transmisibilidad' },
    ]
  },
  {
    id: 'nivel2',
    icon: '&#9881;&#9881;',
    label: 'Nivel 2 — 2 GDL',
    sims: [
      { id: 'dos-gdl-libre', label: 'Vibracion Libre 2-GDL' },
      { id: 'dos-gdl-forzada', label: 'Vibracion Forzada 2-GDL' },
      { id: 'absorsor-vibraciones', label: 'Absorsor de Vibraciones' },
    ]
  },
  {
    id: 'nivel3',
    icon: '&#9881;&#9881;&#9881;',
    label: 'Nivel 3 — Multi-GDL',
    sims: [
      { id: 'n-gdl-matricial', label: 'Analisis Matricial N-GDL' },
      { id: 'modos-vibracion', label: 'Modos de Vibracion' },
      { id: 'analisis-modal', label: 'Analisis Modal' },
    ]
  },
  {
    id: 'nivel4',
    icon: '&#8734;',
    label: 'Nivel 4 — Sistemas Continuos',
    sims: [
      { id: 'cuerda-vibrante', label: 'Cuerda Vibrante' },
      { id: 'viga-euler', label: 'Viga Euler-Bernoulli' },
      { id: 'barra-longitudinal', label: 'Barra Longitudinal' },
    ]
  },
  {
    id: 'nivel5',
    icon: '&#128200;',
    label: 'Nivel 5 — Avanzado',
    sims: [
      { id: 'vibracion-no-lineal', label: 'Vibracion No Lineal' },
      { id: 'vibracion-aleatoria', label: 'Vibracion Aleatoria' },
      { id: 'rotor-desbalanceado', label: 'Rotor Desbalanceado' },
    ]
  },
  {
    id: 'nivel6',
    icon: '&#128225;',
    label: 'Nivel 6 — Señales y medición',
    sims: [
      { id: 'muestreo-fft', label: 'Muestreo, aliasing y FFT' },
      { id: 'unidades-medicion', label: 'Desplazamiento, velocidad y aceleración' },
    ]
  },
  {
    id: 'nivel7',
    icon: '&#128269;',
    label: 'Nivel 7 — Diagnóstico de fallas',
    sims: [
      { id: 'fallas-rotor', label: 'Firmas de fallas en el rotor' },
      { id: 'rodamientos', label: 'Rodamientos y envolvente' },
      { id: 'engranes', label: 'Engranes y bandas laterales' },
      { id: 'severidad-iso', label: 'Severidad ISO 20816' },
    ]
  },
  {
    id: 'nivel8',
    icon: '&#9881;&#8635;',
    label: 'Nivel 8 — Rotodinámica',
    sims: [
      { id: 'campbell-giroscopico', label: 'Efecto giroscópico y Campbell' },
      { id: 'oil-whirl', label: 'Oil whirl y oil whip' },
      { id: 'balanceo', label: 'Balanceo en uno y dos planos' },
      { id: 'torsional', label: 'Vibración torsional' },
    ]
  },
  {
    id: 'nivel9',
    icon: '&#128296;',
    label: 'Nivel 9 — Pruebas y control',
    sims: [
      { id: 'prueba-impacto', label: 'Prueba de impacto: FRF y coherencia' },
      { id: 'amortiguamiento', label: 'Medir el amortiguamiento' },
      { id: 'aislamiento', label: 'Aislamiento de vibraciones' },
    ]
  },
];

export const ALL_ROUTES = LEVELS.flatMap(l => l.sims.map(s => `${l.id}/${s.id}`));

const LEVEL_CARDS = [
  { color: 'var(--accent-cyan)', desc: 'Sistemas de un grado de libertad: vibracion libre, amortiguada, forzada, impulso y transmisibilidad.' },
  { color: 'var(--accent-orange)', desc: 'Sistemas acoplados de dos grados de libertad y absorsor dinamico de vibraciones.' },
  { color: 'var(--accent-green)', desc: 'Analisis matricial de sistemas discretos con N grados de libertad y descomposicion modal.' },
  { color: 'var(--accent-purple)', desc: 'Vibraciones de cuerdas, barras y vigas: ecuaciones diferenciales parciales y modos continuos.' },
  { color: 'var(--accent-yellow)', desc: 'Vibraciones no lineales, aleatorias y de maquinas rotativas desbalanceadas.' },
  { color: 'var(--accent-cyan)', desc: 'Cómo se mide la vibración: muestreo, aliasing, ventanas, FFT y las tres magnitudes del movimiento.' },
  { color: 'var(--accent-orange)', desc: 'Firmas de desbalance, desalineación, holgura, roce, rodamientos y engranes, y severidad según ISO 20816.' },
  { color: 'var(--accent-green)', desc: 'Rotores reales: efecto giroscópico, diagrama de Campbell, inestabilidad por película de aceite, balanceo y torsional.' },
  { color: 'var(--accent-purple)', desc: 'Prueba de impacto, FRF y coherencia, medición del amortiguamiento y aislamiento de vibraciones.' },
];

// ===== DOM Elements =====
const app = document.getElementById('app');
const sidebarNav = document.getElementById('sidebar-nav');
const content = document.getElementById('content');
const sidebarToggle = document.getElementById('sidebar-toggle');
const homeLink = document.querySelector('.sidebar__home');
const L = (es, en) => (isEnglish() ? en : es);

// ===== Sidebar Toggle =====
sidebarToggle.addEventListener('click', () => {
  if (window.innerWidth <= 768) {
    app.classList.toggle('sidebar-open');
  } else {
    app.classList.toggle('sidebar-collapsed');
  }
});

// ===== Header: teacher, language and units =====
function renderHeader() {
  const sub = document.querySelector('.header__subtitle');
  if (sub) sub.textContent = L('Simulador y profesor de vibraciones', 'Vibration simulator and teacher');
  const tour = document.getElementById('tour-btn');
  tour.innerHTML = `&#127891; ${L('Aprender', 'Learn')}`;
  tour.title = L('Profesor interactivo: leer, simular y verificar cada laboratorio', 'Interactive teacher: read, simulate and check each laboratory');
  const lang = document.getElementById('lang-btn');
  lang.textContent = getLang() === 'es' ? 'ES' : 'EN';
  lang.title = L('Cambiar a inglés', 'Switch to Spanish');
  const units = document.getElementById('units-btn');
  units.textContent = getUnits() === 'si' ? 'SI' : 'Imp';
  units.title = L('Unidades: SI o imperiales', 'Units: SI or imperial');
  homeLink.querySelector('span:last-child').textContent = L('Inicio', 'Home');
  document.documentElement.lang = getLang();
  document.title = L('Vibropedia - Simulador y profesor de vibraciones mecánicas', 'Vibropedia - Mechanical vibration simulator and teacher');
}

// ===== Build Sidebar =====
const progressDots = route => {
  const n = stepsDone(route);
  return `<span class="nav-item__prog" data-prog="${route}" title="${n}/3">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
};

function buildSidebar() {
  const open = new Set([...sidebarNav.querySelectorAll('.nav-group.open')].map(g => g.dataset.level));
  sidebarNav.innerHTML = LEVELS.map(level => `
    <div class="nav-group ${open.has(level.id) ? 'open' : ''}" data-level="${level.id}">
      <button class="nav-group__header">
        <span class="nav-group__arrow">&#9654;</span>
        <span class="nav-group__icon">${level.icon}</span>
        <span class="nav-group__label">${level.label}</span>
        <span class="nav-group__count">${level.sims.length}</span>
      </button>
      <div class="nav-group__items">
        ${level.sims.map(sim => `
          <a class="nav-item" data-route="#/${level.id}/${sim.id}">
            <span class="nav-item__dot"></span>
            <span class="nav-item__label">${sim.label}</span>
            ${progressDots(`${level.id}/${sim.id}`)}
          </a>
        `).join('')}
      </div>
    </div>
  `).join('');

  // Accordion toggle
  sidebarNav.querySelectorAll('.nav-group__header').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.parentElement.classList.toggle('open');
    });
  });

  // Navigation clicks
  sidebarNav.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      window.location.hash = item.dataset.route;
      if (window.innerWidth <= 768) {
        app.classList.remove('sidebar-open');
      }
    });
  });
  updateActiveState(window.location.hash || '#/home');
}

homeLink.addEventListener('click', () => {
  window.location.hash = '#/home';
  if (window.innerWidth <= 768) {
    app.classList.remove('sidebar-open');
  }
});

function refreshProgressDots() {
  sidebarNav.querySelectorAll('[data-prog]').forEach(el => {
    el.outerHTML = progressDots(el.dataset.prog);
  });
}

// ===== Update Active State =====
function updateActiveState(hash) {
  // Home link
  homeLink.classList.toggle('active', hash === '#/home' || hash === '');

  // Nav items
  sidebarNav.querySelectorAll('.nav-item').forEach(item => {
    const isActive = item.dataset.route === hash;
    item.classList.toggle('active', isActive);
    if (isActive) {
      item.closest('.nav-group').classList.add('open');
    }
  });
}

// ===== Home Page =====
function nextRoute() {
  return ALL_ROUTES.find(r => stepsDone(r) < 3) || ALL_ROUTES[0];
}

function renderHome() {
  const all = summary(ALL_ROUTES);
  const started = all.steps > 0;
  const next = nextRoute();
  content.innerHTML = `
    <div class="home">
      <div class="home__hero">
        <h1 class="home__title">VIBROPEDIA</h1>
        <p class="home__desc">Simulador y profesor interactivo de vibraciones mecánicas: desde un grado de libertad hasta el diagnóstico de máquinas rotativas.</p>
        <div class="home__actions">
          <button class="btn btn--primary home__tour" id="home-tour">&#127891; ${started ? 'Continuar donde quedé' : 'Empezar a aprender'}</button>
        </div>
        <p class="home__tour-note">${ALL_ROUTES.length} laboratorios en ${LEVELS.length} niveles. Cada uno se aprende en tres pasos.</p>
      </div>
      <div class="home__cycle">
        <div class="home__cycle-step"><span>1</span><b>Leer</b><p>El fenómeno, sus ecuaciones, los supuestos del modelo y dónde leer más.</p></div>
        <div class="home__cycle-step"><span>2</span><b>Simular</b><p>Experimentos guiados: predice qué va a pasar, pruébalo y compara corridas.</p></div>
        <div class="home__cycle-step"><span>3</span><b>Verificar</b><p>Preguntas cortas, algunas se responden midiendo en el simulador.</p></div>
      </div>
      <div class="home__progress">
        <div class="home__progress-head"><span>Tu progreso</span><span>${all.complete} / ${all.total} laboratorios comprendidos</span></div>
        <div class="home__bar"><span style="width:${(100 * all.steps / all.maxSteps).toFixed(1)}%"></span></div>
      </div>
      <div class="home__grid">
        ${LEVELS.map((level, i) => {
          const routes = level.sims.map(sm => `${level.id}/${sm.id}`);
          const sm = summary(routes);
          return `
          <a class="home__card" data-route="#/${level.id}/${level.sims[0].id}" style="--card-accent:${LEVEL_CARDS[i].color}">
            <div class="home__card-icon">${level.icon}</div>
            <div class="home__card-title">${level.label}</div>
            <div class="home__card-desc">${LEVEL_CARDS[i].desc}</div>
            <div class="home__card-count">${level.sims.length} simuladores · ${sm.complete} comprendidos</div>
            <div class="home__bar home__bar--small"><span style="width:${(100 * sm.steps / sm.maxSteps).toFixed(1)}%"></span></div>
          </a>`;
        }).join('')}
      </div>
    </div>
  `;

  document.getElementById('home-tour').addEventListener('click', () => {
    if (started) openLesson(next);
    else startTour(0);
  });

  content.querySelectorAll('.home__card').forEach(card => {
    card.addEventListener('click', () => {
      window.location.hash = card.dataset.route;
    });
  });
}

// ===== Router =====
// Tells the teacher panel which page has just been mounted
const announce = route => window.dispatchEvent(new CustomEvent('vibropedia:route', { detail: { route } }));

let currentCleanup = null;
let routeToken = 0;

const escapeHtml = str => String(str).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

async function route() {
  const hash = window.location.hash || '#/home';
  const token = ++routeToken;

  // Cleanup previous simulator
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }

  updateActiveState(hash);

  if (hash === '#/home' || hash === '' || hash === '#/') {
    setPlotScope('home');
    renderHome();
    announce('home');
    return;
  }

  // Parse hash: #/nivel1/masa-resorte
  const parts = hash.replace('#/', '').split('/');
  const levelId = parts[0];
  const simId = parts[1];

  if (!levelId || !simId) {
    setPlotScope('home');
    renderHome();
    announce('home');
    return;
  }

  const key = `${levelId}/${simId}`;
  const loader = LOADERS[key];
  if (!loader) {
    content.innerHTML = `<div class="panel"><h2>Simulador no encontrado</h2><p>${escapeHtml(hash)}</p></div>`;
    return;
  }

  try {
    const module = await loader();
    if (token !== routeToken) return; // the user already navigated elsewhere
    content.innerHTML = '';
    setPlotScope(key);
    const simCleanup = module.default(content) || null;
    const barCleanup = mountLabBar(content, key, tab => openLesson(key, tab));
    currentCleanup = () => { barCleanup(); if (simCleanup) simCleanup(); };
    announce(key);
  } catch (err) {
    console.error('Error loading simulator:', err);
    content.innerHTML = `<div class="panel"><h2>Error cargando simulador</h2><p>${escapeHtml(err.message)}</p></div>`;
  }
}

// Plotly cannot measure a chart drawn inside a hidden tab, so it keeps a
// default width. Resize the charts whenever a chart tab is shown.
content.addEventListener('click', e => {
  if (e.target.closest('.chart-tab')) requestAnimationFrame(() => resizePlots(content));
});

// Language or units changed: draw everything again, keeping the values the
// student had chosen on the laboratory.
window.addEventListener('vibropedia:settings', async () => {
  const keep = content.querySelector('.simulator') ? controlValues(content) : null;
  const activeTab = content.querySelector('.chart-tab.active')?.dataset.chart;
  renderHeader();
  buildSidebar();
  const here = (window.location.hash || '#/home').replace('#/', '');
  const mounted = new Promise(res => {
    const on = e => { if (e.detail?.route === here || e.detail?.route === 'home') { window.removeEventListener('vibropedia:route', on); res(); } };
    window.addEventListener('vibropedia:route', on);
  });
  route();
  await mounted;
  if (keep) await applyExperiment(content, { set: keep, tab: activeTab }, { keepOthers: true, quiet: true });
});

window.addEventListener('vibropedia:progress', () => {
  refreshProgressDots();
  if ((window.location.hash || '#/home') === '#/home') renderHome();
});

document.getElementById('lang-btn').addEventListener('click', () => setSettings({ lang: getLang() === 'es' ? 'en' : 'es' }));
document.getElementById('units-btn').addEventListener('click', () => setSettings({ units: getUnits() === 'si' ? 'imp' : 'si' }));

// ===== Init =====
renderHeader();
buildSidebar();
watch(content);
watch(sidebarNav);
document.getElementById('tour-btn').addEventListener('click', () => startTour());
initTour();
window.addEventListener('hashchange', route);
route();
