// ===== Vibropedia - Main Application Router =====

import { resizePlots } from './ui/plotter.js';
import { initTour, startTour } from './ui/tour.js';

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
];

const LEVEL_CARDS = [
  { color: 'var(--accent-cyan)', desc: 'Sistemas de un grado de libertad: vibracion libre, amortiguada, forzada, impulso y transmisibilidad.' },
  { color: 'var(--accent-orange)', desc: 'Sistemas acoplados de dos grados de libertad y absorsor dinamico de vibraciones.' },
  { color: 'var(--accent-green)', desc: 'Analisis matricial de sistemas discretos con N grados de libertad y descomposicion modal.' },
  { color: 'var(--accent-purple)', desc: 'Vibraciones de cuerdas, barras y vigas: ecuaciones diferenciales parciales y modos continuos.' },
  { color: 'var(--accent-yellow)', desc: 'Vibraciones no lineales, aleatorias y de maquinas rotativas desbalanceadas.' },
];

// ===== DOM Elements =====
const app = document.getElementById('app');
const sidebar = document.getElementById('sidebar');
const sidebarNav = document.getElementById('sidebar-nav');
const content = document.getElementById('content');
const sidebarToggle = document.getElementById('sidebar-toggle');
const homeLink = document.querySelector('.sidebar__home');

// ===== Sidebar Toggle =====
sidebarToggle.addEventListener('click', () => {
  if (window.innerWidth <= 768) {
    app.classList.toggle('sidebar-open');
  } else {
    app.classList.toggle('sidebar-collapsed');
  }
});

// ===== Build Sidebar =====
function buildSidebar() {
  sidebarNav.innerHTML = LEVELS.map((level, i) => `
    <div class="nav-group" data-level="${level.id}">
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

  homeLink.addEventListener('click', () => {
    window.location.hash = '#/home';
    if (window.innerWidth <= 768) {
      app.classList.remove('sidebar-open');
    }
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
function renderHome() {
  content.innerHTML = `
    <div class="home">
      <div class="home__hero">
        <h1 class="home__title">VIBROPEDIA</h1>
        <p class="home__desc">Simuladores interactivos de vibraciones mecanicas. Explora desde sistemas de 1 GDL hasta vibraciones avanzadas.</p>
        <button class="btn btn--primary home__tour" id="home-tour">&#9654; Iniciar tour guiado</button>
        <p class="home__tour-note">Recorre los 18 laboratorios con explicaciones y experimentos listos para probar.</p>
      </div>
      <div class="home__grid">
        ${LEVELS.map((level, i) => `
          <a class="home__card" data-route="#/${level.id}/${level.sims[0].id}">
            <div class="home__card-icon">${level.icon}</div>
            <div class="home__card-title">${level.label}</div>
            <div class="home__card-desc">${LEVEL_CARDS[i].desc}</div>
            <div class="home__card-count">${level.sims.length} simuladores</div>
          </a>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('home-tour').addEventListener('click', () => startTour(0));

  content.querySelectorAll('.home__card').forEach(card => {
    card.addEventListener('click', () => {
      window.location.hash = card.dataset.route;
    });
  });
}

// ===== Router =====
// Tells the guided tour which page has just been mounted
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
    renderHome();
    announce('home');
    return;
  }

  // Parse hash: #/nivel1/masa-resorte
  const parts = hash.replace('#/', '').split('/');
  const levelId = parts[0];
  const simId = parts[1];

  if (!levelId || !simId) {
    renderHome();
    announce('home');
    return;
  }

  const loader = LOADERS[`${levelId}/${simId}`];
  if (!loader) {
    content.innerHTML = `<div class="panel"><h2>Simulador no encontrado</h2><p>${escapeHtml(hash)}</p></div>`;
    return;
  }

  try {
    const module = await loader();
    if (token !== routeToken) return; // the user already navigated elsewhere
    content.innerHTML = '';
    currentCleanup = module.default(content) || null;
    announce(`${levelId}/${simId}`);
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

// ===== Init =====
buildSidebar();
document.getElementById('tour-btn').addEventListener('click', () => startTour());
initTour();
window.addEventListener('hashchange', route);
route();
