// ===== Lessons, level 7: machinery fault diagnosis =====

const BH = 'D. E. Bently y C. T. Hatch, <i>Fundamentals of Rotating Machinery Diagnostics</i>, Bently Pressurized Bearing Press, 2002';
const RANDALL = 'R. B. Randall, <i>Vibration-based Condition Monitoring</i>, Wiley, 2011';

export const LESSONS_7 = {
  'nivel7/fallas-rotor': {
    read: {
      es: `<p>Con sondas de proximidad X-Y y un Keyphasor, cada falla del rotor deja una firma en tres lugares: el <b>espectro</b> (qué órdenes aparecen),
        la <b>órbita</b> (la trayectoria del eje dentro del cojinete) y la <b>fase</b> (dónde está el punto alto respecto a la marca del eje, y cómo se relaciona entre cojinetes).</p>
        <ul><li><b>Desbalance estático:</b> 1X dominante, órbita elíptica de precesión directa, fases de los dos cojinetes casi iguales. La amplitud crece con Ω² debajo de la crítica y la fase gira al cruzarla.</li>
        <li><b>Desbalance de par:</b> 1X con los extremos del rotor desfasados unos 180°. Un solo plano de balanceo no lo corrige.</li>
        <li><b>Desalineación:</b> carga radial constante que empuja el muñón contra el cojinete; aparecen 2X y órbitas aplanadas o en forma de 8, y la fase 1X cambia cerca de 180° a través del acople. La posición del eje en el cojinete (línea central) es la confirmación más fuerte.</li>
        <li><b>Holgura:</b> muchos armónicos de 1X, a veces ½X, y forma de onda recortada hacia el lado donde el soporte no restringe. Fase errática entre mediciones.</li>
        <li><b>Roce:</b> la órbita se aplana contra el sello, aparecen armónicos y componentes inversas; un roce persistente calienta el eje y hace girar lentamente el vector 1X.</li>
        <li><b>Eje arqueado:</b> 1X presente ya a velocidad lenta (slow roll). Hay que restar ese vector antes de balancear.</li></ul>
        <p>Ninguna firma sola es prueba: el diagnóstico se apoya en la tendencia, la respuesta a la velocidad y a la carga, y en datos de proceso.</p>`,
      en: `<p>With X-Y proximity probes and a Keyphasor, each rotor fault leaves a signature in three places: the <b>spectrum</b> (which orders appear),
        the <b>orbit</b> (the shaft's path inside the bearing) and the <b>phase</b> (where the high spot is relative to the shaft mark, and how it compares between bearings).</p>
        <ul><li><b>Static unbalance:</b> dominant 1X, elliptical forward orbit, nearly equal phases at both bearings. Amplitude grows with Ω² below the critical and the phase rotates through it.</li>
        <li><b>Couple unbalance:</b> 1X with the rotor ends about 180° apart. A single balancing plane does not correct it.</li>
        <li><b>Misalignment:</b> a steady radial load pushes the journal against the bearing; 2X appears, orbits flatten or become figure-eights, and the 1X phase shifts close to 180° across the coupling. The shaft position in the bearing (centreline) is the strongest confirmation.</li>
        <li><b>Looseness:</b> many 1X harmonics, sometimes ½X, and a waveform clipped on the side where the support does not restrain. Erratic phase between readings.</li>
        <li><b>Rub:</b> the orbit flattens against the seal, harmonics and reverse components appear; a persistent rub heats the shaft and slowly turns the 1X vector.</li>
        <li><b>Bowed shaft:</b> 1X present already at slow roll. That vector must be subtracted before balancing.</li></ul>
        <p>No signature alone is proof: diagnosis rests on the trend, the response to speed and load, and process data.</p>`,
    },
    assumptions: {
      es: [
        'Las firmas son sintéticas: amplitudes y fases de cada falla son valores didácticos elegidos para que se reconozcan, no salidas de un modelo de elementos finitos.',
        'Tren de tres cojinetes con la primera crítica configurable; la amplitud y la fase 1X siguen un rotor de Jeffcott de 1 GDL.',
        'Sin la evolución térmica del roce (espiral de Newkirk) ni cambios de la línea central con la carga.',
      ],
      en: [
        'The signatures are synthetic: each fault\'s amplitudes and phases are teaching values chosen to be recognisable, not output of a finite element model.',
        'Three-bearing train with an adjustable first critical; the 1X amplitude and phase follow a 1-DOF Jeffcott rotor.',
        'Without the thermal evolution of a rub (Newkirk spiral) or centreline changes with load.',
      ],
    },
    refs: [`${BH}, caps. 6 (órbitas), 9 a 11 (desbalance), 13 (desalineación) y 15 (roce).`, 'J. S. Mitchell, <i>Introduction to Machinery Analysis and Monitoring</i>, 2.ª ed., PennWell, 1993.'],
    quiz: [
      {
        type: 'num', sim: true, unit: '°', answer: 180, tol: 0.02,
        q: { es: 'Elige desbalance de par. ¿Qué diferencia de fase 1X hay entre los cojinetes C1 y C2?', en: 'Choose couple unbalance. What 1X phase difference is there between bearings C1 and C2?' },
        explain: { es: 'Los extremos del rotor se mueven en sentidos opuestos: 180°. En desbalance estático la diferencia era 8°.', en: 'The rotor ends move in opposite directions: 180°. With static unbalance it was 8°.' },
      },
      {
        q: { es: 'Espectro con 1X, 2X, 3X… hasta 8X y ½X, forma de onda recortada de un lado y fase que cambia entre mediciones. ¿Qué falla es más probable?', en: 'Spectrum with 1X, 2X, 3X… up to 8X and ½X, waveform clipped on one side and phase changing between readings. Which fault is most likely?' },
        choices: { es: ['Desbalance', 'Holgura mecánica', 'Eje arqueado', 'Desbalance de par'], en: ['Unbalance', 'Mechanical looseness', 'Bowed shaft', 'Couple unbalance'] },
        answer: 1,
        explain: { es: 'El soporte flojo solo restringe hacia un lado: respuesta no lineal con muchos armónicos.', en: 'The loose support restrains in one direction only: a nonlinear response with many harmonics.' },
      },
      {
        q: { es: '¿Qué medición confirma mejor una desalineación con sondas de proximidad?', en: 'Which measurement best confirms misalignment with proximity probes?' },
        choices: { es: ['La amplitud 1X', 'La posición de la línea central del eje en el cojinete', 'La frecuencia de engrane', 'La curtosis'], en: ['The 1X amplitude', 'The shaft centreline position in the bearing', 'The gear mesh frequency', 'Kurtosis'] },
        answer: 1,
        explain: { es: 'La desalineación es una carga radial constante: mueve el eje a una posición anormal (alta excentricidad, ángulo de actitud raro).', en: 'Misalignment is a steady radial load: it moves the shaft to an abnormal position (high eccentricity, odd attitude angle).' },
      },
      {
        q: { es: 'Antes de balancear un rotor con 1X alto en slow roll, hay que…', en: 'Before balancing a rotor with high 1X at slow roll, you must…' },
        choices: { es: ['ignorarlo, es desbalance', 'restar el vector de slow roll (compensar el arco o el runout)', 'subir el peso de prueba', 'cambiar los cojinetes'], en: ['ignore it, it is unbalance', 'subtract the slow-roll vector (compensate bow or runout)', 'increase the trial weight', 'change the bearings'] },
        answer: 1,
        explain: { es: 'A velocidad lenta el desbalance no produce fuerza: ese 1X es arco o runout, y balancearlo dejaría el rotor peor en operación.', en: 'At slow roll unbalance produces no force: that 1X is bow or runout, and balancing it would leave the rotor worse in operation.' },
      },
    ],
  },

  'nivel7/rodamientos': {
    read: {
      es: `<p>Un defecto local en un rodamiento (una picadura en una pista) produce un golpe cada vez que pasa un elemento rodante. Las frecuencias de defecto salen de la geometría,
        con $n$ elementos de diámetro $d$, diámetro primitivo $D$, ángulo de contacto $\\alpha$ y velocidad del eje $f_r$:</p>
        $$BPFO = \\frac{n}{2}f_r\\left(1 - \\frac{d}{D}\\cos\\alpha\\right), \\qquad BPFI = \\frac{n}{2}f_r\\left(1 + \\frac{d}{D}\\cos\\alpha\\right)$$
        $$BSF = \\frac{D}{2d}f_r\\left[1 - \\left(\\frac{d}{D}\\cos\\alpha\\right)^2\\right], \\qquad FTF = \\frac{f_r}{2}\\left(1 - \\frac{d}{D}\\cos\\alpha\\right)$$
        <p>Los golpes son muy cortos y de poca energía: en el espectro directo quedan escondidos bajo la 1X y el ruido. Lo que sí hacen es excitar resonancias de la estructura
        o del sensor, en kHz. El <b>análisis de envolvente</b> filtra alrededor de esa resonancia, rectifica y demodula, y en el espectro de la envolvente aparece la tasa de golpes.</p>
        <ul><li>Pista exterior (fija): BPFO y armónicos, sin modulación.</li>
        <li>Pista interior (gira): BPFI con bandas a ±1X, porque el defecto entra y sale de la zona de carga en cada vuelta.</li>
        <li>Elemento rodante: 2×BSF (golpea las dos pistas) con bandas a la FTF.</li></ul>
        <p>Indicadores globales: la curtosis vale 3 para ruido gaussiano y sube con los impactos; el factor de cresta también, pero ambos vuelven a bajar cuando el daño se extiende.</p>`,
      en: `<p>A local defect in a rolling bearing (a spall on a race) produces an impact every time a rolling element passes. The defect frequencies follow from the geometry,
        with $n$ elements of diameter $d$, pitch diameter $D$, contact angle $\\alpha$ and shaft speed $f_r$:</p>
        $$BPFO = \\frac{n}{2}f_r\\left(1 - \\frac{d}{D}\\cos\\alpha\\right), \\qquad BPFI = \\frac{n}{2}f_r\\left(1 + \\frac{d}{D}\\cos\\alpha\\right)$$
        $$BSF = \\frac{D}{2d}f_r\\left[1 - \\left(\\frac{d}{D}\\cos\\alpha\\right)^2\\right], \\qquad FTF = \\frac{f_r}{2}\\left(1 - \\frac{d}{D}\\cos\\alpha\\right)$$
        <p>The impacts are very short and carry little energy: in the direct spectrum they hide under 1X and noise. What they do is excite structural
        or sensor resonances, in kHz. <b>Envelope analysis</b> filters around that resonance, rectifies and demodulates, and the envelope spectrum shows the impact rate.</p>
        <ul><li>Outer race (stationary): BPFO and harmonics, no modulation.</li>
        <li>Inner race (rotating): BPFI with ±1X sidebands, because the defect enters and leaves the load zone every turn.</li>
        <li>Rolling element: 2×BSF (it hits both races) with FTF sidebands.</li></ul>
        <p>Overall indicators: kurtosis is 3 for Gaussian noise and rises with impacts; so does crest factor, but both drop again as the damage spreads.</p>`,
    },
    assumptions: {
      es: [
        'Geometría del rodamiento 6205 del Case Western Reserve University Bearing Data Center (9 bolas, d = 7.94 mm, D = 39.04 mm, α = 0).',
        'Señal sintética: golpes que excitan una resonancia, con deslizamiento aleatorio de hasta 1.5 % entre golpes; amplitudes didácticas.',
        'Un solo defecto local; no simula desgaste distribuido.',
      ],
      en: [
        'Geometry of the 6205 bearing from the Case Western Reserve University Bearing Data Center (9 balls, d = 7.94 mm, D = 39.04 mm, α = 0).',
        'Synthetic signal: impacts exciting a resonance, with up to 1.5 % random slip between impacts; teaching amplitudes.',
        'A single local defect; distributed wear is not simulated.',
      ],
    },
    refs: [
      `${RANDALL}, caps. 2 y 5.`,
      'R. B. Randall y J. Antoni, «Rolling element bearing diagnostics — A tutorial», <i>Mechanical Systems and Signal Processing</i>, 25 (2011) 485–520.',
      'Case Western Reserve University Bearing Data Center, engineering.case.edu/bearingdatacenter.',
    ],
    quiz: [
      {
        type: 'num', unit: '× fᵣ', answer: 3.6, tol: 0.01,
        q: { es: 'Un rodamiento tiene 9 bolas, $d/D = 0.2$ y α = 0. ¿Cuántas veces la velocidad del eje vale la BPFO?', en: 'A bearing has 9 balls, $d/D = 0.2$ and α = 0. How many times shaft speed is BPFO?' },
        explain: { es: '$BPFO = 4.5 \\times (1 - 0.2) = 3.6$ veces $f_r$.', en: '$BPFO = 4.5 \\times (1 - 0.2) = 3.6$ times $f_r$.' },
      },
      {
        q: { es: 'En la envolvente aparece un pico con bandas laterales a ±1X. ¿Dónde está el defecto?', en: 'The envelope shows a peak with ±1X sidebands. Where is the defect?' },
        choices: { es: ['Pista exterior', 'Pista interior', 'Jaula', 'No es rodamiento'], en: ['Outer race', 'Inner race', 'Cage', 'It is not the bearing'] },
        answer: 1,
        explain: { es: 'La pista interior gira con el eje: el defecto entra y sale de la zona de carga una vez por vuelta.', en: 'The inner race turns with the shaft: the defect enters and leaves the load zone once per turn.' },
      },
      {
        type: 'num', sim: true, unit: 'Hz', answer: 162.2, tol: 0.01,
        q: { es: 'Con la velocidad inicial (1797 RPM), ¿cuánto vale la BPFI?', en: 'At the default speed (1797 RPM), what is BPFI?' },
        explain: { es: '5.415 × 29.95 Hz = 162.2 Hz.', en: '5.415 × 29.95 Hz = 162.2 Hz.' },
      },
      {
        q: { es: '¿Por qué filtrar alrededor de una resonancia antes de demodular?', en: 'Why filter around a resonance before demodulating?' },
        choices: { es: ['Para quitar la 1X y quedarse con la parte de la señal donde los golpes dominan', 'Para mejorar la resolución', 'Para evitar el aliasing', 'Porque la BPFO está en kHz'], en: ['To remove 1X and keep the part of the signal where impacts dominate', 'To improve resolution', 'To avoid aliasing', 'Because BPFO is in kHz'] },
        answer: 0,
        explain: { es: 'La BPFO está en baja frecuencia, pero allí la tapan 1X y otros componentes; la resonancia excitada por los golpes es donde la relación señal/ruido es buena.', en: 'BPFO is at low frequency, but 1X and other components mask it there; the resonance excited by the impacts is where the signal-to-noise ratio is good.' },
      },
    ],
  },

  'nivel7/engranes': {
    read: {
      es: `<p>Cada vez que un diente entra en contacto, la rigidez del engrane cambia. Eso excita una vibración a la <b>frecuencia de engrane</b>:</p>
        $$GMF = z_1 f_1 = z_2 f_2$$
        <p>Aun un engrane sano vibra a GMF y sus armónicos, por el error de transmisión. Las fallas se reconocen por cómo cambia ese patrón:</p>
        <ul><li><b>Desgaste</b> uniforme: crecen los armónicos de GMF (2×, 3×) más que la fundamental.</li>
        <li><b>Excentricidad o eje doblado</b>: modulación una vez por vuelta de esa rueda, bandas laterales GMF ± k·f del eje culpable, angostas y pocas.</li>
        <li><b>Diente roto o fisurado</b>: un golpe por vuelta del eje, familia ancha de bandas laterales y, en la forma de onda, un impulso por vuelta.</li>
        <li><b>Desalineación</b>: 2×GMF alto y bandas a 2×f.</li></ul>
        <p>La separación de las bandas dice <b>qué eje</b> tiene el problema. Cuando hay muchas bandas, el <b>cepstrum</b> (espectro del logaritmo del espectro) las junta en un pico
        en la quefrencia $1/f$ del eje. La frecuencia de diente cazador, $f_{ht} = GMF\\cdot n_a/(z_1 z_2)$, es cada cuánto vuelve a engranar el mismo par de dientes.</p>`,
      en: `<p>Every time a tooth comes into mesh, the mesh stiffness changes. That excites vibration at the <b>gear mesh frequency</b>:</p>
        $$GMF = z_1 f_1 = z_2 f_2$$
        <p>Even a healthy gear vibrates at GMF and its harmonics, because of transmission error. Faults are recognised by how that pattern changes:</p>
        <ul><li>Uniform <b>wear</b>: the GMF harmonics (2×, 3×) grow more than the fundamental.</li>
        <li><b>Eccentricity or bent shaft</b>: once-per-turn modulation of that wheel, GMF ± k·f sidebands of the guilty shaft, narrow and few.</li>
        <li><b>Broken or cracked tooth</b>: one impact per shaft turn, a wide family of sidebands and, in the waveform, one impulse per turn.</li>
        <li><b>Misalignment</b>: high 2×GMF and sidebands at 2×f.</li></ul>
        <p>The sideband spacing tells <b>which shaft</b> has the problem. When there are many sidebands, the <b>cepstrum</b> (the spectrum of the log spectrum) gathers them into one peak
        at the shaft's quefrency $1/f$. The hunting tooth frequency, $f_{ht} = GMF\\cdot n_a/(z_1 z_2)$, is how often the same pair of teeth meets again.</p>`,
    },
    assumptions: {
      es: ['Señal sintética de modulación de amplitud y fase; niveles didácticos.', 'Una sola etapa de engranes, velocidad constante.'],
      en: ['Synthetic amplitude- and phase-modulated signal; teaching levels.', 'A single gear stage, constant speed.'],
    },
    refs: [`${RANDALL}, caps. 2.2 y 4 (cepstrum).`, 'J. D. Smith, <i>Gear Noise and Vibration</i>, 2.ª ed., Marcel Dekker, 2003.'],
    quiz: [
      {
        type: 'num', unit: 'Hz', answer: 1000, tol: 0.01,
        q: { es: 'Un piñón de 20 dientes gira a 3000 RPM. ¿Cuánto vale la GMF?', en: 'A 20-tooth pinion turns at 3000 RPM. What is GMF?' },
        explain: { es: '$GMF = 20 \\times 50$ Hz = 1000 Hz.', en: '$GMF = 20 \\times 50$ Hz = 1000 Hz.' },
      },
      {
        type: 'num', sim: true, unit: 'Hz', answer: 11.31, tol: 0.01,
        q: { es: 'Elige excentricidad de la rueda. ¿Qué separación tienen las bandas laterales alrededor de la GMF?', en: 'Choose wheel eccentricity. What is the spacing of the sidebands around GMF?' },
        explain: { es: 'La velocidad de la rueda: 1800 × 23/61 RPM = 11.31 Hz.', en: 'The wheel speed: 1800 × 23/61 RPM = 11.31 Hz.' },
      },
      {
        q: { es: 'El cepstrum muestra un pico en 33.3 ms. ¿Qué significa con el piñón a 1800 RPM?', en: 'The cepstrum shows a peak at 33.3 ms. What does it mean with the pinion at 1800 RPM?' },
        choices: { es: ['Una familia de bandas separadas 30 Hz: problema en el eje del piñón', 'Un problema en la rueda', 'Desgaste uniforme', 'Ruido'], en: ['A family of sidebands spaced 30 Hz: a problem on the pinion shaft', 'A problem on the wheel', 'Uniform wear', 'Noise'] },
        answer: 0,
        explain: { es: '1/0.0333 s = 30 Hz, la velocidad del piñón.', en: '1/0.0333 s = 30 Hz, the pinion speed.' },
      },
    ],
  },

  'nivel7/severidad-iso': {
    read: {
      es: `<p>ISO 20816-3 evalúa máquinas industriales de más de 15 kW entre 120 y 30 000 r/min con la <b>velocidad RMS de banda ancha</b> (10 a 1000 Hz) medida en la carcasa de los cojinetes.
        El valor global es la suma cuadrática de todos los componentes:</p>
        $$v_{RMS} = \\sqrt{v_1^2 + v_2^2 + \\dots}$$
        <p>El resultado se compara con cuatro zonas: <b>A</b> (máquina nueva), <b>B</b> (aceptable sin restricción), <b>C</b> (operación limitada, planear la corrección)
        y <b>D</b> (riesgo de daño). Los límites dependen del grupo de máquina y del soporte:</p>
        <ul><li>Grupo 1 (más de 300 kW), rígido: 2.3 / 4.5 / 7.1 mm/s; flexible: 3.5 / 7.1 / 11 mm/s.</li>
        <li>Grupo 2 (15 a 300 kW), rígido: 1.4 / 2.8 / 4.5 mm/s; flexible: 2.3 / 4.5 / 7.1 mm/s.</li></ul>
        <p>Para la vibración relativa del eje (sondas de proximidad), la norma da límites que bajan con la velocidad, $B/C \\approx 9000/\\sqrt{n}$ µm pp con $n$ en r/min.</p>
        <p>Las alarmas se fijan respecto a la línea base de cada máquina: típicamente base + 25 % del límite B/C, sin pasar de 1.25 veces ese límite.
        El disparo suele quedar cerca de 1.25 veces el límite C/D. Un cambio brusco dentro de la zona B también merece atención aunque no pase la alarma.</p>`,
      en: `<p>ISO 20816-3 assesses industrial machines above 15 kW between 120 and 30 000 r/min with the <b>broadband RMS velocity</b> (10 to 1000 Hz) measured on the bearing housings.
        The overall value is the root-sum-square of all components:</p>
        $$v_{RMS} = \\sqrt{v_1^2 + v_2^2 + \\dots}$$
        <p>The result is compared with four zones: <b>A</b> (new machine), <b>B</b> (acceptable without restriction), <b>C</b> (limited operation, plan the correction)
        and <b>D</b> (risk of damage). The limits depend on machine group and support:</p>
        <ul><li>Group 1 (above 300 kW), rigid: 2.3 / 4.5 / 7.1 mm/s; flexible: 3.5 / 7.1 / 11 mm/s.</li>
        <li>Group 2 (15 to 300 kW), rigid: 1.4 / 2.8 / 4.5 mm/s; flexible: 2.3 / 4.5 / 7.1 mm/s.</li></ul>
        <p>For relative shaft vibration (proximity probes) the standard gives limits that fall with speed, $B/C \\approx 9000/\\sqrt{n}$ µm pp with $n$ in r/min.</p>
        <p>Alarms are set from each machine's baseline: typically baseline + 25 % of the B/C limit, not above 1.25 times that limit.
        Trip is usually near 1.25 times the C/D limit. A sudden change inside zone B also deserves attention even if it does not reach the alarm.</p>`,
    },
    assumptions: {
      es: ['Los componentes de velocidad son senoidales e independientes.', 'Límites de ISO 20816-3:2022 resumidos; la norma completa tiene más casos y notas (consúltela antes de fijar alarmas reales).'],
      en: ['The velocity components are sinusoidal and independent.', 'ISO 20816-3:2022 limits summarised; the full standard has more cases and notes (check it before setting real alarms).'],
    },
    refs: [
      'ISO 20816-3:2022, <i>Mechanical vibration — Measurement and evaluation of machine vibration — Part 3: Industrial machinery with a power rating above 15 kW and operating speeds between 120 r/min and 30 000 r/min</i>.',
      'ISO 20816-1:2016, partes generales y criterios de alarma.',
    ],
    quiz: [
      {
        type: 'num', unit: 'mm/s', answer: 5, tol: 0.01,
        q: { es: 'Una carcasa tiene 3 mm/s RMS a 1X y 4 mm/s RMS a 2X. ¿Cuál es el valor global?', en: 'A housing has 3 mm/s RMS at 1X and 4 mm/s RMS at 2X. What is the overall value?' },
        explain: { es: '$\\sqrt{9 + 16} = 5$ mm/s, no 7.', en: '$\\sqrt{9 + 16} = 5$ mm/s, not 7.' },
      },
      {
        q: { es: 'Con 2.89 mm/s, un motor del grupo 1 en soporte flexible queda en zona…', en: 'At 2.89 mm/s, a group 1 motor on a flexible support is in zone…' },
        sim: true,
        choices: { es: ['A', 'B', 'C', 'D'], en: ['A', 'B', 'C', 'D'] },
        answer: 0,
        explain: { es: 'Para soporte flexible el límite A/B es 3.5 mm/s.', en: 'For a flexible support the A/B limit is 3.5 mm/s.' },
      },
      {
        type: 'num', unit: 'mm/s', answer: 3.125, tol: 0.01,
        q: { es: 'Línea base 2.0 mm/s y límite B/C 4.5 mm/s. ¿Dónde queda la alarma con el criterio base + 25 % de B/C?', en: 'Baseline 2.0 mm/s and B/C limit 4.5 mm/s. Where is the alarm with the baseline + 25 % of B/C rule?' },
        explain: { es: '$2.0 + 0.25 \\times 4.5 = 3.125$ mm/s, por debajo de $1.25 \\times 4.5 = 5.6$.', en: '$2.0 + 0.25 \\times 4.5 = 3.125$ mm/s, below $1.25 \\times 4.5 = 5.6$.' },
      },
    ],
  },
};
