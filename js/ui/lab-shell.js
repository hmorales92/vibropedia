// ===== Bar on top of every laboratory =====
// - The learning cycle (1 Leer · 2 Simular · 3 Verificar) with what is done;
//   each step opens the interactive teacher at that step.
// - Compare runs: save the charts on screen as a reference, which is drawn
//   dotted under every new result, and list the parameters that changed.
// - Export: every chart has PNG and CSV buttons (top right, on hover); the bar
//   also downloads all visible charts at once.

import { saveReference, clearReference, getReference, currentPlots, plotCsv, downloadText, downloadPng } from './plotter.js';
import { getProgress } from './progress.js';
import { isEnglish } from './settings.js';
import { t } from '../i18n/i18n.js';

const L = (es, en) => (isEnglish() ? en : es);

/** Label → shown value of every control of the laboratory. */
export function readControls(root) {
  const out = {};
  for (const el of root.querySelectorAll('.control input, .control select')) {
    if (!el.id) continue;
    const label = el.closest('.control')?.querySelector('.control__label')?.textContent?.trim() || el.id;
    let shown;
    if (el.tagName === 'SELECT') shown = el.options[el.selectedIndex]?.textContent?.trim() ?? el.value;
    else if (el.type === 'checkbox') shown = el.checked ? '✓' : '✗';
    else shown = root.ownerDocument.getElementById(`${el.id}-val`)?.textContent?.trim() ?? el.value;
    out[el.id] = { label, shown, value: el.type === 'checkbox' ? el.checked : el.value };
  }
  return out;
}

/** Values of the controls, to restore the page after a re-render. */
export function controlValues(root) {
  const set = {};
  for (const [id, c] of Object.entries(readControls(root))) set[id] = c.value;
  return set;
}

function visiblePlotIds(root) {
  return [...root.querySelectorAll('.js-plotly-plot')]
    .filter(el => el.id && currentPlots().has(el.id) && el.offsetParent !== null && el.style.display !== 'none')
    .map(el => el.id);
}

/**
 * Insert the bar into a mounted laboratory.
 * @param {HTMLElement} root   #content
 * @param {string} route       'nivelN/sim-id'
 * @param {(tab: string) => void} openLesson
 * @returns {() => void} cleanup
 */
export function mountLabBar(root, route, openLesson) {
  const header = root.querySelector('.simulator__header');
  if (!header) return () => {};
  const bar = document.createElement('div');
  bar.className = 'lab-bar';
  bar.setAttribute('data-noi18n', '');
  header.after(bar);
  const info = document.createElement('div');
  info.className = 'lab-ref';
  info.setAttribute('data-noi18n', '');
  bar.after(info);

  function renderBar() {
    const p = getProgress(route);
    const steps = [
      ['read', L('Leer', 'Read'), p.read],
      ['sim', L('Simular', 'Simulate'), p.sim],
      ['verify', L('Verificar', 'Check'), p.passed],
    ];
    const hasRef = !!getReference();
    bar.innerHTML = `
      <div class="lab-cycle" role="group" aria-label="${L('Ciclo de aprendizaje', 'Learning cycle')}">
        ${steps.map(([tab, name, done], i) => `
          <button class="lab-cycle__step ${done ? 'is-done' : ''}" data-lesson="${tab}"
            title="${L('Abrir el profesor en este paso', 'Open the teacher at this step')}">
            <span class="lab-cycle__num">${done ? '&#10003;' : i + 1}</span>${name}</button>
          ${i < 2 ? '<span class="lab-cycle__sep" aria-hidden="true">&#8250;</span>' : ''}`).join('')}
      </div>
      <div class="lab-tools">
        <button class="lab-tool" data-tool="ref-save" title="${L('Guarda las gráficas actuales para compararlas con la próxima corrida', 'Keep the current charts to compare them with the next run')}">&#128204; ${hasRef ? L('Actualizar referencia', 'Update reference') : L('Guardar referencia', 'Save reference')}</button>
        ${hasRef ? `<button class="lab-tool" data-tool="ref-clear">&#10005; ${L('Quitar referencia', 'Clear reference')}</button>` : ''}
        <button class="lab-tool" data-tool="csv" title="${L('Datos de las gráficas visibles', 'Data of the visible charts')}">&#11015; CSV</button>
        <button class="lab-tool" data-tool="png" title="${L('Imagen de las gráficas visibles', 'Image of the visible charts')}">&#11015; PNG</button>
      </div>`;
    renderRefInfo();
  }

  function renderRefInfo() {
    const ref = getReference();
    if (!ref) { info.hidden = true; info.innerHTML = ''; return; }
    const now = readControls(root);
    const changed = Object.entries(ref.params)
      .filter(([id, c]) => now[id] && now[id].shown !== c.shown)
      .map(([id, c]) => `<li><b>${t(c.label)}</b>: ${c.shown} &#8594; ${now[id].shown}</li>`);
    info.hidden = false;
    info.innerHTML = `
      <span class="lab-ref__title">${L('Comparando con la referencia (línea punteada)', 'Comparing with the reference (dotted line)')}</span>
      ${changed.length
        ? `<ul class="lab-ref__list">${changed.join('')}</ul>`
        : `<span class="lab-ref__none">${L('Mueve un parámetro para ver la diferencia.', 'Move a parameter to see the difference.')}</span>`}`;
  }

  function onClick(e) {
    const step = e.target.closest('[data-lesson]');
    if (step) { openLesson(step.dataset.lesson); return; }
    const tool = e.target.closest('[data-tool]')?.dataset.tool;
    if (tool === 'ref-save') { saveReference(readControls(root)); renderBar(); }
    else if (tool === 'ref-clear') { clearReference(); renderBar(); }
    else if (tool === 'csv') {
      const ids = visiblePlotIds(root);
      const parts = ids.map(id => {
        const title = root.ownerDocument.getElementById(id)?.closest('.panel')?.querySelector('.panel__title')?.textContent || id;
        return `"${title.replace(/"/g, '""')} (${id})"\r\n${plotCsv(id)}`;
      });
      if (parts.length) downloadText(`vibropedia-${route.replace(/\W+/g, '-')}.csv`, parts.join('\r\n\r\n'));
    } else if (tool === 'png') {
      visiblePlotIds(root).forEach(downloadPng);
    }
  }

  let timer;
  const onControl = () => { clearTimeout(timer); timer = setTimeout(renderRefInfo, 120); };
  bar.addEventListener('click', onClick);
  root.addEventListener('input', onControl);
  root.addEventListener('change', onControl);
  window.addEventListener('vibropedia:progress', renderBar);
  renderBar();
  return () => {
    clearTimeout(timer);
    root.removeEventListener('input', onControl);
    root.removeEventListener('change', onControl);
    window.removeEventListener('vibropedia:progress', renderBar);
  };
}
