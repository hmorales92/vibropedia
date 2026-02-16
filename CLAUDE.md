# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Vibropedia is a single-page web application with 18 interactive mechanical vibration simulators organized in 5 educational levels. It uses vanilla JS (ES modules), Canvas 2D animations, and Plotly.js for plotting. No build step — served directly as static files.

## Commands

```bash
# Dev server (requires Node.js)
node server.js              # Starts on http://localhost:8080, auto-opens browser
npm start                   # Same as above

# Or use any static server
npx http-server -p 8080 -c-1

# Windows launcher (tries exe first, falls back to Node.js)
iniciar.bat

# Build portable .exe (bundles Node.js runtime)
npm run build               # Outputs dist/Vibropedia.exe via pkg
```

No tests, no linter, no transpilation. The app runs directly in the browser via ES modules.

**Build note:** The `pkg` config has an empty `assets` array — static files (css/, js/, index.html) must sit alongside the exe, not inside it.

## Architecture

### Routing (app.js)

Hash-based SPA router: `#/nivel{1-5}/{simulator-id}`. Simulators are loaded dynamically:
```js
const module = await import(`./simulators/${levelId}/${simId}.js`);
currentCleanup = module.default(content) || null;
```

The `LEVELS` array in `app.js` defines all navigation structure. Adding a new simulator means adding an entry there and creating the corresponding file.

### Simulator Module Contract

Every simulator file at `js/simulators/nivel*/` exports a single default function:

```js
export default function mount(container) {
  // 1. Set container.innerHTML with panels: header, animation, controls, charts
  // 2. Create controls via controls.js (createSlider, createSelect, createActions)
  // 3. Wire up live update: onChange → debounce(80-100ms) → simulate()
  // 4. simulate() function: read params → solve ODE → update plots + animator
  // 5. Return cleanup function (destroy animator, purge plots)
  return () => { animator.destroy(); purge('plot-id'); };
}
```

### Engine Layer (`js/engine/`)

| Module | Purpose | Key exports |
|--------|---------|-------------|
| `ode-solver.js` | RK4 integrator | `solve(f, y0, tSpan, dt)` → `{t[], y[][]}`, `extractComponent(y, idx)` |
| `eigen2dof.js` | Analytical 2×2 eigensolver | `solveEigen2x2(M, K)`, `buildChainMatrices(m1, m2, k1, k2, k3)` |
| `eigenNdof.js` | Jacobi NxN eigensolver | `solveEigenNxN(M, K)`, `buildChainMatricesN(masses, stiffnesses)`, matrix utilities |
| `fourier.js` | Fourier series | `fourierCoefficients(type, amp)`, `reconstructSignal()` |

### UI Layer (`js/ui/`)

| Module | Purpose | Key exports |
|--------|---------|-------------|
| `controls.js` | Form controls | `createSlider()`, `createSelect()`, `createActions()`, `getValue(id)` |
| `plotter.js` | Plotly wrapper (dark theme) | `plotTimeSeries()`, `plotGeneric()`, `plotPhase()`, `plotFrequencyResponse()`, `purge()` |
| `animator.js` | 1-DOF canvas | `createAnimator(canvas, {showDamper})` |
| `animator-2dof.js` | 2-DOF chain | `createAnimator2DOF(canvas, {showDampers, showK3})` |
| `animator-ndof.js` | N-floor building | `createAnimatorNDOF(canvas, {N})` |
| `animator-continuous.js` | String/beam/bar | `createAnimatorContinuous(canvas, {type, bcLeft, bcRight})` |

All animators share `play()`, `pause()`, `reset()`, `destroy()`. The `setSolution()` signature varies:
- 1-DOF: `setSolution(t, x)`
- 2-DOF: `setSolution(t, x1, x2)`
- N-DOF: `setSolution(t, x)` where `x` is `number[floor][timeStep]`
- Continuous: `setSolution(t, xNodes, u)` where `u` is `number[timeStep][node]`

### Data Flow

1. User moves slider → `onChange` fires → debounced `simulate()` call
2. `simulate()`: extract params with `getValue()` → compute physics → `solve()` ODE → extract components
3. Update info chips (innerHTML), call `plotTimeSeries()`/`plotGeneric()`, call `animator.setSolution()` + `play()`

### CSS Theming

Dark theme via CSS variables in `css/main.css` `:root`. Key tokens:
- Backgrounds: `--bg-primary: #0a0a1a`, `--bg-panel: #12122a`
- Accents: `--accent-cyan: #00d4ff`, `--accent-orange: #ff6b35`, `--accent-green: #00e676`
- Plotly colors match: `COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252']`

Layout uses CSS Grid: header row + sidebar column + content area. Responsive at 768px.

### Key HTML Classes

- `.simulator` → page wrapper, `.panel` → card section
- `.controls-grid` → auto-fit columns (min 240px), `.control` → individual slider/select
- `.chart-tabs` / `.chart-tab` → plot tab switching
- `.info-chip` → computed value display (label + value)
- `.simulator__canvas-wrap` → animation container with play/pause buttons

## Conventions

- **Language:** Spanish UI labels, English code/comments
- **Subscripts:** Unicode subscript helper `sub(n)` converts digits to `₀₁₂₃₄₅₆₇₈₉` — currently duplicated as a local function in each simulator that uses it (nivel3, nivel4, nivel5)
- **Module system:** ES modules in browser (`import/export`), CommonJS in server.js (`require`)
- **No external runtime deps:** Only Plotly.js via CDN in index.html
- **Server:** Zero-dependency Node.js static server with `process.pkg` detection for compiled mode
- **Control IDs:** Prefixed with `p-` (e.g., `p-m`, `p-k`, `p-x10`)
- **Plot IDs:** Prefixed with `plot-` (e.g., `plot-time`, `plot-phase`)
