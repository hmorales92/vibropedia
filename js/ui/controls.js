// ===== UI Controls Generator =====

import { toDisplay, fmtNum } from './units.js';

// Read-out of a slider value in the selected unit system (sliders run in SI)
function showValue(v, unit, decimals) {
  const d = toDisplay(v, unit);
  if (d.unit === unit) return `${Number(v).toFixed(decimals)} ${unit}`.trim();
  return `${fmtNum(d.value, 4)} ${d.unit}`;
}

/**
 * Create a slider control element.
 * @param {object} config
 * @param {string} config.id
 * @param {string} config.label
 * @param {number} config.min
 * @param {number} config.max
 * @param {number} config.value
 * @param {number} config.step
 * @param {string} config.unit
 * @param {Function} [config.onChange]
 * @returns {HTMLElement}
 */
export function createSlider({ id, label, min, max, value, step, unit, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control';

  const decimals = step < 1 ? String(step).split('.')[1]?.length || 1 : 0;

  wrap.innerHTML = `
    <div class="control__header">
      <label class="control__label" for="${id}">${label}</label>
      <span class="control__value" id="${id}-val">${showValue(value, unit, decimals)}</span>
    </div>
    <input type="range" class="control__slider" id="${id}"
      min="${min}" max="${max}" value="${value}" step="${step}">
  `;

  const slider = wrap.querySelector(`#${id}`);
  const display = wrap.querySelector(`#${id}-val`);

  slider.addEventListener('input', () => {
    const v = parseFloat(slider.value);
    display.textContent = showValue(v, unit, decimals);
    if (onChange) onChange(v);
  });

  return wrap;
}

/**
 * Create a select dropdown control.
 * @param {object} config
 * @param {string} config.id
 * @param {string} config.label
 * @param {Array<{value: string, text: string}>} config.options
 * @param {string} config.value
 * @param {Function} [config.onChange]
 * @returns {HTMLElement}
 */
export function createSelect({ id, label, options, value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control';

  wrap.innerHTML = `
    <div class="control__header">
      <label class="control__label" for="${id}">${label}</label>
    </div>
    <select class="control__select" id="${id}">
      ${options.map(o => `<option value="${o.value}" ${o.value === value ? 'selected' : ''}>${o.text}</option>`).join('')}
    </select>
  `;

  const select = wrap.querySelector(`#${id}`);
  select.addEventListener('change', () => {
    if (onChange) onChange(select.value);
  });

  return wrap;
}

/**
 * Create the simulate/reset button pair.
 * @param {Function} onSimulate
 * @param {Function} onReset
 * @returns {HTMLElement}
 */
export function createActions(onSimulate, onReset) {
  const wrap = document.createElement('div');
  wrap.className = 'controls__actions';

  const btnSim = document.createElement('button');
  btnSim.className = 'btn btn--primary';
  btnSim.innerHTML = '&#9654; Simular';
  btnSim.addEventListener('click', onSimulate);

  const btnReset = document.createElement('button');
  btnReset.className = 'btn';
  btnReset.innerHTML = '&#8635; Reset';
  btnReset.addEventListener('click', onReset);

  wrap.appendChild(btnSim);
  wrap.appendChild(btnReset);
  return wrap;
}

/**
 * Read current value from a slider by id.
 * @param {string} id
 * @returns {number}
 */
export function getValue(id) {
  const el = document.getElementById(id);
  return el ? parseFloat(el.value) : 0;
}

/**
 * Create a checkbox control.
 * @param {{id:string, label:string, checked?:boolean, onChange?:Function}} config
 * @returns {HTMLElement}
 */
export function createCheck({ id, label, checked = false, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control--check';
  wrap.innerHTML = `<input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><label class="control__label" for="${id}">${label}</label>`;
  const box = wrap.querySelector('input');
  box.addEventListener('change', () => { if (onChange) onChange(box.checked); });
  return wrap;
}

/** Read a select's value or a checkbox state by id. */
export function getSelect(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}
export function getCheck(id) {
  const el = document.getElementById(id);
  return !!el?.checked;
}
