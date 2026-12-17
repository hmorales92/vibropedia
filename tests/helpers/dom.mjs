// Minimal browser environment for mounting simulators in Node (jsdom).
// Plotly and the canvas 2D context are replaced by recorders so the tests
// can check what would be drawn (e.g. that no trace contains NaN).
import { JSDOM } from 'jsdom';

export function setupDom() {
  const dom = new JSDOM('<!DOCTYPE html><html><body><main id="content"></main></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const plots = new Map();

  const ctxProxy = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  window.HTMLCanvasElement.prototype.getContext = () => ctxProxy;

  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.HTMLElement = window.HTMLElement;
  // Simulators create events with the global constructor, as in a browser
  globalThis.Event = window.Event;
  globalThis.CustomEvent = window.CustomEvent;
  globalThis.devicePixelRatio = 1;
  window.devicePixelRatio = 1;
  const rafQueue = new Set();
  globalThis.requestAnimationFrame = window.requestAnimationFrame = cb => {
    const id = setTimeout(() => { rafQueue.delete(id); cb(performance.now()); }, 16);
    rafQueue.add(id);
    return id;
  };
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame = id => { clearTimeout(id); rafQueue.delete(id); };
  globalThis.ResizeObserver = window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.MutationObserver = window.MutationObserver;

  const resolve = el => (typeof el === 'string' ? window.document.getElementById(el) : el);
  globalThis.Plotly = window.Plotly = {
    newPlot(el, data, layout) {
      const node = resolve(el);
      if (!node) throw new Error(`Plotly.newPlot: no existe el elemento ${el}`);
      node.classList.add('js-plotly-plot');
      plots.set(node.id, { data, layout });
      return Promise.resolve(node);
    },
    react(el, data, layout) { return this.newPlot(el, data, layout); },
    purge(el) { const node = resolve(el); if (node) plots.delete(node.id); },
    Plots: { resize() {} },
  };

  return {
    window,
    plots,
    stopTimers() { rafQueue.forEach(id => clearTimeout(id)); rafQueue.clear(); },
  };
}

/** Every numeric x/y value of every trace is finite (null gaps allowed). */
export function findBadValues(plots) {
  const bad = [];
  for (const [id, { data }] of plots) {
    data.forEach((tr, i) => {
      for (const key of ['x', 'y', 'z']) {
        const arr = tr[key];
        if (!arr) continue;
        const flat = Array.isArray(arr[0]) ? arr.flat() : arr;
        const n = flat.findIndex(v => v !== null && typeof v === 'number' && !Number.isFinite(v));
        if (n >= 0) bad.push(`${id} traza ${i} (${tr.name || ''}) ${key}[${n}] = ${flat[n]}`);
      }
    });
  }
  return bad;
}
