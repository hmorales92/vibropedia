// English texts of the guided experiments (js/tour/tour-content.js), keyed by
// route. Only the texts are here; the values each experiment sets come from
// the Spanish file. '@intro' and '@outro' are the first and last stops.
// tests/i18n.test.mjs checks that every laboratory has the same number of
// watch items and experiments in both languages.

const E = (label, expect) => ({ label, expect });

export const TOUR_EN = {
  '@intro': {
    title: 'Welcome to the interactive teacher',
    body: `
    <p>Vibropedia has 31 laboratories in 9 levels: from one degree of freedom to rotors, chaos and random vibration,
    and then measurement, fault diagnosis, rotordynamics of real machines and modal testing.</p>
    <p>Each laboratory is learned in three steps:</p>
    <ul>
      <li><b>1 · Read:</b> the phenomenon, its equations, the assumptions of the model and where to read more.</li>
      <li><b>2 · Simulate:</b> what to watch and guided experiments. The <b>Try it</b> button sets the values for you;
      before pressing it think about what will happen, the explanation appears afterwards.</li>
      <li><b>3 · Check:</b> short questions, some answered by reading the simulator. With 70 % right
      the laboratory is marked as understood.</li>
    </ul>
    <p>The laboratory pages share the same layout: an animation or sketch, parameters that recalculate instantly,
    chips with the computed values and charts in tabs. With <b>Save reference</b> you can overlay a previous run on the next one,
    and every chart exports to PNG or CSV.</p>
    <p>You can minimise the teacher, move freely through the menu and pick it up where you left it. Your progress is saved in this browser.</p>`,
  },
  '@outro': {
    title: 'End of the course',
    body: `
    <p>You went through the 31 laboratories. Some ideas to keep going:</p>
    <ul>
      <li>Go back to the laboratories without the understood mark: the home page shows your progress by level.</li>
      <li>Repeat an experiment changing one parameter at a time, save the run and compare.</li>
      <li>Connect levels: the Jeffcott rotor of level 5 explains the balancing phase of level 8, and the FFT of level 6 explains
      why the impact test of level 9 needs an exponential window.</li>
      <li>In fault diagnosis, try to recognise the fault from the spectrum and the orbit before reading the hint chip.</li>
    </ul>
    <p>You can reopen the teacher from the <b>Learn</b> button on the top bar.</p>`,
  },

  // ===== Level 1 =====
  'nivel1/masa-resorte': {
    title: 'Simple mass-spring',
    what: 'The simplest system: a mass attached to a spring, without losses. It oscillates forever at its natural frequency.',
    equation: 'm·x″ + k·x = 0,   ωₙ = √(k/m)',
    watch: [
      'With the default values ωₙ = 5 rad/s and the period is 1.257 s.',
      'The amplitude depends only on the initial conditions: X = √(x₀² + (v₀/ωₙ)²).',
      'In the phase diagram the trajectory is a closed ellipse: energy is conserved.',
    ],
    experiments: [
      E('Quadruple the stiffness', 'ωₙ goes from 5 to 10 rad/s and the period drops to 0.628 s: frequency grows with the square root of k.'),
      E('Quadruple the mass', 'ωₙ drops to 2.5 rad/s. Mass and stiffness enter as the ratio k/m.'),
      E('Start with velocity', 'It starts at equilibrium and reaches X = v₀/ωₙ = 0.4 m. The ellipse now starts on the velocity axis.'),
    ],
  },
  'nivel1/masa-resorte-amort': {
    title: 'Mass-spring-damper',
    what: 'A viscous damper is added. The damping ratio ζ decides whether the system oscillates or creeps back to equilibrium.',
    equation: 'm·x″ + c·x′ + k·x = 0,   ζ = c / (2√(k·m))',
    watch: [
      'With c = 4 N·s/m, ζ = 0.2: it oscillates at ω_d = ωₙ√(1 − ζ²) = 4.90 rad/s and decays.',
      'Critical damping is c_cr = 2√(k·m) = 20 N·s/m.',
      'The Comparison tab overlays the under-, critically and overdamped cases.',
    ],
    experiments: [
      E('Logarithmic decrement', 'ζ = 0.1. Each peak is 0.53 times the previous one: δ = 2πζ/√(1 − ζ²) = 0.63, the practical way to measure ζ in the field.'),
      E('Critical damping', 'ζ = 1: it returns to equilibrium as fast as possible without crossing zero.'),
      E('Overdamped', 'ζ = 3: it does not oscillate either, but takes longer than the critical case. More damping is not always faster.'),
      E('Compare the cases', 'The curves for ζ < 1, ζ = 1 and ζ > 1 with the same mass, stiffness and initial conditions.'),
    ],
  },
  'nivel1/excitacion-armonica': {
    title: 'Harmonic excitation',
    what: 'A sinusoidal force acts on the damped system. The response is a transient that dies out plus a steady vibration at the force frequency.',
    equation: 'm·x″ + c·x′ + k·x = F₀·cos(ωt),   X = (F₀/k)·|H(r)|,   r = ω/ωₙ',
    watch: [
      'The default values are at resonance: ω = ωₙ = 5 rad/s.',
      'At resonance |H| = 1/(2ζ) = 5 and the phase is 90°.',
      'The FRF tab shows amplitude and phase against frequency, with the current point marked.',
    ],
    experiments: [
      E('At resonance', 'X = 1 m, five times the static deflection F₀/k = 0.2 m. The phase is at 90°.'),
      E('Well above resonance', 'r = 3, |H| = 0.125 and X ≈ 0.025 m. The phase approaches 180°: the mass moves against the force.'),
      E('Beats without damping', 'Near resonance and without damping, the response grows and shrinks every 2π/(ωₙ − ω) = 12.6 s.'),
    ],
  },
  'nivel1/excitacion-periodica': {
    title: 'Periodic excitation',
    what: 'Any periodic force is a sum of harmonics (Fourier series). Being linear, the system responds to each harmonic separately.',
    equation: 'F(t) = a₀/2 + Σ [aₙcos(nω₀t) + bₙsin(nω₀t)],   x(t) = Σ xₙ(t)',
    watch: [
      'The square wave has only odd harmonics, with amplitude 4A/(nπ).',
      'The system amplifies the harmonic closest to ωₙ and attenuates the rest.',
      'The "Dominant harmonic" chip tells which one rules the response.',
    ],
    experiments: [
      E('Square wave spectrum', 'Only 1, 3 and 5 Hz appear, each smaller: 4A/π, 4A/(3π), 4A/(5π).'),
      E('Tune to the third harmonic', 'ωₙ = 18.84 rad/s matches 3 Hz. The mass oscillates three times per force period: the dominant harmonic is 3·f.'),
      E('Sawtooth', 'All harmonics appear, even and odd, decreasing as 1/n.'),
      E('Gibbs phenomenon', 'With 50 harmonics the reconstruction hugs the wave, but next to each jump an overshoot of about 9 % of the jump remains (11.8 against 10) that does not go away by adding more terms.'),
    ],
  },
  'nivel1/respuesta-impulso': {
    title: 'Impulse response',
    what: 'The response to a blow, h(t), characterises the system. With the Duhamel integral the response to any force follows.',
    equation: 'h(t) = e^(−ζωₙt)·sin(ω_d t)/(m·ω_d),   x(t) = ∫ F(τ)·h(t − τ) dτ',
    watch: [
      'The Response tab compares Duhamel with an independent RK4 integration (orange dotted line): they must agree.',
      'For the impulse, F₀ is the impulse Î in N·s; for the step, a force in N; for the ramp, N/s.',
    ],
    experiments: [
      E('Impulse response', 'A sine that decays with ζ = 0.2. Its first peak is near Î/(m·ω_d), reduced by damping.'),
      E('Step: dynamic factor', 'The response rises to 0.305 m and settles at F₀/k = 0.2 m: a step loads 1.5 times more than the same force applied slowly.'),
      E('Step without damping', 'It oscillates between 0 and 0.4 m: the dynamic factor is exactly 2.'),
    ],
  },
  'nivel1/transmisibilidad': {
    title: 'Transmissibility',
    what: 'What fraction of a machine force reaches the base (or of the base motion reaches the machine). It is the basis of isolator design.',
    equation: 'TR = √(1 + (2ζr)²) / √((1 − r²)² + (2ζr)²)',
    watch: [
      'All curves equal 1 at r = √2: there is isolation only above that point.',
      'Below √2 damping helps; above it, damping worsens isolation.',
    ],
    experiments: [
      E('The crossing point', 'All curves pass through TR = 1 at r = 1.414, whatever ζ.'),
      E('Isolation in decibels', 'At r = 6, without damping TR = −31 dB; with ζ = 0.5 only −15 dB. A heavily damped isolator isolates worse at high frequency.'),
    ],
  },

  // ===== Level 2 =====
  'nivel2/dos-gdl-libre': {
    title: '2-DOF free vibration',
    what: 'Two masses coupled by springs. They have two natural frequencies and two mode shapes; any free motion is a mix of both.',
    equation: '[M]{x″} + [K]{x} = 0,   det([K] − ω²[M]) = 0',
    watch: [
      'With the default values ω₁ = 5 and ω₂ = 10 rad/s, with shapes {1, 2} and {1, −1}.',
      'In mode 1 the masses move together; in mode 2, in opposition.',
      'The Modes tab draws both shapes.',
    ],
    experiments: [
      E('Mode 1 only', 'With x₂ = 2·x₁ the masses start in the shape of mode 1 and oscillate together at a single frequency, 5 rad/s.'),
      E('Mode 2 only', 'With x₂ = −x₁ they oscillate in opposition, at 10 rad/s only.'),
      E('Beats: energy exchange', 'A weak coupling separates the frequencies little (10 and 10.49 rad/s). Energy passes from one mass to the other and back every 12.9 s.'),
    ],
  },
  'nivel2/dos-gdl-forzada': {
    title: '2-DOF forced vibration',
    what: 'A harmonic force on mass 1. The frequency response has two resonances and, between them, an antiresonance.',
    equation: '([K] − ω²[M] + iω[C]){X} = {F}',
    watch: [
      'The resonances are at 5 and 10 rad/s.',
      'Mass 1 hardly moves at ω = √(k₂/m₂) = 7.07 rad/s: mass 2 acts as an absorber.',
      'The "Current" point on the FRF marks the chosen frequency.',
    ],
    experiments: [
      E('Frequency response', 'Two peaks at 5 and 10 rad/s and a deep valley of mass 1 at 7.07 rad/s.'),
      E('At the antiresonance', 'Mass 1 moves about eight times less than mass 2, which oscillates against the force and cancels it.'),
      E('Second resonance', 'The masses vibrate in opposition, with the shape of mode 2.'),
    ],
  },
  'nivel2/absorsor-vibraciones': {
    title: 'Vibration absorber',
    what: 'A small mass with its spring, tuned to the troublesome frequency, stops the machine. In exchange two new resonances appear.',
    equation: 'Tuning: k₂/m₂ = ω²,   X₂ = −F₀/k₂',
    watch: [
      'The default values put the machine right at its resonance (10 rad/s) with the absorber tuned there.',
      'Without absorber the amplitude would be infinite; with it, the main mass stays still.',
      'μ = m₂/m₁ = 0.1 sets how far apart the two new resonances are.',
    ],
    experiments: [
      E('Tuned absorber', 'The |X₁| with absorber chip gives 0: in steady state the machine stands still and mass 2 oscillates with F₀/k₂ = 0.1 m against the force. Without any damping, the time chart keeps the start-up vibration forever.'),
      E('The two new resonances', 'With μ = 0.1 peaks appear at 8.57 and 11.69 rad/s. With ω = 8.6 the machine sits on the first one.'),
      E('Den Hartog optimum design', 'It sets k₂ and c₂ so that the two crests are at the same height (4.58 times the static deflection): the best compromise when the frequency varies.'),
    ],
  },

  // ===== Level 3 =====
  'nivel3/n-gdl-matricial': {
    title: 'N-DOF matrix analysis',
    what: 'A chain of N equal masses. The mass and stiffness matrices are assembled and the eigenvalue problem is solved.',
    equation: '[K]{φ} = ω²[M]{φ}',
    watch: [
      'With N = 3 and a free end: 4.45, 12.47 and 18.02 rad/s.',
      'The Matrices tab shows a diagonal [M] and a tridiagonal [K]: each mass touches only its neighbours.',
      'The frequencies never exceed 2√(k/m) = 20 rad/s.',
    ],
    experiments: [
      E('Eight masses', 'Eight frequencies between 1.85 and 19.66 rad/s, ever closer near the 20 rad/s limit.'),
      E('Fix the other end', 'The lowest rises from 1.85 to 3.47 rad/s; the highest hardly changes (19.70).'),
      E('Look at the matrices', '[K] has 2k on the diagonal except for the last mass, which has a single spring, and −k next to the diagonal.'),
    ],
  },
  'nivel3/modos-vibracion': {
    title: 'Vibration modes',
    what: 'The mode shapes of a chain fixed at one end and free at the other, and their orthogonality.',
    equation: '{φᵢ}ᵀ[M]{φⱼ} = 0  and  {φᵢ}ᵀ[K]{φⱼ} = 0  for i ≠ j',
    watch: [
      'Mode n changes sign n − 1 times along the chain (it has n − 1 nodes).',
      'The Orthogonality tab shows ΦᵀMΦ and ΦᵀKΦ: everything off the diagonal is zero.',
    ],
    experiments: [
      E('All modes', 'Mode 1 moves all to the same side; the higher ones alternate in sign.'),
      E('A high mode', 'Mode 3 of 5 masses crosses zero twice: it has two nodes.'),
      E('Orthogonality', 'The modal matrices are diagonal: each mode vibrates on its own, which is what makes modal analysis possible.'),
    ],
  },
  'nivel3/analisis-modal': {
    title: 'Modal analysis',
    what: 'The response is computed as a sum of independent modes. With few modes computation is saved; truncation measures what is lost.',
    equation: '{x} = Σ {φᵣ}·qᵣ(t),   qᵣ″ + 2ζᵣωᵣqᵣ′ + ωᵣ²qᵣ = {φᵣ}ᵀ{F}/Mᵣ',
    watch: [
      'The chips give the participation factor Γ and the effective mass of each mode: 91.4 %, 7.5 % and 1.1 %.',
      'The effective mass adds up to 100 % with all modes. In seismic analysis modes are usually included until 90 % is covered.',
    ],
    experiments: [
      E('A single mode', 'The RMS error is 14 % even though mode 1 has 91 % of the mass: it gives the overall shape and the higher modes correct the details.'),
      E('Excite mode 2 with a single mode', 'Now the force is at ω₂ = 12.47 rad/s and mode 2 is not included: the error rises to almost 100 %. Which modes can be dropped depends on the excitation frequency.'),
      E('Six masses', 'The effective mass splits 87.0, 8.9, 2.7, 1.0, 0.4 and 0.1 %: two modes already cover 96 %.'),
    ],
  },

  // ===== Level 4 =====
  'nivel4/cuerda-vibrante': {
    title: 'Vibrating string',
    what: 'A taut string between two supports, the first continuous system. It has infinitely many modes and their frequencies are integer multiples of the first.',
    equation: 'T·∂²y/∂x² = ρ·∂²y/∂t²,   c = √(T/ρ),   fₙ = n·c/(2L)',
    watch: [
      'With the default values c = 14.14 m/s and f₁ = 7.07 Hz.',
      'Where the string is plucked decides which modes appear: a mode with a node at that point is not excited.',
    ],
    experiments: [
      E('Plucked at the centre', 'Only the odd modes appear: the even ones have a node at the centre.'),
      E('Plucked near the end', 'Now the even ones appear, but modes 5, 10, 15 and 20 are missing, which have a node at x = 0.2·L. That is how the timbre of a guitar changes.'),
      E('Quadruple the tension', 'c and all frequencies double: f₁ = 14.14 Hz. That is how a string is tuned.'),
    ],
  },
  'nivel4/viga-euler': {
    title: 'Euler-Bernoulli beam',
    what: 'Bending vibration of a beam. Unlike the string, the frequencies are not integer multiples and depend strongly on the supports.',
    equation: 'EI·∂⁴w/∂x⁴ + ρA·∂²w/∂t² = 0,   ωₙ = (βₙL)²·√(EI/(ρA·L⁴))',
    watch: [
      'Simply supported: ω₁ = 69.8 rad/s and the frequencies grow as 1 : 4 : 9 : 16.',
      'The ω₂/ω₁ chip sums up how the ratio changes with the supports.',
    ],
    experiments: [
      E('Cantilever', 'ω₂/ω₁ = 6.27 and the third is 17.5 times higher. It is the case of a blade or an overhung pipe.'),
      E('Fixed-fixed', 'ω₂/ω₁ = 2.76: fixing both ends raises the first frequency more than the others.'),
      E('Quadruple EI', 'All frequencies double: ω grows with √(EI).'),
    ],
  },
  'nivel4/barra-longitudinal': {
    title: 'Longitudinal bar',
    what: 'Compression waves along a bar. The frequencies are very high because the wave speed in metal is several km/s.',
    equation: 'E·∂²u/∂x² = ρ·∂²u/∂t²,   c = √(E/ρ)',
    watch: [
      'Aluminium (E = 70 GPa, ρ = 2700 kg/m³): c = 5092 m/s.',
      'Fixed-free: fₙ = (2n − 1)·c/(4L), ratios 1 : 3 : 5 : 7.',
    ],
    experiments: [
      E('Switch to steel', 'c = 5189 m/s, almost the same as aluminium: steel is three times stiffer but also almost three times denser.'),
      E('Fixed at both ends', 'f₁ = c/(2L) = 2546 Hz and the series is 1 : 2 : 3 : 4, as in the string.'),
      E('Free-free', 'The frequencies are the same as fixed-fixed (2546 Hz), but now the ends move the most. There is also a rigid-body mode at 0 Hz that is not drawn.'),
    ],
  },

  // ===== Level 5 =====
  'nivel5/vibracion-no-lineal': {
    title: 'Nonlinear vibration',
    what: 'Three systems where superposition no longer holds: the Duffing spring, the pendulum at large angles and Coulomb dry friction.',
    equation: 'm·x″ + c·x′ + k·x + α·x³ = F₀·cos(ωt)',
    watch: [
      'The dotted line of the time chart is the equivalent linear system, for comparison.',
      'The Poincaré map takes one point per force period, after the transient: one point is a periodic response, a cloud is chaos.',
    ],
    experiments: [
      E('Periodic Duffing', 'All Poincaré points fall on the same spot: the response repeats every period.'),
      E('Chaotic Duffing', 'The points form a structured cloud: the response never repeats. Change x₀ from 0.5 to 0.6 and the time history is a different one.'),
      E('Pendulum at large amplitude', 'From 3 rad the period is 5.16 s, against 2.01 s for small angles: frequency depends on amplitude.'),
      E('Dry friction', 'The amplitude drops 2μN/k = 0.3 m every half oscillation, in a straight line and not exponentially, and the mass sticks at x = −0.1 m.'),
    ],
  },
  'nivel5/vibracion-aleatoria': {
    title: 'Random vibration',
    what: 'A stationary random force described by its power spectral density (PSD). There is no longer a single response but a statistic: the RMS value σ.',
    equation: 'S_xx(ω) = |H(ω)|²·S_FF(ω),   σ² = π·S₀/(k·c) for white noise',
    watch: [
      'With the default values σ = 0.056 m; the histogram is Gaussian and almost everything stays within ±3σ.',
      'The response concentrates near ωₙ: the system filters the noise.',
    ],
    experiments: [
      E('Histogram and 3σ', 'The theoretical Gaussian bell and the sample histogram agree.'),
      E('More damping', 'σ drops to 0.028 m: quadrupling ζ halves σ, because σ grows with 1/√ζ.'),
      E('Stiffer system', 'σ drops to 0.0198 m, as ωₙ^(−3/2).'),
      E('Another realisation', 'The signal is different but σ hardly changes: what repeats is the statistic, not the waveform.'),
    ],
  },
  'nivel5/rotor-desbalanceado': {
    title: 'Unbalanced rotor (Jeffcott)',
    what: 'A disk with unbalance on a flexible shaft. It is the basic model of machinery diagnostics: 1X amplitude and phase against speed.',
    equation: 'X = (m·e/m)·r² / √((1 − r²)² + (2ζr)²),   r = Ω/ωₙ',
    watch: [
      'The critical speed is 302 RPM. The phase passes through 90° right there.',
      'Well above the critical the rotor spins about its centre of mass and the amplitude tends to m·e/m.',
      'The Orbit tab shows the direction of precession.',
    ],
    experiments: [
      E('Below the critical', 'The phase lags the unbalance mark by 9.4°: the high spot almost coincides with the heavy spot.'),
      E('At the critical', 'The amplitude is maximum and the lag reaches 78°, approaching 90° at 302 RPM. On the polar plot it is the point farthest from the origin.'),
      E('Well above', 'Lag of 179° and an amplitude of about 5200 µm, close to m·e/m = 5000 µm: the high spot is opposite the heavy spot.'),
      E('Anisotropic supports', 'The critical splits in two (302 and 427 RPM). Between them the orbit turns against the rotor: backward precession.'),
    ],
  },

  // ===== Level 6 =====
  'nivel6/muestreo-fft': {
    title: 'Sampling, aliasing and FFT',
    what: 'A data collector digitises the signal at a sampling rate fs and computes the FFT of N samples. Here you see why a tone can appear where it is not, why a peak widens and when the amplitude read is right.',
    equation: 'Δf = fs/N &nbsp;&nbsp; f<sub>Nyquist</sub> = fs/2 &nbsp;&nbsp; f<sub>alias</sub> = |f − k·fs|',
    watch: [
      'The Δf chip: two tones closer than a few lines are not separated.',
      'The amplitude-read chip: the Hann window can read up to 1.42 dB low if the tone falls between two lines; the flat top hardly errs.',
      'Tone 2 is 40 dB weaker than tone 1: with a rectangular window the leakage of tone 1 hides it.',
    ],
    experiments: [
      E('Aliasing', 'f₁ = 900 Hz is above Nyquist (512 Hz) and appears at 124 Hz = 1024 − 900. Without an anti-alias filter the collector cannot tell it from a real 124 Hz tone.'),
      E('Tone between two lines', 'With fs = 1000 Hz, Δf = 0.977 Hz and 146 Hz falls almost half a line off. The Hann window reads 0.851 instead of 1: the −1.4 dB scalloping error.'),
      E('Leakage with a rectangular window', 'The amplitude read drops to 0.643 (−3.9 dB) and the leakage of tone 1 covers tone 2, which is 40 dB weaker and 4 lines away.'),
      E('Flat top to measure amplitude', 'The flat top reads 0.999: almost no amplitude error, at the cost of a peak 3.77 lines wide (ENBW). It is for measuring amplitude, not for separating close tones.'),
      E('Averaging against noise', 'With 16 averages the tone amplitude stays at 1.00, but the noise floor becomes smooth: averaging reduces the variation of the noise, not its level.'),
    ],
  },
  'nivel6/unidades-medicion': {
    title: 'Displacement, velocity and acceleration',
    what: 'For a sinusoidal vibration the three quantities are linked by frequency: v = 2πf·d and a = 2πf·v. That is why each sensor sees one part of the spectrum best.',
    equation: 'd = D·sin(ωt) &nbsp; v = ωD·cos(ωt) &nbsp; a = −ω²D·sin(ωt) &nbsp;&nbsp; ω = 2πf',
    watch: [
      'With constant velocity, displacement falls and acceleration rises with frequency.',
      'The conventions: displacement in peak-to-peak, velocity in RMS, acceleration in peak.',
      'Tab 3 shows the same machine spectrum read in the three quantities.',
    ],
    experiments: [
      E('Low frequency', 'With 4.5 mm/s RMS at 5 Hz the displacement is 405 µm pp and the acceleration only 0.020 g: at low frequency displacement rules and an accelerometer sees almost nothing.'),
      E('High frequency', 'The same velocity at 2000 Hz is 1.01 µm pp but 8.15 g: at high frequency acceleration is the useful quantity.'),
      E('Spectrum of a machine', 'In displacement only 1X shows; in acceleration the gear mesh frequency and its harmonics dominate. Velocity sits in between, which is why it is used for overall severity.'),
    ],
  },

  // ===== Level 7 =====
  'nivel7/fallas-rotor': {
    title: 'Rotor faults: signature in spectrum, orbit and phase',
    what: 'A motor-coupling-machine train with X-Y proximity probes at three bearings. Each fault leaves a signature: which orders appear, what the orbit looks like and how the phases relate between bearings.',
    equation: 'x(t) = Σ A<sub>n</sub>·cos(nΩt − φ<sub>n</sub>) &nbsp;&nbsp; phase: lag from the Keyphasor',
    watch: [
      'The table of 1X and 2X vectors compares the three bearings.',
      'The hint chip sums up the diagnostic rule of the chosen fault.',
      'The full spectrum separates forward precession (positive) from backward (negative).',
    ],
    experiments: [
      E('Static unbalance', '1X dominant with C1 and C2 almost in phase (8°) and a forward elliptical orbit. It is the classic signature of static unbalance.'),
      E('Couple unbalance', 'The 1X amplitude is the same but C1 and C2 are 180° out of phase: the rotor ends move in opposite directions.'),
      E('Misalignment', 'At C2 the 2X reaches 0.89 times the 1X, the orbit flattens and C2 and C3 are 180° out of phase across the coupling.'),
      E('Looseness', 'Many 1X harmonics and ½X appear, and the waveform is clipped in one direction: the loose support restrains only one side.'),
      E('Rub', 'The C1 orbit flattens towards the seal and the full spectrum shows 1X harmonics that unbalance alone does not produce.'),
    ],
  },
  'nivel7/rodamientos': {
    title: 'Rolling bearings: BPFO, BPFI and envelope',
    what: 'A race defect strikes every time a rolling element passes. The impacts excite a structural resonance; filtering around it and demodulating reveals the defect frequencies. Geometry of the 6205 bearing in the Case Western Reserve University data set.',
    equation: 'BPFO = (n/2)·f<sub>r</sub>(1 − (d/D)cos α) &nbsp; BPFI = (n/2)·f<sub>r</sub>(1 + (d/D)cos α)',
    watch: [
      'In the normal spectrum the impacts are hardly visible: the energy is at the resonance, far from BPFO.',
      'In the envelope spectrum the defect frequency and its harmonics appear.',
      'Kurtosis and crest factor rise with impacting defects.',
    ],
    experiments: [
      E('Outer race', 'The envelope shows a peak at 107.5 Hz, BPFO = 3.585 times running speed, with harmonics. Kurtosis 5.94: the signal has impacts.'),
      E('Inner race', 'The peak moves to 162.5 Hz (BPFI) and sidebands at ±1X appear, because the defect enters and leaves the load zone every revolution.'),
      E('Rolling element', 'The peak appears at 141.3 Hz, twice BSF, because the ball strikes both races every spin, with sidebands at the FTF.'),
      E('Wrong band', 'Filtering at low frequency, where 1X and not the resonance dominates, the defect can no longer be seen. The band must surround the resonance the impacts excite.'),
    ],
  },
  'nivel7/engranes': {
    title: 'Gears: gear mesh frequency and sidebands',
    what: 'A gear pair vibrates at the gear mesh frequency GMF = z₁·f₁. Wear raises its harmonics; eccentricity or a damaged tooth modulate the GMF and create sidebands spaced by the speed of the guilty shaft.',
    equation: 'GMF = z₁·f₁ = z₂·f₂ &nbsp;&nbsp; sidebands: GMF ± k·f<sub>shaft</sub>',
    watch: [
      'The sideband spacing tells which shaft has the problem.',
      'The cepstrum turns a family of sidebands into a single peak at 1/f of the shaft.',
      'Synchronous averaging on the pinion shaft shows the damaged tooth as one pulse per revolution.',
    ],
    experiments: [
      E('Broken tooth on the pinion', 'Around the 690 Hz GMF there is a wide family of sidebands spaced 30 Hz, the pinion speed: the problem is on the pinion shaft.'),
      E('Gear eccentricity', 'The sidebands are now spaced 11.3 Hz, the gear speed, and the sideband/GMF ratio rises to 0.125.'),
      E('Cepstrum', 'The sideband family becomes a peak at 33.3 ms, the pinion period (1/30 Hz).'),
      E('Healthy gears', 'The GMF and its harmonics remain with almost no sidebands (ratio 0.0014).'),
    ],
  },
  'nivel7/severidad-iso': {
    title: 'Severity per ISO 20816',
    what: 'ISO 20816-3 evaluates the broadband RMS velocity (10–1000 Hz) on the housing by zones A, B, C and D according to machine group and support type, and proposes alarms relative to the baseline of each machine.',
    equation: 'v<sub>RMS</sub> = √(v₁² + v₂² + …) &nbsp;&nbsp; alarm = baseline + 0.25·B/C limit',
    watch: [
      'The overall value combines all components as a root sum of squares, not arithmetically.',
      'The same value falls in different zones if the support is rigid or flexible.',
      'The alarm depends on the baseline, but does not exceed 1.25 times the B/C limit.',
    ],
    experiments: [
      E('Overall value', '2.5, 1.2 and 0.8 mm/s give 2.89 mm/s as a root sum of squares, not 4.5. Group 1 rigid: zone B. The alarm is at 2.92 mm/s (baseline 1.8 + 0.25 × 4.5).'),
      E('Flexible support', 'The same 2.89 mm/s is in zone A, because the limits for a flexible support are higher (3.5, 7.1 and 11 mm/s).'),
      E('Growing unbalance', 'With 1X at 6 mm/s the overall rises to 6.17 mm/s, zone C, and the alarm has been passed: a correction should be planned.'),
    ],
  },

  // ===== Level 8 =====
  'nivel8/campbell-giroscopico': {
    title: 'Gyroscopic effect and Campbell diagram',
    what: 'A disk at the end of an overhung shaft. When it spins, the gyroscopic moment stiffens the forward precession mode and softens the backward one, and the critical speeds are the crossings of the forward curves with the 1X line.',
    equation: '(k₁₁ − mω²)(k₂₂ − I<sub>d</sub>ω² + I<sub>p</sub>Ωω) − k₁₂² = 0',
    watch: [
      'The FW curves rise and the BW curves fall with speed.',
      'For a disk (Ip > Id) the second forward mode never reaches 1X.',
      'The separation margin between operation and the nearest critical.',
    ],
    experiments: [
      E('Overhung disk', 'Disk of 39.5 kg with Ip/Id = 1.97. The only forward critical is 1473 RPM; the second forward mode rises faster than 1X and never crosses it.'),
      E('Long drum', 'With a length of 0.5 m Ip/Id = 0.649 and two criticals appear, 390.5 and 2779 RPM. Operation at 3000 RPM is only 7.94 % from the second.'),
      E('Running at the critical', 'At 1500 RPM the margin drops to 1.84 %: the Bode plot shows the amplitude peak and the phase lag passing through 90° next to the operating line.'),
    ],
  },
  'nivel8/oil-whirl': {
    title: 'Oil whirl and oil whip',
    what: 'The oil inside the bearing circulates at a fraction λ of shaft speed and pushes the journal tangentially. Above the threshold a forward subsynchronous precession appears near λ·Ω (whirl); when that frequency reaches the rotor resonance it locks onto it (whip).',
    equation: 'Ω<sub>th</sub> = √(K/M)/λ &nbsp;&nbsp; whirl frequency ≈ λ·Ω',
    watch: [
      'The threshold chip and the subsynchronous component chip.',
      'In the orbit, whirl makes the Keyphasor marks move from one revolution to the next.',
      'In the cascade, the subsynchronous line follows λ·Ω and then stays at the shaft natural frequency.',
    ],
    experiments: [
      E('Below the threshold', 'At 3000 RPM, below the 3426 RPM threshold, there is only 1X: the orbit is a small ellipse and the Keyphasor mark always falls on the same spot.'),
      E('Oil whirl', 'At 5000 RPM a forward component appears at 0.469X (2344 cpm), larger than 1X, and the journal uses 71 % of the clearance.'),
      E('Oil whip', 'At 10000 RPM the subsynchronous component no longer follows λ·Ω: it stays at 4062 cpm, near the shaft natural (4271 cpm), and the journal reaches e = 0.98.'),
      E('More bearing load', 'With K₀ = 4 MN/m the threshold rises to 5222 RPM and at 5000 RPM the rotor is stable again. That is why more load or preload on the bearing moves whirl away.'),
      E('Start-up cascade', 'Below 3426 RPM there is only 1X. Then the λ·Ω line appears, grows with speed and above about 9000 RPM stays at the shaft natural frequency.'),
    ],
  },
  'nivel8/balanceo': {
    title: 'Single- and two-plane balancing',
    what: 'Field balancing with influence coefficients: measure the initial run, add a known trial weight, measure again, and the difference gives how much the rotor responds per gram. From it the weight that cancels the unbalance follows.',
    equation: 'H = (V₁ − V₀)/T &nbsp;&nbsp; W = −V₀/H &nbsp;&nbsp; two planes: W = −H⁻¹·V₀',
    watch: [
      'The balancing sheet with the runs and the influence coefficients.',
      'The trial weight effect chip: if it changes the vibration little, noise dominates.',
      'The residual at both bearings after correction.',
    ],
    experiments: [
      E('Perfect measurement', 'Without noise the correction is exactly the opposite of the hidden unbalance: 40 g ∠ 250° and 25 g ∠ 70°, and the residual is zero.'),
      E('A single plane', 'One plane lowers bearing 1 by 81.5 % but raises bearing 2 by 44.5 %: the unbalance has a couple part that a single plane does not correct.'),
      E('Very small trial weight', 'With 2 g and 10 % noise the trial weight hardly changes the vibration and the coefficients come out wrong: the residual stays the same or worse.'),
      E('Only 8 holes', 'The plane 1 correction is split between two neighbouring holes (225° and 270°). The residual drops to 4.1 and 0.47 µm pp.'),
    ],
  },
  'nivel8/torsional': {
    title: 'Torsional vibration of the train',
    what: 'Motor, coupling hub and driven machine joined by shafts that twist. Torsional modes are not seen by radial probes, but they can break couplings and shafts if they coincide with an excitation.',
    equation: '[J]{θ̈} + [K]{θ} = {T(t)} &nbsp;&nbsp; ω = √(k(J₁ + J₂)/(J₁J₂))',
    watch: [
      'The interference diagram: horizontal naturals against the 1X, 2X and 4X lines.',
      'The ±10 % bands around each natural and the operating speed.',
      'The dynamic torque at the coupling, which can be much larger than the torque that excites it.',
    ],
    experiments: [
      E('Current train', 'The first torsional natural is 2104 cpm. At 1800 RPM it is 16.9 % from 1X and far from 2X (3600 cpm): enough separation.'),
      E('Stiffer coupling', 'With k₂ = 1.9 MN·m/rad the natural rises to 3500 cpm, 2.76 % from 2X. The dynamic torque at the coupling reaches 4.17 times the exciting torque.'),
      E('Mode shapes', 'In mode 1 the motor and the machine twist against each other and the coupling, the softest part, takes the twist. Mode 2 is almost only the coupling hub.'),
    ],
  },

  // ===== Level 9 =====
  'nivel9/prueba-impacto': {
    title: 'Impact test',
    what: 'The structure is struck with an instrumented hammer and the response is measured with an accelerometer. Averaging several blows gives the frequency response function H1 and the coherence, which says how far each line can be trusted.',
    equation: 'H₁ = G<sub>fx</sub>/G<sub>ff</sub> &nbsp;&nbsp; γ² = |G<sub>fx</sub>|²/(G<sub>ff</sub>G<sub>xx</sub>)',
    watch: [
      'The force spectrum: it must be flat beyond the last mode of interest.',
      'The coherence at the peaks and its drop at the antiresonances.',
      'The amplitude error of peak 1 against the exact FRF of the model.',
    ],
    experiments: [
      E('Baseline measurement', 'Peaks at 22.38, 62.88 and 91.5 Hz against 22.4, 62.76 and 90.69 Hz exact. Amplitude error of peak 1 of −0.1 % and coherence above 0.98 at the three peaks.'),
      E('Tip too soft', 'The soft tip cuts off at 68 Hz (−10 dB) and its first zero is at 100 Hz: mode 3 (90.7 Hz) is hardly excited and its coherence drops to 0.28.'),
      E('Short record and little damping', 'With ζ = 0.5 % the response does not die out within 1 s: leakage distorts the FRF and peak 1 comes out 42 % high.'),
      E('Exponential window', 'The window forces the response to die out and removes the leakage, but adds 2.84 % damping to mode 1: the peak drops and that ζ must be subtracted from the measured one.'),
      E('Noise', 'With 8 % noise the coherence of peaks 2 and 3 drops to 0.86 and 0.68. More averages do not remove the noise, but they do show where not to trust.'),
    ],
  },
  'nivel9/amortiguamiento': {
    title: 'Damping measurement',
    what: 'Two ways to measure ζ: the logarithmic decrement of a free vibration and the half-power bandwidth of the FRF. Each has its small-ζ approximation and its sources of error.',
    equation: 'ζ = δ/√(4π² + δ²) ≈ δ/2π &nbsp;&nbsp; ζ ≈ (f₂ − f₁)/(2f<sub>p</sub>)',
    watch: [
      'The three chips of estimated ζ with their error.',
      'The half-power points on the FRF and the exact lines in green.',
      'Tab 3: the error of each approximation with perfect data.',
    ],
    experiments: [
      E('Small damping', 'With ζ = 3 % the three methods agree: decrement 3.000 %, approximation 3.002 % and half power 3.007 %.'),
      E('Large damping', 'With ζ = 25 % the exact decrement formula still works, δ/2π gives 25.8 % and half power 28.9 % (16 % error).'),
      E('Coarse resolution', 'With ζ = 0.5 % the peak is only about 0.2 lines wide: half power gives 1.63 %, a 225 % error. The decrement still gives 0.5 %.'),
      E('Noise in the last cycles', 'The last peaks are as small as the noise and the decrement over 20 cycles gives 1.78 % instead of 3 %. With few cycles the error is much smaller.'),
    ],
  },
  'nivel9/aislamiento': {
    title: 'Vibration isolation',
    what: 'Mounting a machine on springs reduces the force reaching the floor only if the operating frequency exceeds √2 times the mount natural frequency. The static deflection of the springs is enough to know that natural frequency.',
    equation: 'f<sub>n</sub> = (1/2π)√(g/δ) &nbsp;&nbsp; T = √[(1 + (2ζr)²)/((1 − r²)² + (2ζr)²)]',
    watch: [
      'The r = f/fn chip and the operating point on the transmissibility curve.',
      'The deflection needed for the desired isolation.',
      'At start-up the machine crosses the mount resonance.',
    ],
    experiments: [
      E('Very stiff mounts', 'With 0.5 mm of deflection the natural is 22.3 Hz and the machine runs at 20 Hz (r = 0.90): the mounts amplify the force 4.7 times.'),
      E('Softer mounts', 'With 20 mm the natural drops to 3.52 Hz, r = 5.67 and only 3.7 % of the force passes: 96.3 % isolation.'),
      E('Heavy damping', 'With ζ = 40 % the start-up resonance drops from T = 10 to 1.6, but in operation 14.7 % of the force passes instead of 3.7 %.'),
      E('Start-up', 'During start-up the machine passes 211 RPM, where the floor force is 10 times the unbalance force; afterwards it falls far below.'),
    ],
  },
};
