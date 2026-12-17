// ===== Lessons, level 9: modal testing and applications =====

const EWINS = 'D. J. Ewins, <i>Modal Testing: Theory, Practice and Application</i>, 2.ª ed., Research Studies Press, 2000';
const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_9 = {
  'nivel9/prueba-impacto': {
    read: {
      es: `<p>La prueba de impacto es la forma más rápida de encontrar las frecuencias naturales de una estructura, un soporte o una máquina parada:
        se golpea con un martillo instrumentado (mide la fuerza) y se mide la respuesta con un acelerómetro. Con varios golpes promediados se estiman:</p>
        $$H_1(f) = \\frac{G_{fx}}{G_{ff}}, \\qquad \\gamma^2(f) = \\frac{|G_{fx}|^2}{G_{ff}\\,G_{xx}}$$
        <p>$H_1$ es la FRF (minimiza el efecto del ruido en la respuesta) y la <b>coherencia</b> $\\gamma^2$, entre 0 y 1, dice qué fracción de la respuesta se explica por la fuerza.
        Coherencia baja en un pico es señal de alarma; en una antirresonancia es normal, porque allí casi no hay respuesta.</p>
        <p>Decisiones que cambian el resultado:</p>
        <ul><li><b>La punta:</b> un golpe de duración $\\tau$ excita bien hasta cerca de $1/\\tau$; su primer cero está en $1.5/\\tau$. Punta dura, golpe corto, banda ancha.</li>
        <li><b>La duración del registro:</b> si la respuesta no se apaga antes del final, hay fuga. La <b>ventana exponencial</b> la fuerza a apagarse, pero suma
        un amortiguamiento conocido, $\\zeta_w = 1/(\\omega_n\\tau_w)$, que hay que restar del medido.</li>
        <li><b>Dobles golpes</b> y golpes en un nodo: se descartan.</li></ul>`,
      en: `<p>The impact test is the fastest way to find the natural frequencies of a structure, a support or a stopped machine:
        strike it with an instrumented hammer (which measures force) and measure the response with an accelerometer. Averaging several blows estimates:</p>
        $$H_1(f) = \\frac{G_{fx}}{G_{ff}}, \\qquad \\gamma^2(f) = \\frac{|G_{fx}|^2}{G_{ff}\\,G_{xx}}$$
        <p>$H_1$ is the FRF (it minimises the effect of noise on the response) and the <b>coherence</b> $\\gamma^2$, between 0 and 1, says what share of the response is explained by the force.
        Low coherence at a peak is a warning; at an antiresonance it is normal, because there is hardly any response there.</p>
        <p>Choices that change the result:</p>
        <ul><li><b>The tip:</b> a blow of duration $\\tau$ excites well up to about $1/\\tau$; its first zero is at $1.5/\\tau$. Hard tip, short blow, wide band.</li>
        <li><b>Record length:</b> if the response has not died out by the end, there is leakage. The <b>exponential window</b> forces it to decay but adds
        a known damping, $\\zeta_w = 1/(\\omega_n\\tau_w)$, that must be subtracted from the measured value.</li>
        <li><b>Double hits</b> and blows at a node: discard them.</li></ul>`,
    },
    assumptions: {
      es: ['Estructura de prueba: cadena de 3 masas de 10 kg y resortes de 1 MN/m con amortiguamiento modal.', 'Golpe de forma medio seno con amplitud que varía de golpe a golpe; ruido gaussiano en los dos canales, proporcional al nivel de cada uno.', 'Muestreo a 1024 Hz sin aliasing.'],
      en: ['Test structure: chain of 3 masses of 10 kg and 1 MN/m springs with modal damping.', 'Half-sine blow whose amplitude varies from blow to blow; Gaussian noise on both channels, proportional to the level of each.', 'Sampling at 1024 Hz without aliasing.'],
    },
    refs: [`${EWINS}, caps. 3 y 4.`, 'P. Avitabile, <i>Modal Testing: A Practitioner\'s Guide</i>, Wiley, 2017.'],
    quiz: [
      {
        type: 'num', unit: 'Hz', answer: 1500, tol: 0.01,
        q: { es: 'Un golpe dura 1 ms. ¿Dónde está el primer cero de su espectro de fuerza?', en: 'A blow lasts 1 ms. Where is the first zero of its force spectrum?' },
        explain: { es: 'Para un medio seno el primer cero está en $1.5/\\tau = 1500$ Hz; la banda útil llega a algo menos.', en: 'For a half sine the first zero is at $1.5/\\tau = 1500$ Hz; the useful band ends somewhat below.' },
      },
      {
        q: { es: 'La coherencia es 0.3 en una antirresonancia y 0.99 en los picos. ¿Qué concluyes?', en: 'Coherence is 0.3 at an antiresonance and 0.99 at the peaks. What do you conclude?' },
        choices: { es: ['La medición no sirve', 'Es normal: en la antirresonancia casi no hay respuesta y domina el ruido', 'Hay un doble golpe', 'La punta es muy dura'], en: ['The measurement is useless', 'It is normal: at the antiresonance there is hardly any response and noise dominates', 'There is a double hit', 'The tip is too hard'] },
        answer: 1,
        explain: { es: 'Lo que importa es la coherencia en los picos que se quieren identificar.', en: 'What matters is the coherence at the peaks you want to identify.' },
      },
      {
        type: 'num', sim: true, unit: '%', answer: 2.84, tol: 0.03,
        q: { es: 'Con registro de 1 s, ζ = 0.5 % y la ventana exponencial activada, ¿cuánto amortiguamiento suma la ventana al modo 1?', en: 'With a 1 s record, ζ = 0.5 % and the exponential window on, how much damping does the window add to mode 1?' },
        explain: { es: '$\\zeta_w = 1/(\\omega_n\\tau_w) = 1/(2\\pi \\cdot 22.4 \\cdot 0.25) = 2.84$ %: más que el amortiguamiento real.', en: '$\\zeta_w = 1/(\\omega_n\\tau_w) = 1/(2\\pi \\cdot 22.4 \\cdot 0.25) = 2.84$ %: more than the real damping.' },
      },
    ],
  },

  'nivel9/amortiguamiento': {
    read: {
      es: `<p>El amortiguamiento es el parámetro modal más difícil de medir y el que más pesa en la amplitud en resonancia. Hay dos métodos clásicos:</p>
        <p><b>Decremento logarítmico</b>, en el tiempo, sobre una vibración libre (un golpe, un disparo, una parada):</p>
        $$\\delta = \\frac{1}{n}\\ln\\frac{x_0}{x_n}, \\qquad \\zeta = \\frac{\\delta}{\\sqrt{4\\pi^2 + \\delta^2}} \\approx \\frac{\\delta}{2\\pi}$$
        <p><b>Medio ancho de banda</b> (puntos de media potencia, −3 dB), en la FRF:</p>
        $$\\zeta \\approx \\frac{f_2 - f_1}{2 f_p}$$
        <p>Cada uno tiene su trampa:</p>
        <ul><li>La aproximación $\\delta/2\\pi$ y la fórmula de media potencia suponen ζ pequeño; con 25 % ya hay errores de 3 y 16 %.</li>
        <li>La media potencia necesita resolución: el ancho $2\\zeta f_n$ debe abarcar varias líneas, si no el pico se dibuja mal y ζ sale muy alto.</li>
        <li>El decremento sobre muchos ciclos usa picos tan pequeños que el ruido los domina.</li></ul>
        <p>En rotores, el factor de amplificación $Q \\approx 1/2\\zeta$ se lee del Bode de un arranque con el mismo método de media potencia (API 684).</p>`,
      en: `<p>Damping is the hardest modal parameter to measure and the one that most affects the amplitude at resonance. There are two classic methods:</p>
        <p><b>Logarithmic decrement</b>, in time, on a free vibration (a blow, a trip, a coast-down):</p>
        $$\\delta = \\frac{1}{n}\\ln\\frac{x_0}{x_n}, \\qquad \\zeta = \\frac{\\delta}{\\sqrt{4\\pi^2 + \\delta^2}} \\approx \\frac{\\delta}{2\\pi}$$
        <p><b>Half-power bandwidth</b> (−3 dB points), on the FRF:</p>
        $$\\zeta \\approx \\frac{f_2 - f_1}{2 f_p}$$
        <p>Each has its trap:</p>
        <ul><li>The $\\delta/2\\pi$ approximation and the half-power formula assume small ζ; at 25 % the errors are already 3 and 16 %.</li>
        <li>Half power needs resolution: the width $2\\zeta f_n$ must span several lines, otherwise the peak is poorly drawn and ζ comes out far too high.</li>
        <li>A decrement over many cycles uses peaks so small that noise dominates them.</li></ul>
        <p>On rotors, the amplification factor $Q \\approx 1/2\\zeta$ is read from a start-up Bode plot with the same half-power method (API 684).</p>`,
    },
    assumptions: {
      es: ['Sistema de 1 GDL con amortiguamiento viscoso.', 'La FRF se muestrea con la resolución elegida y el pico se interpola linealmente entre líneas.', 'Ruido gaussiano sumado a la vibración libre.'],
      en: ['1-DOF system with viscous damping.', 'The FRF is sampled at the chosen resolution and the peak is interpolated linearly between lines.', 'Gaussian noise added to the free vibration.'],
    },
    refs: [`${RAO}, secs. 2.6 y 3.4.`, `${EWINS}, sec. 4.3.`, 'API 684, 2.ª ed., 2005, sec. 1.4 (factor de amplificación).'],
    quiz: [
      {
        type: 'num', unit: '%', answer: 3.0, tol: 0.02,
        q: { es: 'Un pico vale 10 µm y cinco ciclos después 3.9 µm. ¿Cuánto vale ζ (en %)?', en: 'A peak is 10 µm and five cycles later 3.9 µm. What is ζ (in %)?' },
        explain: { es: '$\\delta = \\ln(10/3.9)/5 = 0.188$ y $\\zeta = 0.188/2\\pi = 3.0$ %.', en: '$\\delta = \\ln(10/3.9)/5 = 0.188$ and $\\zeta = 0.188/2\\pi = 3.0$ %.' },
      },
      {
        type: 'num', unit: '%', answer: 2, tol: 0.01,
        q: { es: 'Una FRF tiene el pico en 100 Hz y los puntos de −3 dB en 98 y 102 Hz. ¿Cuánto vale ζ (en %)?', en: 'An FRF peaks at 100 Hz with −3 dB points at 98 and 102 Hz. What is ζ (in %)?' },
        explain: { es: '$\\zeta = (102 - 98)/(2 \\cdot 100) = 0.02$.', en: '$\\zeta = (102 - 98)/(2 \\cdot 100) = 0.02$.' },
      },
      {
        type: 'num', sim: true, unit: '%', answer: 28.9, tol: 0.02,
        q: { es: 'Pon ζ = 25 %. ¿Cuánto da el método de media potencia?', en: 'Set ζ = 25 %. What does the half-power method give?' },
        explain: { es: '28.9 %: la fórmula de media potencia solo vale para ζ pequeño.', en: '28.9 %: the half-power formula is valid only for small ζ.' },
      },
    ],
  },

  'nivel9/aislamiento': {
    read: {
      es: `<p>Para aislar una máquina se monta sobre resortes de modo que su frecuencia natural quede muy por debajo de la de operación. La deflexión estática $\\delta$ de los resortes
        bajo el peso de la máquina basta para conocerla, sin saber la masa ni la rigidez:</p>
        $$f_n = \\frac{1}{2\\pi}\\sqrt{\\frac{g}{\\delta}}, \\qquad T = \\sqrt{\\frac{1 + (2\\zeta r)^2}{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad r = \\frac{f}{f_n}$$
        <p>Regla rápida: 25 mm de deflexión dan unos 3.2 Hz; 2.5 mm, unos 10 Hz. La eficiencia de aislamiento es $1 - T$.</p>
        <p>Compromisos del diseño:</p>
        <ul><li>Resortes más blandos aíslan mejor pero dejan la máquina más móvil y la deflexión estática crece con el cuadrado de la relación deseada.</li>
        <li>En el arranque la máquina pasa por la resonancia del montaje; algo de amortiguamiento limita ese pico, pero en operación empeora el aislamiento.</li>
        <li>Si los soportes resultan más rígidos de lo previsto ($r < \\sqrt{2}$), el montaje <b>amplifica</b> la fuerza al piso.</li></ul>`,
      en: `<p>To isolate a machine it is mounted on springs so that its natural frequency is well below the operating frequency. The springs' static deflection $\\delta$
        under the machine's weight is enough to know it, without knowing mass or stiffness:</p>
        $$f_n = \\frac{1}{2\\pi}\\sqrt{\\frac{g}{\\delta}}, \\qquad T = \\sqrt{\\frac{1 + (2\\zeta r)^2}{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad r = \\frac{f}{f_n}$$
        <p>Quick rule: 25 mm of deflection gives about 3.2 Hz; 2.5 mm, about 10 Hz. Isolation efficiency is $1 - T$.</p>
        <p>Design trade-offs:</p>
        <ul><li>Softer springs isolate better but leave the machine more mobile, and the static deflection grows with the square of the target ratio.</li>
        <li>At start-up the machine passes through the mount resonance; some damping limits that peak, but worsens isolation in operation.</li>
        <li>If the supports turn out stiffer than planned ($r < \\sqrt{2}$), the mount <b>amplifies</b> the force on the floor.</li></ul>`,
    },
    assumptions: {
      es: ['Máquina rígida, solo movimiento vertical (sin cabeceo).', 'Piso infinitamente rígido; resortes lineales.', 'Fuerza de desbalance $m e\\Omega^2$ a la velocidad de operación.'],
      en: ['Rigid machine, vertical motion only (no rocking).', 'Infinitely rigid floor; linear springs.', 'Unbalance force $m e\\Omega^2$ at the operating speed.'],
    },
    refs: [`${RAO}, sec. 9.10.`, 'C. M. Harris y A. G. Piersol, <i>Harris\' Shock and Vibration Handbook</i>, 5.ª ed., McGraw-Hill, 2002, cap. 30.'],
    quiz: [
      {
        type: 'num', unit: 'Hz', answer: 3.15, tol: 0.02,
        q: { es: 'Unos resortes se comprimen 25 mm bajo el peso de la máquina. ¿Cuál es la frecuencia natural del montaje?', en: 'Some springs compress 25 mm under the machine\'s weight. What is the mount\'s natural frequency?' },
        explain: { es: '$f_n = \\sqrt{9.81/0.025}/2\\pi = 3.15$ Hz.', en: '$f_n = \\sqrt{9.81/0.025}/2\\pi = 3.15$ Hz.' },
      },
      {
        type: 'num', unit: 'mm', answer: 6.83, tol: 0.02,
        q: { es: 'Una máquina gira a 1200 RPM. ¿Qué deflexión estática necesitan los resortes para 90 % de aislamiento sin amortiguamiento?', en: 'A machine runs at 1200 RPM. What static deflection do the springs need for 90 % isolation without damping?' },
        explain: { es: '$T = 0.1$ pide $r^2 = 11$: $f_n = 20/\\sqrt{11} = 6.03$ Hz y $\\delta = g/(2\\pi f_n)^2 = 6.83$ mm.', en: '$T = 0.1$ needs $r^2 = 11$: $f_n = 20/\\sqrt{11} = 6.03$ Hz and $\\delta = g/(2\\pi f_n)^2 = 6.83$ mm.' },
      },
      {
        type: 'num', sim: true, unit: '%', answer: 96.3, tol: 0.01,
        q: { es: 'Pon 20 mm de deflexión con los demás valores iniciales. ¿Qué eficiencia de aislamiento se logra?', en: 'Set 20 mm of deflection with the other default values. What isolation efficiency is achieved?' },
        explain: { es: '$f_n = 3.52$ Hz, $r = 5.67$ y $T = 0.037$: 96.3 %.', en: '$f_n = 3.52$ Hz, $r = 5.67$ and $T = 0.037$: 96.3 %.' },
      },
    ],
  },
};
