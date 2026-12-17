// ===== Lessons, level 6: signals and measurement =====

const RANDALL = 'R. B. Randall, <i>Vibration-based Condition Monitoring</i>, Wiley, 2011';

export const LESSONS_6 = {
  'nivel6/muestreo-fft': {
    read: {
      es: `<p>Todo colector de datos hace lo mismo: toma $N$ muestras a una frecuencia $f_s$ durante un tiempo $T = N/f_s$ y calcula la FFT. Tres números lo gobiernan:</p>
        $$\\Delta f = \\frac{f_s}{N} = \\frac{1}{T}, \\qquad f_{Nyq} = \\frac{f_s}{2}, \\qquad f_{alias} = |f - k f_s|$$
        <p><b>Aliasing.</b> Un tono por encima de $f_s/2$ no desaparece: aparece reflejado en una frecuencia falsa, indistinguible de un tono real.
        Por eso los colectores tienen un filtro antialias analógico antes del convertidor y muestrean a 2.56 veces la frecuencia máxima.</p>
        <p><b>Fuga y ventanas.</b> La FFT supone que el registro se repite. Si el tono no cabe un número entero de ciclos, el corte crea un salto y la energía se reparte
        en líneas vecinas (fuga). Una ventana suaviza los bordes:</p>
        <ul><li>Rectangular: pico más angosto, pero fuga enorme y hasta 3.9 dB de error de amplitud.</li>
        <li>Hann: el compromiso de uso general (máximo 1.4 dB de error, ENBW 1.5 líneas).</li>
        <li>Flat top: casi sin error de amplitud (menos de 0.1 dB), pico ancho. Para calibrar y medir amplitudes.</li></ul>
        <p><b>Promedios.</b> Promediar espectros no baja el nivel del ruido, solo su variación: el piso se vuelve liso y los tonos débiles se distinguen mejor.</p>`,
      en: `<p>Every data collector does the same: it takes $N$ samples at a rate $f_s$ over a time $T = N/f_s$ and computes the FFT. Three numbers govern it:</p>
        $$\\Delta f = \\frac{f_s}{N} = \\frac{1}{T}, \\qquad f_{Nyq} = \\frac{f_s}{2}, \\qquad f_{alias} = |f - k f_s|$$
        <p><b>Aliasing.</b> A tone above $f_s/2$ does not disappear: it shows up mirrored at a false frequency, indistinguishable from a real tone.
        That is why collectors have an analogue anti-alias filter before the converter and sample at 2.56 times the maximum frequency.</p>
        <p><b>Leakage and windows.</b> The FFT assumes the record repeats. If the tone does not fit a whole number of cycles, the cut creates a jump and the energy spreads
        into neighbouring lines (leakage). A window smooths the edges:</p>
        <ul><li>Rectangular: narrowest peak, but huge leakage and up to 3.9 dB amplitude error.</li>
        <li>Hann: the general-purpose compromise (at most 1.4 dB error, ENBW 1.5 lines).</li>
        <li>Flat top: almost no amplitude error (under 0.1 dB), wide peak. For calibration and amplitude readings.</li></ul>
        <p><b>Averaging.</b> Averaging spectra does not lower the noise level, only its variance: the floor becomes smooth and weak tones stand out.</p>`,
    },
    assumptions: {
      es: ['Señal estacionaria: dos tonos y ruido blanco.', 'Sin filtro antialias, para que el aliasing se vea.', 'Amplitud de pico normalizada a 1 para el tono 1.'],
      en: ['Stationary signal: two tones and white noise.', 'No anti-alias filter, so aliasing can be seen.', 'Peak amplitude normalised to 1 for tone 1.'],
    },
    refs: [
      `${RANDALL}, cap. 3.`,
      'G. Heinzel, A. Rüdiger y R. Schilling, <i>Spectrum and spectral density estimation by the DFT</i>, Max-Planck-Institut, 2002 (tablas de ventanas).',
    ],
    quiz: [
      {
        type: 'num', unit: 'Hz', answer: 0.5, tol: 0.01,
        q: { es: 'Se toman 2048 muestras a 1024 Hz. ¿Cuál es la resolución Δf?', en: '2048 samples are taken at 1024 Hz. What is the resolution Δf?' },
        explain: { es: '$\\Delta f = f_s/N = 1024/2048 = 0.5$ Hz, o $1/T$ con $T = 2$ s.', en: '$\\Delta f = f_s/N = 1024/2048 = 0.5$ Hz, or $1/T$ with $T = 2$ s.' },
      },
      {
        type: 'num', sim: true, unit: 'Hz', answer: 124, tol: 0.01,
        q: { es: 'Con $f_s = 1024$ Hz pon $f_1 = 900$ Hz. ¿Dónde aparece el tono en el espectro?', en: 'With $f_s = 1024$ Hz set $f_1 = 900$ Hz. Where does the tone appear in the spectrum?' },
        explain: { es: '$|900 - 1024| = 124$ Hz: un alias que nadie puede distinguir de un tono real.', en: '$|900 - 1024| = 124$ Hz: an alias nobody can tell from a real tone.' },
      },
      {
        q: { es: 'Quieres leer la amplitud exacta de un tono aislado. ¿Qué ventana usas?', en: 'You want the exact amplitude of an isolated tone. Which window do you use?' },
        choices: { es: ['Rectangular', 'Hann', 'Flat top', 'Ninguna, más promedios'], en: ['Rectangular', 'Hann', 'Flat top', 'None, more averages'] },
        answer: 2,
        explain: { es: 'La flat top tiene el lóbulo principal plano: el error de festoneo es menor a 0.1 dB.', en: 'The flat top has a flat main lobe: the scalloping error is under 0.1 dB.' },
      },
      {
        q: { es: '¿Qué hace promediar 16 espectros con ruido?', en: 'What does averaging 16 noisy spectra do?' },
        choices: { es: ['Baja el nivel del ruido 16 veces', 'Reduce la variación del piso de ruido sin bajar su nivel', 'Mejora la resolución', 'Elimina el aliasing'], en: ['Lowers the noise level 16 times', 'Reduces the variance of the noise floor without lowering its level', 'Improves resolution', 'Removes aliasing'] },
        answer: 1,
        explain: { es: 'El promedio de potencia converge al nivel medio del ruido; lo que baja es la dispersión.', en: 'The power average converges to the mean noise level; what drops is the scatter.' },
      },
    ],
  },

  'nivel6/unidades-medicion': {
    read: {
      es: `<p>Para una vibración senoidal de frecuencia $f$, desplazamiento, velocidad y aceleración son la misma vibración vista de tres maneras:</p>
        $$v = 2\\pi f\\,d, \\qquad a = 2\\pi f\\,v = (2\\pi f)^2 d$$
        <p>La misma severidad en velocidad es mucho desplazamiento a baja frecuencia y mucha aceleración a alta frecuencia. Por eso:</p>
        <ul><li><b>Desplazamiento</b> (sondas de proximidad, µm pico a pico): movimiento relativo eje-cojinete y fenómenos de baja frecuencia (1X, whirl, holguras).</li>
        <li><b>Velocidad</b> (mm/s RMS): espectro más plano entre 10 y 1000 Hz, proporcional a la energía; es la base de la severidad ISO 20816.</li>
        <li><b>Aceleración</b> (g o m/s²): alta frecuencia, rodamientos y engranes.</li></ul>
        <p>Atención a las convenciones de amplitud: pico a pico (pp) en desplazamiento, RMS en velocidad y pico (pk) en aceleración son las usuales en el sistema SI;
        en sistema imperial se usa mil pp, in/s pk y g pk. Para una senoide, pk = √2·RMS y pp = 2·pk. Confundirlas es un error de 41 % o de 100 %.</p>`,
      en: `<p>For a sinusoidal vibration of frequency $f$, displacement, velocity and acceleration are the same vibration seen three ways:</p>
        $$v = 2\\pi f\\,d, \\qquad a = 2\\pi f\\,v = (2\\pi f)^2 d$$
        <p>The same velocity severity is a lot of displacement at low frequency and a lot of acceleration at high frequency. Hence:</p>
        <ul><li><b>Displacement</b> (proximity probes, µm peak-to-peak): shaft-to-bearing relative motion and low-frequency phenomena (1X, whirl, looseness).</li>
        <li><b>Velocity</b> (mm/s RMS): flattest spectrum between 10 and 1000 Hz, proportional to energy; the basis of ISO 20816 severity.</li>
        <li><b>Acceleration</b> (g or m/s²): high frequency, bearings and gears.</li></ul>
        <p>Watch the amplitude conventions: peak-to-peak (pp) for displacement, RMS for velocity and peak (pk) for acceleration are usual in SI;
        imperial practice uses mil pp, in/s pk and g pk. For a sine, pk = √2·RMS and pp = 2·pk. Mixing them up is a 41 % or 100 % error.</p>`,
    },
    assumptions: {
      es: ['Vibración senoidal pura: las relaciones pk/RMS no valen para señales con impactos.', 'El espectro de máquina es ilustrativo (valores didácticos).'],
      en: ['Pure sinusoidal vibration: the pk/RMS ratios do not hold for impulsive signals.', 'The machine spectrum is illustrative (teaching values).'],
    },
    refs: [`${RANDALL}, cap. 1.`, 'ISO 20816-1:2016, <i>Mechanical vibration — Measurement and evaluation of machine vibration — Part 1: General guidelines</i>.'],
    quiz: [
      {
        type: 'num', unit: 'µm pp', answer: 31.8, tol: 0.02,
        q: { es: 'Una vibración de 10 mm/s pico a 100 Hz, ¿cuántos µm pico a pico de desplazamiento son?', en: 'A vibration of 10 mm/s peak at 100 Hz: how many µm peak-to-peak of displacement is it?' },
        explain: { es: '$d_{pk} = v/2\\pi f = 10/628 = 0.0159$ mm; pp = 31.8 µm.', en: '$d_{pk} = v/2\\pi f = 10/628 = 0.0159$ mm; pp = 31.8 µm.' },
      },
      {
        q: { es: 'Para detectar un defecto de rodamiento que excita 3 kHz, ¿qué magnitud conviene?', en: 'To detect a bearing defect exciting 3 kHz, which quantity is best?' },
        choices: { es: ['Desplazamiento', 'Velocidad', 'Aceleración', 'Da igual'], en: ['Displacement', 'Velocity', 'Acceleration', 'It does not matter'] },
        answer: 2,
        explain: { es: 'A alta frecuencia el desplazamiento es diminuto y la aceleración grande.', en: 'At high frequency displacement is tiny and acceleration large.' },
      },
      {
        type: 'num', sim: true, unit: 'µm pp', answer: 405, tol: 0.02,
        q: { es: 'Con 4.5 mm/s RMS, baja la frecuencia a 5 Hz. ¿Cuánto desplazamiento pico a pico es?', en: 'With 4.5 mm/s RMS, lower the frequency to 5 Hz. How much peak-to-peak displacement is it?' },
        explain: { es: '$v_{pk} = 6.36$ mm/s; $d_{pp} = 2 \\times 6.36/(2\\pi \\cdot 5) = 0.405$ mm.', en: '$v_{pk} = 6.36$ mm/s; $d_{pp} = 2 \\times 6.36/(2\\pi \\cdot 5) = 0.405$ mm.' },
      },
    ],
  },
};
