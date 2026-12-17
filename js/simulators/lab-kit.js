// ===== Shared page skeleton for the laboratories of levels 6 to 9 =====
// Same structure as the first 18 laboratories: header, computed values,
// optional animation, parameters and tabbed charts.

/**
 * Build the page inside `container`.
 * @param {HTMLElement} container
 * @param {{title:string, subtitle:string, equation?:string, canvasTitle?:string,
 *   tabs:{id:string,label:string}[], note?:string}} opts
 * @returns {{grid:HTMLElement, actions:HTMLElement, info:HTMLElement,
 *   canvas:HTMLCanvasElement|null, showTab:(id:string)=>void, activeTab:()=>string}}
 */
export function buildPage(container, opts) {
  const tabs = opts.tabs;
  container.innerHTML = `
    <div class="simulator">
      <div class="simulator__header">
        <h1 class="simulator__title">${opts.title}</h1>
        <p class="simulator__subtitle">${opts.subtitle}</p>
        ${opts.equation ? `<div class="simulator__equation">${opts.equation}</div>` : ''}
      </div>
      <div class="simulator__info" id="sim-info"></div>
      ${opts.canvasTitle ? `
      <div class="panel">
        <div class="panel__title">${opts.canvasTitle}</div>
        <div class="simulator__canvas-wrap"><canvas id="sim-canvas"></canvas></div>
      </div>` : ''}
      <div class="panel">
        <div class="panel__title">Parámetros</div>
        <div class="controls-grid" id="controls-grid"></div>
        <div id="actions"></div>
      </div>
      <div class="panel">
        <div class="panel__title">Gráficas</div>
        <div class="chart-tabs" id="chart-tabs">
          ${tabs.map((t, i) => `<button class="chart-tab ${i === 0 ? 'active' : ''}" data-chart="${t.id}">${t.label}</button>`).join('')}
        </div>
        ${tabs.map((t, i) => `<div class="plot-container" id="plot-${t.id}" ${i === 0 ? '' : 'style="display:none"'}></div>`).join('')}
        ${opts.note ? `<p class="sim-note">${opts.note}</p>` : ''}
      </div>
    </div>`;
  let active = tabs[0].id;
  const onTab = [];
  const showTab = id => {
    active = id;
    container.querySelectorAll('.chart-tab').forEach(b => b.classList.toggle('active', b.dataset.chart === id));
    tabs.forEach(t => { container.querySelector(`#plot-${t.id}`).style.display = t.id === id ? '' : 'none'; });
    onTab.forEach(f => f(id));
    window.dispatchEvent(new Event('resize'));
  };
  container.querySelector('#chart-tabs').addEventListener('click', e => {
    const b = e.target.closest('.chart-tab');
    if (b) showTab(b.dataset.chart);
  });
  return {
    grid: container.querySelector('#controls-grid'),
    actions: container.querySelector('#actions'),
    info: container.querySelector('#sim-info'),
    canvas: container.querySelector('#sim-canvas'),
    showTab,
    activeTab: () => active,
    onTab: f => onTab.push(f),
  };
}

/** Info chip HTML. */
export const chip = (label, value) =>
  `<div class="info-chip"><span class="info-chip__label">${label}</span><span class="info-chip__value">${value}</span></div>`;

/** Badge HTML (kind: ok | warn | case). */
export const badge = (text, kind = 'ok') => `<span class="badge badge--${kind}">${text}</span>`;

/** Debounced caller. */
export function debounced(fn, ms = 100) {
  let timer;
  const call = () => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  call.cancel = () => clearTimeout(timer);
  return call;
}

/** Canvas sized to its box with device-pixel scaling; returns {ctx, w, h}. */
export function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: rect.width, h: rect.height };
}

/** Simple animation loop helper: calls draw(t seconds) until stopped. */
export function loop(draw) {
  let id = null, t0 = 0, running = false;
  const frame = ts => {
    if (!running) return;
    draw((ts - t0) / 1000);
    id = requestAnimationFrame(frame);
  };
  return {
    start() { if (running) return; running = true; t0 = performance.now(); id = requestAnimationFrame(frame); },
    stop() { running = false; if (id) cancelAnimationFrame(id); },
  };
}

export const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
export const deg = r => r * 180 / Math.PI;
export const rpmToHz = rpm => rpm / 60;
