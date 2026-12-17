// ===== Lessons, level 1: one degree of freedom =====
// Format in js/lessons/index.js. Numbers asked with `sim: true` can be read
// from the laboratory's own chips; tests/lessons.test.mjs checks the answers
// that come from formulas.

const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_1 = {
  'nivel1/masa-resorte': {
    read: {
      es: `<p>Una masa $m$ unida a un resorte de rigidez $k$ es el modelo más simple de cualquier pieza que vibra: un álabe, un soporte, el eje entre dos cojinetes.
        Si se desplaza y se suelta, el resorte la empuja de vuelta, la masa pasa de largo por inercia y el ciclo se repite.</p>
        <p>La segunda ley de Newton da la ecuación del movimiento:</p>
        $$m\\ddot{x} + kx = 0 \\qquad \\omega_n = \\sqrt{k/m}$$
        <p>La solución es una senoide a la <b>frecuencia natural</b> $\\omega_n$ (rad/s), o $f_n = \\omega_n/2\\pi$ en Hz.
        Esa frecuencia es propiedad del sistema: no depende de cómo se lo suelte. Lo que sí depende de las condiciones iniciales es la amplitud:</p>
        $$X = \\sqrt{x_0^2 + (v_0/\\omega_n)^2}$$
        <p>Sin pérdidas la energía pasa de potencial (resorte) a cinética (masa) y vuelve, sin disminuir. Por eso en el plano de fase
        ($x$ contra $\\dot{x}$) la trayectoria es una elipse cerrada.</p>
        <p>Regla práctica de diseño: para subir una frecuencia natural se rigidiza o se aligera; como entra la raíz, hay que cuadruplicar $k$ para duplicar $\\omega_n$.</p>`,
      en: `<p>A mass $m$ on a spring of stiffness $k$ is the simplest model of anything that vibrates: a blade, a support, the shaft between two bearings.
        Displace it and let go: the spring pushes it back, the mass overshoots by inertia and the cycle repeats.</p>
        <p>Newton's second law gives the equation of motion:</p>
        $$m\\ddot{x} + kx = 0 \\qquad \\omega_n = \\sqrt{k/m}$$
        <p>The solution is a sine wave at the <b>natural frequency</b> $\\omega_n$ (rad/s), or $f_n = \\omega_n/2\\pi$ in Hz.
        That frequency belongs to the system: it does not depend on how it is released. The amplitude does depend on the initial conditions:</p>
        $$X = \\sqrt{x_0^2 + (v_0/\\omega_n)^2}$$
        <p>Without losses the energy goes from potential (spring) to kinetic (mass) and back without decreasing, so in the phase plane
        ($x$ against $\\dot{x}$) the trajectory is a closed ellipse.</p>
        <p>Design rule: to raise a natural frequency, stiffen or lighten; because of the square root you must quadruple $k$ to double $\\omega_n$.</p>`,
    },
    assumptions: {
      es: ['Resorte lineal y sin masa.', 'Sin amortiguamiento: la oscilación nunca se apaga.', 'Movimiento en una sola dirección (un grado de libertad).'],
      en: ['Linear, massless spring.', 'No damping: the oscillation never dies out.', 'Motion in one direction only (one degree of freedom).'],
    },
    refs: [`${RAO}, cap. 2 (vibración libre de 1 GDL).`],
    quiz: [
      {
        q: { es: 'Si se duplica la masa y no se cambia el resorte, la frecuencia natural…', en: 'If the mass is doubled and the spring is unchanged, the natural frequency…' },
        choices: {
          es: ['se reduce a la mitad', 'se divide entre $\\sqrt{2}$', 'no cambia', 'se duplica'],
          en: ['halves', 'is divided by $\\sqrt{2}$', 'does not change', 'doubles'],
        },
        answer: 1,
        explain: { es: '$\\omega_n = \\sqrt{k/m}$: duplicar $m$ divide $\\omega_n$ entre $\\sqrt{2}$ (baja 29 %).', en: '$\\omega_n = \\sqrt{k/m}$: doubling $m$ divides $\\omega_n$ by $\\sqrt{2}$ (29 % lower).' },
      },
      {
        q: { es: '¿De qué depende la amplitud de la vibración libre?', en: 'What does the amplitude of free vibration depend on?' },
        choices: {
          es: ['Solo de $k$', 'De las condiciones iniciales $x_0$ y $v_0$', 'Del tiempo: decrece', 'De la frecuencia natural solamente'],
          en: ['Only on $k$', 'On the initial conditions $x_0$ and $v_0$', 'On time: it decreases', 'On the natural frequency only'],
        },
        answer: 1,
        explain: { es: 'La frecuencia es del sistema; la amplitud la ponen las condiciones iniciales y, sin pérdidas, se mantiene.', en: 'The frequency belongs to the system; the initial conditions set the amplitude, which stays constant without losses.' },
      },
      {
        type: 'num', sim: true, unit: 's', answer: 0.628, tol: 0.02,
        q: { es: 'Pon $k = 200$ N/m con $m = 2$ kg. ¿Cuál es el periodo natural $T_n$?', en: 'Set $k = 200$ N/m with $m = 2$ kg. What is the natural period $T_n$?' },
        explain: { es: '$\\omega_n = \\sqrt{200/2} = 10$ rad/s y $T_n = 2\\pi/\\omega_n = 0.628$ s.', en: '$\\omega_n = \\sqrt{200/2} = 10$ rad/s and $T_n = 2\\pi/\\omega_n = 0.628$ s.' },
      },
    ],
  },

  'nivel1/masa-resorte-amort': {
    read: {
      es: `<p>Toda máquina real pierde energía: fricción interna del material, aceite en los cojinetes, uniones atornilladas. El modelo más usado es un
        amortiguador viscoso, con fuerza proporcional a la velocidad, $c\\dot{x}$:</p>
        $$m\\ddot{x} + c\\dot{x} + kx = 0 \\qquad \\zeta = \\frac{c}{2\\sqrt{km}}$$
        <p>La <b>razón de amortiguamiento</b> $\\zeta$ compara $c$ con el amortiguamiento crítico $c_{cr} = 2\\sqrt{km}$ y decide el tipo de respuesta:</p>
        <ul><li>$\\zeta < 1$ (subamortiguado): oscila a $\\omega_d = \\omega_n\\sqrt{1-\\zeta^2}$ con una envolvente $e^{-\\zeta\\omega_n t}$. Es el caso de casi todas las estructuras y rotores (ζ de 1 a 10 %).</li>
        <li>$\\zeta = 1$ (crítico): vuelve al equilibrio lo más rápido posible sin cruzar el cero.</li>
        <li>$\\zeta > 1$ (sobreamortiguado): tampoco oscila, pero tarda más.</li></ul>
        <p>En campo, ζ se mide con el <b>decremento logarítmico</b> entre dos picos sucesivos:</p>
        $$\\delta = \\ln\\frac{x_i}{x_{i+1}} = \\frac{2\\pi\\zeta}{\\sqrt{1-\\zeta^2}}$$
        <p>En rotodinámica el mismo concepto aparece como margen de amortiguamiento de un modo: API 684 usa el decremento logarítmico para juzgar la estabilidad.</p>`,
      en: `<p>Every real machine loses energy: internal friction of the material, oil in the bearings, bolted joints. The most common model is a
        viscous damper, whose force is proportional to velocity, $c\\dot{x}$:</p>
        $$m\\ddot{x} + c\\dot{x} + kx = 0 \\qquad \\zeta = \\frac{c}{2\\sqrt{km}}$$
        <p>The <b>damping ratio</b> $\\zeta$ compares $c$ with the critical damping $c_{cr} = 2\\sqrt{km}$ and decides the kind of response:</p>
        <ul><li>$\\zeta < 1$ (underdamped): oscillates at $\\omega_d = \\omega_n\\sqrt{1-\\zeta^2}$ inside an envelope $e^{-\\zeta\\omega_n t}$. Almost all structures and rotors are here (ζ from 1 to 10 %).</li>
        <li>$\\zeta = 1$ (critical): returns to rest as fast as possible without crossing zero.</li>
        <li>$\\zeta > 1$ (overdamped): does not oscillate either, but takes longer.</li></ul>
        <p>In the field ζ is measured with the <b>logarithmic decrement</b> between two successive peaks:</p>
        $$\\delta = \\ln\\frac{x_i}{x_{i+1}} = \\frac{2\\pi\\zeta}{\\sqrt{1-\\zeta^2}}$$
        <p>In rotordynamics the same idea is a mode's damping margin: API 684 uses the logarithmic decrement to judge stability.</p>`,
    },
    assumptions: {
      es: ['Amortiguamiento viscoso lineal; la fricción seca (Coulomb) está en el nivel 5.', 'Parámetros constantes en el tiempo.'],
      en: ['Linear viscous damping; dry (Coulomb) friction is in level 5.', 'Parameters constant in time.'],
    },
    refs: [`${RAO}, secs. 2.6 y 2.9.`, 'API 684, <i>Rotordynamic Tutorial</i>, 2.ª ed., 2005 (decremento logarítmico y estabilidad).'],
    quiz: [
      {
        q: { es: 'Un sistema con $\\zeta = 3$ y otro con $\\zeta = 1$ parten del mismo desplazamiento. ¿Cuál vuelve antes al equilibrio?', en: 'A system with $\\zeta = 3$ and one with $\\zeta = 1$ start from the same displacement. Which returns to rest first?' },
        choices: { es: ['El de $\\zeta = 3$, tiene más amortiguamiento', 'El de $\\zeta = 1$', 'Llegan a la vez', 'Ninguno: ambos oscilan'], en: ['The $\\zeta = 3$ one, it has more damping', 'The $\\zeta = 1$ one', 'They arrive together', 'Neither: both oscillate'] },
        answer: 1,
        explain: { es: 'El amortiguamiento crítico es el retorno más rápido sin oscilar; con más amortiguamiento la masa se arrastra hacia el equilibrio.', en: 'Critical damping is the fastest return without oscillation; with more damping the mass creeps back.' },
      },
      {
        type: 'num', sim: true, unit: 'N·s/m', answer: 20, tol: 0.02,
        q: { es: 'Con los valores iniciales ($m = 2$ kg, $k = 50$ N/m), ¿cuánto vale el amortiguamiento crítico $c_{cr}$?', en: 'With the default values ($m = 2$ kg, $k = 50$ N/m), what is the critical damping $c_{cr}$?' },
        explain: { es: '$c_{cr} = 2\\sqrt{km} = 2\\sqrt{100} = 20$ N·s/m.', en: '$c_{cr} = 2\\sqrt{km} = 2\\sqrt{100} = 20$ N·s/m.' },
      },
      {
        type: 'num', unit: '%', answer: 5.5, tol: 0.05,
        q: { es: 'En una vibración libre medida, un pico vale 10 µm y el siguiente 7.08 µm. ¿Cuánto vale ζ (en %)?', en: 'In a measured free vibration one peak is 10 µm and the next 7.08 µm. What is ζ (in %)?' },
        explain: { es: '$\\delta = \\ln(10/7.08) = 0.345$ y $\\zeta \\approx \\delta/2\\pi = 0.055$, es decir 5.5 %.', en: '$\\delta = \\ln(10/7.08) = 0.345$ and $\\zeta \\approx \\delta/2\\pi = 0.055$, that is 5.5 %.' },
      },
    ],
  },

  'nivel1/excitacion-armonica': {
    read: {
      es: `<p>Una fuerza senoidal $F_0\\cos\\omega t$ (por ejemplo el desbalance de una máquina) actúa sobre el sistema amortiguado. La respuesta tiene dos partes:
        un transitorio a $\\omega_d$ que se apaga y una vibración <b>estacionaria a la frecuencia de la fuerza</b>, con amplitud y fase fijas:</p>
        $$X = \\frac{F_0}{k}\\,|H(r)|, \\qquad |H(r)| = \\frac{1}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad r = \\frac{\\omega}{\\omega_n}$$
        $$\\tan\\phi = \\frac{2\\zeta r}{1 - r^2}$$
        <p>Tres zonas que un analista reconoce en cualquier diagrama de Bode:</p>
        <ul><li>$r \\ll 1$: manda la rigidez, $X \\approx F_0/k$ y la respuesta está en fase con la fuerza.</li>
        <li>$r = 1$: <b>resonancia</b>, $|H| = 1/(2\\zeta)$ (el factor Q) y la fase es exactamente 90°.</li>
        <li>$r \\gg 1$: manda la masa, la amplitud cae como $1/r^2$ y la fase tiende a 180°.</li></ul>
        <p>El salto de fase de 180° a través de la resonancia es la huella más confiable de una frecuencia natural: un pico de amplitud sin cambio de fase no es resonancia.</p>`,
      en: `<p>A sinusoidal force $F_0\\cos\\omega t$ (a machine's unbalance, for instance) acts on the damped system. The response has two parts:
        a transient at $\\omega_d$ that dies out and a <b>steady-state vibration at the forcing frequency</b>, with fixed amplitude and phase:</p>
        $$X = \\frac{F_0}{k}\\,|H(r)|, \\qquad |H(r)| = \\frac{1}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad r = \\frac{\\omega}{\\omega_n}$$
        $$\\tan\\phi = \\frac{2\\zeta r}{1 - r^2}$$
        <p>Three zones an analyst recognises in any Bode plot:</p>
        <ul><li>$r \\ll 1$: stiffness controls, $X \\approx F_0/k$ and the response is in phase with the force.</li>
        <li>$r = 1$: <b>resonance</b>, $|H| = 1/(2\\zeta)$ (the Q factor) and the phase is exactly 90°.</li>
        <li>$r \\gg 1$: mass controls, the amplitude falls as $1/r^2$ and the phase tends to 180°.</li></ul>
        <p>The 180° phase change through resonance is the most reliable sign of a natural frequency: an amplitude peak without a phase change is not a resonance.</p>`,
    },
    assumptions: {
      es: ['Fuerza de amplitud constante; en un rotor el desbalance crece con Ω² (nivel 5).', 'Sistema lineal: la respuesta estacionaria tiene solo la frecuencia de la fuerza.'],
      en: ['Constant force amplitude; in a rotor unbalance grows with Ω² (level 5).', 'Linear system: the steady state contains only the forcing frequency.'],
    },
    refs: [`${RAO}, secs. 3.3 a 3.5.`],
    quiz: [
      {
        q: { es: 'En la resonancia de un sistema de 1 GDL, la respuesta va retrasada respecto a la fuerza…', en: 'At the resonance of a 1-DOF system, the response lags the force by…' },
        choices: { es: ['0°', '45°', '90°', '180°'], en: ['0°', '45°', '90°', '180°'] },
        answer: 2,
        explain: { es: 'En $r = 1$ el denominador de $\\tan\\phi$ se anula: $\\phi = 90°$ para cualquier ζ.', en: 'At $r = 1$ the denominator of $\\tan\\phi$ vanishes: $\\phi = 90°$ for any ζ.' },
      },
      {
        type: 'num', unit: '', answer: 10, tol: 0.02,
        q: { es: '¿Cuánto amplifica la resonancia la deflexión estática si $\\zeta = 0.05$?', en: 'By how much does resonance amplify the static deflection if $\\zeta = 0.05$?' },
        explain: { es: '$|H(1)| = 1/(2\\zeta) = 10$.', en: '$|H(1)| = 1/(2\\zeta) = 10$.' },
      },
      {
        type: 'num', sim: true, unit: '', answer: 0.125, tol: 0.03,
        q: { es: 'Pon $\\omega = 15$ rad/s. ¿Cuánto vale $|H(r)|$?', en: 'Set $\\omega = 15$ rad/s. What is $|H(r)|$?' },
        explain: { es: '$r = 3$: $|H| = 1/\\sqrt{64 + 0.36} \\approx 0.125$. Por encima de la resonancia la amplitud cae como $1/r^2$.', en: '$r = 3$: $|H| = 1/\\sqrt{64 + 0.36} \\approx 0.125$. Above resonance the amplitude falls as $1/r^2$.' },
      },
    ],
  },

  'nivel1/excitacion-periodica': {
    read: {
      es: `<p>Muchas fuerzas se repiten sin ser senoidales: el golpe de un pistón, el paso de los álabes, un impacto por holgura una vez por vuelta.
        Fourier mostró que toda señal periódica de periodo $T$ es una suma de senoides en múltiplos de $\\omega_0 = 2\\pi/T$:</p>
        $$F(t) = \\frac{a_0}{2} + \\sum_{n=1}^{\\infty}\\left[a_n\\cos n\\omega_0 t + b_n\\sin n\\omega_0 t\\right]$$
        <p>Como el sistema es lineal, cada armónico produce su propia respuesta, $X_n = (F_n/k)|H(n\\omega_0/\\omega_n)|$, y la respuesta total es la suma.
        El sistema actúa como filtro: amplifica el armónico más cercano a $\\omega_n$ y atenúa los que están muy por encima.</p>
        <p>La forma de onda decide qué armónicos hay: la cuadrada solo tiene impares ($4A/n\\pi$), la triangular impares que caen como $1/n^2$
        y el diente de sierra todos ($\\propto 1/n$). Este es el origen de los armónicos de 1X en un espectro de máquina: una respuesta recortada
        o con impactos (holgura, roce) ya no es senoidal y reparte energía en 2X, 3X…</p>
        <p>Cerca de un salto, sumar más términos no elimina el sobrepaso de unos 9 %: es el fenómeno de Gibbs.</p>`,
      en: `<p>Many forces repeat without being sinusoidal: a piston stroke, blade passing, an impact from looseness once per turn.
        Fourier showed that any periodic signal of period $T$ is a sum of sine waves at multiples of $\\omega_0 = 2\\pi/T$:</p>
        $$F(t) = \\frac{a_0}{2} + \\sum_{n=1}^{\\infty}\\left[a_n\\cos n\\omega_0 t + b_n\\sin n\\omega_0 t\\right]$$
        <p>Since the system is linear, each harmonic produces its own response, $X_n = (F_n/k)|H(n\\omega_0/\\omega_n)|$, and the total response is the sum.
        The system acts as a filter: it amplifies the harmonic closest to $\\omega_n$ and attenuates those far above.</p>
        <p>The waveform decides which harmonics exist: the square wave has only odd ones ($4A/n\\pi$), the triangle odd ones falling as $1/n^2$
        and the sawtooth all of them ($\\propto 1/n$). This is where the 1X harmonics in a machine spectrum come from: a clipped response or one with impacts
        (looseness, rub) is no longer sinusoidal and spreads energy into 2X, 3X…</p>
        <p>Near a jump, adding terms does not remove an overshoot of about 9 %: the Gibbs phenomenon.</p>`,
    },
    assumptions: {
      es: ['Sistema lineal: los armónicos no se mezclan entre sí.', 'Se suman N armónicos; la serie real es infinita.'],
      en: ['Linear system: harmonics do not mix.', 'N harmonics are summed; the real series is infinite.'],
    },
    refs: [`${RAO}, sec. 4.2.`],
    quiz: [
      {
        q: { es: 'Una onda cuadrada de 10 Hz excita un sistema. ¿Qué frecuencias puede tener la respuesta estacionaria?', en: 'A 10 Hz square wave excites a system. Which frequencies can the steady response contain?' },
        choices: { es: ['Solo 10 Hz', '10, 20, 30, 40 Hz…', '10, 30, 50 Hz…', 'La frecuencia natural del sistema'], en: ['Only 10 Hz', '10, 20, 30, 40 Hz…', '10, 30, 50 Hz…', 'The natural frequency of the system'] },
        answer: 2,
        explain: { es: 'La onda cuadrada simétrica solo tiene armónicos impares, y un sistema lineal no crea frecuencias nuevas.', en: 'A symmetric square wave has only odd harmonics, and a linear system creates no new frequencies.' },
      },
      {
        type: 'num', unit: 'N', answer: 4.24, tol: 0.03,
        q: { es: '¿Cuál es la amplitud del tercer armónico de una onda cuadrada de amplitud $A = 10$ N?', en: 'What is the amplitude of the third harmonic of a square wave of amplitude $A = 10$ N?' },
        explain: { es: '$4A/(3\\pi) = 40/9.42 = 4.24$ N.', en: '$4A/(3\\pi) = 40/9.42 = 4.24$ N.' },
      },
      {
        q: { es: 'En el simulador pon $m = 1$ y $k = 355$. ¿Por qué domina el armónico 3·f aunque es más pequeño en la fuerza?', en: 'In the simulator set $m = 1$ and $k = 355$. Why does the 3·f harmonic dominate although it is smaller in the force?' },
        sim: true,
        choices: { es: ['Porque la onda cuadrada no tiene 1·f', 'Porque $\\omega_n$ coincide con 3·f y el sistema lo amplifica', 'Por el fenómeno de Gibbs', 'Porque el amortiguamiento elimina 1·f'], en: ['Because the square wave has no 1·f', 'Because $\\omega_n$ matches 3·f and the system amplifies it', 'Because of the Gibbs phenomenon', 'Because damping removes 1·f'] },
        answer: 1,
        explain: { es: '$\\omega_n = \\sqrt{355} = 18.8$ rad/s = 3 Hz: el tercer armónico cae en resonancia.', en: '$\\omega_n = \\sqrt{355} = 18.8$ rad/s = 3 Hz: the third harmonic is at resonance.' },
      },
    ],
  },

  'nivel1/respuesta-impulso': {
    read: {
      es: `<p>Un golpe corto de impulso $\\hat{F}$ (N·s) le da a la masa una velocidad inicial $\\hat{F}/m$ y la deja vibrar libremente. La respuesta a un impulso unitario,</p>
        $$h(t) = \\frac{1}{m\\omega_d}e^{-\\zeta\\omega_n t}\\sin\\omega_d t,$$
        <p>contiene toda la información del sistema. Una fuerza cualquiera se puede ver como una sucesión de impulsos, y sumando sus respuestas
        se obtiene la <b>integral de convolución de Duhamel</b>:</p>
        $$x(t) = \\int_0^t F(\\tau)\\,h(t-\\tau)\\,d\\tau$$
        <p>Un resultado práctico: una carga aplicada de golpe (escalón) produce hasta el <b>doble</b> de la deflexión que la misma carga aplicada lentamente
        (factor dinámico 2 sin amortiguamiento). Por eso un arranque brusco o un disparo cargan más los soportes que la operación normal.</p>
        <p>$h(t)$ y la función de respuesta en frecuencia $H(\\omega)$ son pareja de transformada de Fourier: la prueba de impacto del nivel 9 mide justamente esto.</p>`,
      en: `<p>A short blow of impulse $\\hat{F}$ (N·s) gives the mass an initial velocity $\\hat{F}/m$ and leaves it vibrating freely. The response to a unit impulse,</p>
        $$h(t) = \\frac{1}{m\\omega_d}e^{-\\zeta\\omega_n t}\\sin\\omega_d t,$$
        <p>contains all the information about the system. Any force can be seen as a train of impulses, and adding their responses
        gives <b>Duhamel's convolution integral</b>:</p>
        $$x(t) = \\int_0^t F(\\tau)\\,h(t-\\tau)\\,d\\tau$$
        <p>A practical result: a load applied suddenly (a step) produces up to <b>twice</b> the deflection of the same load applied slowly
        (dynamic factor 2 without damping). That is why an abrupt start or a trip loads the supports more than normal operation.</p>
        <p>$h(t)$ and the frequency response function $H(\\omega)$ are a Fourier transform pair: level 9's impact test measures exactly this.</p>`,
    },
    assumptions: {
      es: ['El impulso es ideal (duración cero).', 'Sistema lineal, condiciones iniciales nulas.'],
      en: ['The impulse is ideal (zero duration).', 'Linear system, zero initial conditions.'],
    },
    refs: [`${RAO}, secs. 4.5 y 4.6.`],
    quiz: [
      {
        q: { es: 'Una carga de 1000 N se aplica de golpe sobre un soporte sin amortiguamiento. La deflexión máxima equivale a una carga estática de…', en: 'A 1000 N load is applied suddenly to an undamped support. The peak deflection equals a static load of…' },
        choices: { es: ['1000 N', '1414 N', '2000 N', 'Infinita'], en: ['1000 N', '1414 N', '2000 N', 'Infinite'] },
        answer: 2,
        explain: { es: 'El escalón da $x(t) = (F_0/k)(1 - \\cos\\omega_n t)$, con máximo $2F_0/k$.', en: 'The step gives $x(t) = (F_0/k)(1 - \\cos\\omega_n t)$, peaking at $2F_0/k$.' },
      },
      {
        type: 'num', sim: true, unit: 'm', answer: 0.305, tol: 0.03,
        q: { es: 'Elige la entrada escalón con los valores iniciales ($\\zeta = 0.2$). ¿Cuál es el desplazamiento máximo?', en: 'Choose the step input with the default values ($\\zeta = 0.2$). What is the peak displacement?' },
        explain: { es: 'Con amortiguamiento el sobrepaso baja: $x_{max} = (F_0/k)(1 + e^{-\\zeta\\pi/\\sqrt{1-\\zeta^2}}) = 0.2 \\times 1.53 = 0.305$ m.', en: 'Damping reduces the overshoot: $x_{max} = (F_0/k)(1 + e^{-\\zeta\\pi/\\sqrt{1-\\zeta^2}}) = 0.2 \\times 1.53 = 0.305$ m.' },
      },
      {
        q: { es: '¿Qué relación hay entre $h(t)$ y la FRF $H(\\omega)$?', en: 'How are $h(t)$ and the FRF $H(\\omega)$ related?' },
        choices: { es: ['Ninguna', '$H$ es la derivada de $h$', 'Son pareja de transformada de Fourier', '$H(\\omega) = h(\\omega)$'], en: ['None', '$H$ is the derivative of $h$', 'They are a Fourier transform pair', '$H(\\omega) = h(\\omega)$'] },
        answer: 2,
        explain: { es: 'Por eso un golpe de martillo bien medido da la FRF completa.', en: 'That is why a well-measured hammer blow gives the whole FRF.' },
      },
    ],
  },

  'nivel1/transmisibilidad': {
    read: {
      es: `<p>Una máquina sobre resortes empuja al piso con la fuerza del resorte y del amortiguador. La <b>transmisibilidad</b> es el cociente entre la fuerza que llega al piso
        y la fuerza que genera la máquina (y, con la misma fórmula, entre el movimiento de la máquina y el de una base que vibra):</p>
        $$TR = \\sqrt{\\frac{1 + (2\\zeta r)^2}{(1-r^2)^2 + (2\\zeta r)^2}}$$
        <p>Dos hechos gobiernan todo diseño de aisladores:</p>
        <ul><li>Todas las curvas pasan por $TR = 1$ en $r = \\sqrt{2}$. Solo hay aislamiento por encima: la natural del montaje debe quedar por lo menos 1.4 veces
        por debajo de la frecuencia a aislar, en la práctica 3 a 5 veces.</li>
        <li>Por encima de $\\sqrt{2}$ el amortiguamiento empeora el aislamiento, porque el amortiguador transmite fuerza proporcional a la velocidad.
        Se necesita algo de amortiguamiento solo para pasar la resonancia en el arranque.</li></ul>
        <p>El nivel 9 aplica esto a una máquina real a partir de la deflexión estática de los resortes.</p>`,
      en: `<p>A machine on springs pushes on the floor through the spring and the damper. <b>Transmissibility</b> is the ratio of the force reaching the floor
        to the force the machine generates (and, with the same formula, of the machine's motion to that of a vibrating base):</p>
        $$TR = \\sqrt{\\frac{1 + (2\\zeta r)^2}{(1-r^2)^2 + (2\\zeta r)^2}}$$
        <p>Two facts govern every isolator design:</p>
        <ul><li>All curves go through $TR = 1$ at $r = \\sqrt{2}$. There is isolation only above it: the mount's natural frequency must be at least 1.4 times
        below the frequency to isolate, in practice 3 to 5 times.</li>
        <li>Above $\\sqrt{2}$ damping makes isolation worse, because the damper transmits a force proportional to velocity.
        Some damping is needed only to pass through resonance at start-up.</li></ul>
        <p>Level 9 applies this to a real machine starting from the springs' static deflection.</p>`,
    },
    assumptions: {
      es: ['Máquina rígida sobre un piso infinitamente rígido.', 'Movimiento solo vertical; los modos de cabeceo se ignoran.'],
      en: ['Rigid machine on an infinitely rigid floor.', 'Vertical motion only; rocking modes are ignored.'],
    },
    refs: [`${RAO}, secs. 3.6 y 9.10.`],
    quiz: [
      {
        q: { es: '¿Desde qué relación de frecuencias un montaje elástico empieza a aislar?', en: 'From which frequency ratio does an elastic mount start to isolate?' },
        choices: { es: ['$r > 1$', '$r > \\sqrt{2}$', '$r > 2$', 'Siempre aísla'], en: ['$r > 1$', '$r > \\sqrt{2}$', '$r > 2$', 'It always isolates'] },
        answer: 1,
        explain: { es: 'En $r = \\sqrt{2}$ todas las curvas valen 1; por debajo amplifican.', en: 'At $r = \\sqrt{2}$ every curve equals 1; below it they amplify.' },
      },
      {
        q: { es: 'Por encima de $r = \\sqrt{2}$, ¿qué le pasa al aislamiento si se agrega amortiguamiento?', en: 'Above $r = \\sqrt{2}$, what happens to isolation if damping is added?' },
        choices: { es: ['Mejora', 'Empeora', 'No cambia', 'Desaparece la resonancia y mejora'], en: ['Improves', 'Gets worse', 'Does not change', 'The resonance disappears and it improves'] },
        answer: 1,
        explain: { es: 'El término $(2\\zeta r)^2$ del numerador crece: el amortiguador transmite más fuerza.', en: 'The $(2\\zeta r)^2$ term in the numerator grows: the damper transmits more force.' },
      },
      {
        type: 'num', sim: true, unit: '', answer: 0.0667, tol: 0.03,
        q: { es: 'Sin amortiguamiento y con $r = 4$, ¿qué fracción de la fuerza pasa al piso?', en: 'Without damping and with $r = 4$, what fraction of the force reaches the floor?' },
        explain: { es: '$TR = 1/|1 - r^2| = 1/15 = 0.0667$: 93 % de aislamiento.', en: '$TR = 1/|1 - r^2| = 1/15 = 0.0667$: 93 % isolation.' },
      },
    ],
  },
};
