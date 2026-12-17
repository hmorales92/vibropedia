# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Vibropedia is a single-page web application that works as an interactive vibration teacher: 31 labs in 9 educational levels, each with a lesson (read), guided experiments (simulate) and a quiz (verify). It uses vanilla JS (ES modules), Canvas 2D animations, and Plotly.js for plotting. No build step — served directly as static files.

## Commands

```bash
npm install                 # dev dependencies: esbuild, jsdom, plotly.js-cartesian-dist-min
npm start                   # node server.js → http://localhost:8080 (dev version, Plotly via CDN)
npm test                    # physics, diagnostics, lessons, smoke, tour, i18n (node:test)
npm run math                # regenerate js/lessons/math.generated.js after editing a lesson equation
node --test --test-name-pattern="rotor" tests/physics.test.mjs   # a subset
npm run build               # dist/Vibropedia.html: single file, works offline via file://
npm run test:single         # checks dist/Vibropedia.html (run after build)
```

`iniciar.bat` opens `Vibropedia.html` (next to it or in `dist/`) and falls back to `node server.js`.
CI (`.github/workflows/ci.yml`) runs the tests, builds the single file and uploads it as the `Vibropedia-html` artifact.

**Single-file build** (`scripts/build-single.mjs`): esbuild bundles `js/app.js` as an IIFE (the literal `import()` calls in `LOADERS` are inlined), Plotly cartesian 2.27.0 is inlined from node_modules (must match the CDN version in `index.html`, the script checks), and every stylesheet linked from `index.html` is inlined. Only `scatter`, `bar` and `heatmap` traces are used; a new trace type must exist in the cartesian bundle.

## Architecture

### Routing (app.js)

Hash-based SPA router: `#/nivel{1-5}/{simulator-id}`. Simulators are loaded through the `LOADERS` map, one literal `import('./simulators/...')` per simulator (a template-string import would not be bundled by the single-file build):
```js
const module = await LOADERS[`${levelId}/${simId}`]();
currentCleanup = module.default(content) || null;
```

The `LEVELS` array in `app.js` defines the navigation. Adding a simulator means adding an entry to `LEVELS` and to `LOADERS`, creating the file, adding its stop to the tour (`js/tour/tour-content.js` or `tour-labs-6-9.js`, plus `tour-content-en.js`) and its lesson to `js/lessons/nivelN.js` (then `npm run math`); `tests/smoke.test.mjs` checks every menu entry has a loader and mounts it, and `tests/tour.test.mjs` checks the tour follows the menu.

After mounting a page the router dispatches `window` event `vibropedia:route` (`detail.route` is `'home'` or `'nivelN/sim-id'`).

### Teacher panel / guided tour (`js/ui/tour.js`, `js/tour/`, `js/lessons/`)

Side panel (bottom sheet below 1100 px) opened from `#tour-btn` ("Aprender") or `#home-tour`. Steps: intro, one per lab in menu order (31), outro. Each lab step has three tabs: read (lesson from `js/lessons`), sim (watch list + experiments with a `.tour__try` button, shown after `[data-act="read-done"]`), verify (quiz). Quiz answers are `choice` (index) or `num` (value + relative tol); `sim: true` marks questions answered from the simulator. Progress is stored in localStorage `vibropedia.progress` (pass at 70 %). Each lab has `what`, `equation`, `watch[]` and `experiments[]` with `{label, set: {controlId: value}, tab?, click?, expect}`. `applyExperiment(root, exp)` resets every control to its default (`input.defaultValue`, `option.defaultSelected`), sets selects (two passes, because some rebuild other selects), then sliders, then clicks `click` and the chart tab. Values must lie on the slider's step. The `expect` texts quote numbers from the simulator; `tests/tour.test.mjs` applies every experiment. State is kept in localStorage `vibropedia.tour`.

Lessons (`js/lessons/nivel1..9.js`, merged in `index.js`): `read {es, en}` HTML with `$$…$$` (block) / `$…$` (inline) LaTeX, `assumptions {es, en}` (state which figures are didactic), `refs[]`, `quiz[]`. LaTeX is precompiled to MathML by `scripts/build-math.mjs` (temml) into `js/lessons/math.generated.js`; `tests/lessons.test.mjs` fails if it is stale.

### Lab toolbar, units and language

`js/ui/lab-shell.js` adds to each lab: "Guardar referencia" (overlay a frozen run, dashed, on every chart), CSV and PNG export of visible charts. `js/ui/settings.js` holds `units` (SI/imperial, converted at display by `js/ui/units.js`) and `lang` (es/en). English uses `js/i18n/i18n.js`: `t()` tries an exact match in `js/i18n/en.js`, then longest phrases, then the `EN_RULES` regexes; `watch(root)` translates DOM changes via MutationObserver; elements with `data-noi18n` are skipped. Tour text in English comes from `js/tour/tour-content-en.js` (`TOUR_EN[route]`); lessons carry their own `en`. `tests/i18n.test.mjs` mounts every lab in English and fails on leftover Spanish. New UI strings need a dictionary entry.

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
| `ode-solver.js` | RK4 integrator | `solve(f, y0, tSpan, dt)` → `{t[], y[][]}` (last step lands exactly on tEnd), `extractComponent(y, idx)` |
| `timestep.js` | dt selection | `chooseTimeStep({omegaMax, Texc, tEnd, maxSteps})` (ω·dt ≤ 0.1, dt divides the forcing period), `rotorTimeStep`, `nonlinearTimeStep` |
| `sdof.js` | 1-DOF exact results | `impulseResponse(m,c,k,t)` (all ζ), `duhamel(F,h,dt)`, `stepResponse`, `sdofMaxRate` (fast overdamped root), `sdofFreeWindow` |
| `eigen2dof.js` | Analytical 2×2 eigensolver | `solveEigen2x2(M, K)`, `buildChainMatrices(m1, m2, k1, k2, k3)` |
| `eigenNdof.js` | Jacobi NxN eigensolver | `solveEigenNxN(M, K)`, `buildChainMatricesN(masses, stiffnesses)`, matrix utilities |
| `modal.js` | Modal participation | `participationFactors`, `effectiveModalMasses`, `participationPercent` (independent of mode scaling) |
| `fourier.js` | Fourier series | `fourierCoefficients(type, amp)`, `reconstructSignal()` |
| `random-vibration.js` | Random vibration | Rao convention (two-sided PSD per rad/s): `sigmaWhiteAnalytic`, `sigmaNumeric`, `synthesizeStationary` (seeded spectral synthesis), `oneSidedHz` |
| `rotor.js` | Jeffcott rotor | `unbalanceResponse` (anisotropic bearings, forward/backward whirl), `steadyOrbit`, `speedRegion` |
| `absorber.js` | Vibration absorber | `denHartogOptimum`, `absorberAmplitudes` |
| `nonlinear.js` | Nonlinear 1-DOF | `nonlinearRhs`, `solveCoulomb` (stick-slip), `divergenceIndex`, pendulum with L = 1 m |
| `signal.js` | Sampling and spectra | `fft`, `WINDOWS`/`windowStats`, `aliasFrequency`, `averagedSpectrum`, `envelope`, `synchronousVector`, seeded `rng`/`gaussian` |
| `machine.js` | Machine diagnostics | `bearingFrequencies` (BPFO/BPFI/BSF/FTF), `gearFrequencies`, `ISO_VELOCITY`/`zoneOf`, `isoShaftBoundaries`, `jeffcott1X` |
| `rotordyn.js` | Rotordynamics | `whirlFrequencies`/`forwardCriticals` (gyroscopic Campbell), `thresholdSpeed`/`simulateWhirl` (oil whirl/whip), `balanceSinglePlane`/`balanceTwoPlane`, `torsionalModes` |
| `modaltest.js` | Modal testing | `impactTest` (H1, coherence, windows), `logDecrement`, `zetaHalfPower`, `transmissibility`/`isolationEfficiency` |
| `poly.js` | Complex and polynomial helpers | `cadd`/`cmul`/…, `polyRoots`, `solve2` |

**Integration rule:** never hard-code `dt`. Use `chooseTimeStep` with the fastest rate of the system (ωn, the fast overdamped root, or a Gershgorin bound of M⁻¹K and M⁻¹C) and the forcing frequency. A fixed 0.005 s step made several simulators return NaN.

### UI Layer (`js/ui/`)

| Module | Purpose | Key exports |
|--------|---------|-------------|
| `controls.js` | Form controls | `createSlider()`, `createSelect()`, `createActions()`, `getValue(id)` |
| `plotter.js` | Plotly wrapper (dark theme) | `plotTimeSeries()`, `plotGeneric()` (opts: xaxis, yaxis2, equalAxes, parametric; traces may set `mode: 'markers'`), `plotPhase()`, `plotFrequencyResponse()`, `purge()`, `resizePlots()`. Long series are decimated to 4000 points |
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

- **Language:** Spanish UI labels (with English via `js/i18n/en.js`), English code/comments
- **Subscripts:** Unicode subscript helper `sub(n)` converts digits to `₀₁₂₃₄₅₆₇₈₉` — currently duplicated as a local function in each simulator that uses it (nivel3, nivel4, nivel5)
- **Module system:** ES modules in browser (`import/export`), CommonJS in server.js (`require`)
- **No external runtime deps:** Only Plotly.js (CDN in index.html, inlined in the single file)
- **Server:** Zero-dependency Node.js static server for development
- **Control IDs:** Prefixed with `p-` (e.g., `p-m`, `p-k`, `p-x10`)
- **Plot IDs:** Prefixed with `plot-` (e.g., `plot-time`, `plot-phase`)
