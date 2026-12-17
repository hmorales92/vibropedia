// ===== Lessons, level 2: two degrees of freedom =====

const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_2 = {
  'nivel2/dos-gdl-libre': {
    read: {
      es: `<p>Con dos masas acopladas por resortes aparecen dos ecuaciones que se influyen mutuamente. En forma matricial:</p>
        $$[M]\\{\\ddot{x}\\} + [K]\\{x\\} = \\{0\\}$$
        <p>Buscando soluciones donde ambas masas oscilan a la misma frecuencia, $\\{x\\} = \\{\\phi\\}\\cos\\omega t$, queda el problema de valores propios</p>
        $$\\det\\left([K] - \\omega^2[M]\\right) = 0,$$
        <p>con dos raíces: las <b>frecuencias naturales</b> $\\omega_1 < \\omega_2$. A cada una le corresponde una <b>forma de modo</b> $\\{\\phi\\}$, la relación fija entre
        los desplazamientos de las masas. En el primer modo suelen moverse juntas; en el segundo, en oposición.</p>
        <p>Cualquier vibración libre es una mezcla de los dos modos, con pesos que fijan las condiciones iniciales. Si se arranca exactamente con la forma de un modo,
        el sistema vibra solo en ese modo. Si los modos están muy cerca (acople débil), su suma produce pulsaciones: la energía pasa de una masa a la otra.</p>
        <p>Esta idea, frecuencias y formas propias, es la base del análisis modal de cualquier estructura o rotor.</p>`,
      en: `<p>With two masses coupled by springs there are two equations that influence each other. In matrix form:</p>
        $$[M]\\{\\ddot{x}\\} + [K]\\{x\\} = \\{0\\}$$
        <p>Looking for solutions where both masses oscillate at the same frequency, $\\{x\\} = \\{\\phi\\}\\cos\\omega t$, gives the eigenvalue problem</p>
        $$\\det\\left([K] - \\omega^2[M]\\right) = 0,$$
        <p>with two roots: the <b>natural frequencies</b> $\\omega_1 < \\omega_2$. Each has a <b>mode shape</b> $\\{\\phi\\}$, the fixed ratio between
        the displacements of the masses. In the first mode they usually move together; in the second, in opposition.</p>
        <p>Any free vibration is a mix of the two modes, weighted by the initial conditions. Start exactly in the shape of a mode
        and the system vibrates in that mode alone. If the modes are very close (weak coupling) their sum beats: energy moves from one mass to the other.</p>
        <p>This idea, natural frequencies and shapes, is the basis of modal analysis of any structure or rotor.</p>`,
    },
    assumptions: {
      es: ['Sin amortiguamiento.', 'Movimiento en una dirección; resortes lineales.'],
      en: ['No damping.', 'Motion in one direction; linear springs.'],
    },
    refs: [`${RAO}, secs. 5.1 a 5.4.`],
    quiz: [
      {
        q: { es: 'Un sistema de 2 GDL se suelta con una forma cualquiera. ¿Cuántas frecuencias tiene su vibración libre?', en: 'A 2-DOF system is released from an arbitrary shape. How many frequencies does its free vibration contain?' },
        choices: { es: ['Una, la más baja', 'Dos, las dos naturales', 'Infinitas', 'Depende de la amplitud'], en: ['One, the lowest', 'Two, both natural frequencies', 'Infinitely many', 'It depends on the amplitude'] },
        answer: 1,
        explain: { es: 'Una forma cualquiera es una mezcla de los dos modos; cada uno vibra a su frecuencia.', en: 'An arbitrary shape is a mix of both modes; each vibrates at its own frequency.' },
      },
      {
        type: 'num', sim: true, unit: 'm', answer: 0.2, tol: 0.02,
        q: { es: 'Con los valores iniciales ($x_{10} = 0.1$ m) el modo 1 es $\\{1, 2\\}$. ¿Qué $x_{20}$ hay que poner para que vibre solo el modo 1?', en: 'With the default values ($x_{10} = 0.1$ m) mode 1 is $\\{1, 2\\}$. What $x_{20}$ makes only mode 1 vibrate?' },
        explain: { es: 'Hay que arrancar con la forma del modo: $x_{20} = 2x_{10} = 0.2$ m.', en: 'Start in the mode shape: $x_{20} = 2x_{10} = 0.2$ m.' },
      },
      {
        q: { es: 'Dos masas iguales con acople muy débil muestran pulsaciones. ¿Qué fija su periodo?', en: 'Two equal masses with very weak coupling beat. What sets the beat period?' },
        choices: { es: ['La suma de las dos frecuencias', 'La diferencia entre las dos frecuencias naturales', 'Solo la masa', 'El amortiguamiento'], en: ['The sum of the two frequencies', 'The difference between the two natural frequencies', 'Only the mass', 'Damping'] },
        answer: 1,
        explain: { es: 'Periodo de la pulsación $= 2\\pi/(\\omega_2 - \\omega_1)$: cuanto más cerca, más lento el intercambio.', en: 'Beat period $= 2\\pi/(\\omega_2 - \\omega_1)$: the closer they are, the slower the exchange.' },
      },
    ],
  },

  'nivel2/dos-gdl-forzada': {
    read: {
      es: `<p>Con una fuerza armónica $F_0\\cos\\omega t$ en la masa 1, la respuesta estacionaria se obtiene resolviendo un sistema complejo:</p>
        $$\\left([K] - \\omega^2[M] + i\\omega[C]\\right)\\{X\\} = \\{F\\}$$
        <p>La función de respuesta en frecuencia tiene un pico en cada frecuencia natural y, para la masa excitada, un valle profundo entre ellos:
        la <b>antirresonancia</b>. En ella la masa 2 vibra en contra de la fuerza y la cancela; ocurre en $\\omega = \\sqrt{k_2/m_2}$, la natural de la masa 2 sola
        con su resorte.</p>
        <p>Dos lecturas útiles en campo:</p>
        <ul><li>La forma de la vibración en cada pico se parece a la forma del modo correspondiente: así se identifican modos con mediciones de operación (ODS).</li>
        <li>Las antirresonancias dependen de dónde se excita y dónde se mide; las resonancias no. Un valle en una FRF no es una propiedad global de la máquina.</li></ul>`,
      en: `<p>With a harmonic force $F_0\\cos\\omega t$ on mass 1, the steady response comes from solving a complex system:</p>
        $$\\left([K] - \\omega^2[M] + i\\omega[C]\\right)\\{X\\} = \\{F\\}$$
        <p>The frequency response function has a peak at each natural frequency and, for the driven mass, a deep valley between them:
        the <b>antiresonance</b>. There mass 2 vibrates against the force and cancels it; it happens at $\\omega = \\sqrt{k_2/m_2}$, the natural frequency of mass 2 alone
        on its spring.</p>
        <p>Two useful readings in the field:</p>
        <ul><li>The vibration shape at each peak resembles the corresponding mode shape: that is how modes are identified from operating measurements (ODS).</li>
        <li>Antiresonances depend on where you excite and where you measure; resonances do not. A valley in an FRF is not a global property of the machine.</li></ul>`,
    },
    assumptions: {
      es: ['Amortiguamiento viscoso pequeño.', 'Fuerza solo en la masa 1.'],
      en: ['Small viscous damping.', 'Force on mass 1 only.'],
    },
    refs: [`${RAO}, sec. 5.6.`],
    quiz: [
      {
        type: 'num', sim: true, unit: 'rad/s', answer: 7.07, tol: 0.02,
        q: { es: 'Con los valores iniciales ($k_2 = 50$ N/m, $m_2 = 1$ kg), ¿en qué frecuencia casi no se mueve la masa 1?', en: 'With the default values ($k_2 = 50$ N/m, $m_2 = 1$ kg), at what frequency does mass 1 hardly move?' },
        explain: { es: 'Antirresonancia en $\\sqrt{k_2/m_2} = \\sqrt{50} = 7.07$ rad/s.', en: 'Antiresonance at $\\sqrt{k_2/m_2} = \\sqrt{50} = 7.07$ rad/s.' },
      },
      {
        q: { es: 'Si se mide en otro punto de la estructura, ¿qué cambia en la FRF?', en: 'If you measure at another point of the structure, what changes in the FRF?' },
        choices: { es: ['Las frecuencias de resonancia', 'Las antirresonancias y las alturas de los picos', 'Nada', 'Solo la fase'], en: ['The resonance frequencies', 'The antiresonances and peak heights', 'Nothing', 'Only the phase'] },
        answer: 1,
        explain: { es: 'Las resonancias son globales; antirresonancias y amplitudes dependen del punto.', en: 'Resonances are global; antiresonances and amplitudes depend on the point.' },
      },
      {
        q: { es: 'En la segunda resonancia, ¿cómo se mueven las masas?', en: 'At the second resonance, how do the masses move?' },
        choices: { es: ['Juntas, en fase', 'En oposición', 'Solo la masa 2', 'Ninguna'], en: ['Together, in phase', 'In opposition', 'Only mass 2', 'Neither'] },
        answer: 1,
        explain: { es: 'Cerca de cada resonancia la respuesta toma la forma del modo: el modo 2 es $\\{1, -1\\}$.', en: 'Near each resonance the response takes the mode shape: mode 2 is $\\{1, -1\\}$.' },
      },
    ],
  },

  'nivel2/absorsor-vibraciones': {
    read: {
      es: `<p>Cuando una máquina opera en su resonancia y no se puede cambiar ni la velocidad ni la estructura, se le cuelga una masa pequeña $m_2$ con un resorte $k_2$
        sintonizado a la frecuencia molesta, $k_2/m_2 = \\omega^2$. En régimen estacionario la masa principal queda quieta y la masa auxiliar vibra con</p>
        $$X_2 = -F_0/k_2,$$
        <p>de modo que su resorte devuelve exactamente la fuerza de excitación. Es la antirresonancia del laboratorio anterior puesta a trabajar.</p>
        <p>El precio: el sistema pasa a tener dos resonancias, una a cada lado de la sintonía, separadas según la razón de masas $\\mu = m_2/m_1$.
        Si la velocidad de la máquina varía, puede caer en una de ellas. Den Hartog mostró cómo elegir sintonía y amortiguamiento para que las dos crestas
        queden a la misma altura, la mínima posible:</p>
        $$f_{opt} = \\frac{1}{1+\\mu} \\qquad \\zeta_{opt} = \\sqrt{\\frac{3\\mu}{8(1+\\mu)^3}} \\qquad \\frac{X_1}{X_{est}} = \\sqrt{1 + 2/\\mu}$$
        <p>Se usan en tuberías, pasarelas, edificios altos y, en máquinas, como amortiguadores sintonizados de torsión.</p>`,
      en: `<p>When a machine runs at its resonance and neither the speed nor the structure can change, a small mass $m_2$ is hung on it with a spring $k_2$
        tuned to the troublesome frequency, $k_2/m_2 = \\omega^2$. In steady state the main mass stands still and the auxiliary mass vibrates with</p>
        $$X_2 = -F_0/k_2,$$
        <p>so its spring returns exactly the exciting force. It is the previous lab's antiresonance put to work.</p>
        <p>The price: the system now has two resonances, one on each side of the tuning, separated according to the mass ratio $\\mu = m_2/m_1$.
        If the machine speed varies it can land on one of them. Den Hartog showed how to choose tuning and damping so the two crests
        reach the same, lowest possible, height:</p>
        $$f_{opt} = \\frac{1}{1+\\mu} \\qquad \\zeta_{opt} = \\sqrt{\\frac{3\\mu}{8(1+\\mu)^3}} \\qquad \\frac{X_1}{X_{st}} = \\sqrt{1 + 2/\\mu}$$
        <p>They are used on piping, footbridges, tall buildings and, in machines, as tuned torsional dampers.</p>`,
    },
    assumptions: {
      es: ['La máquina principal no tiene amortiguamiento propio (caso de Den Hartog).', 'Excitación de amplitud constante.'],
      en: ['The main machine has no damping of its own (Den Hartog case).', 'Constant-amplitude excitation.'],
    },
    refs: [`${RAO}, sec. 9.11.`, 'J. P. Den Hartog, <i>Mechanical Vibrations</i>, 4.ª ed., McGraw-Hill, 1956 (Dover, 1985), cap. 3.'],
    quiz: [
      {
        type: 'num', unit: 'N/m', answer: 2500, tol: 0.02,
        q: { es: 'Una máquina vibra a 50 rad/s. ¿Qué rigidez debe tener un absorsor de 1 kg sintonizado a esa frecuencia?', en: 'A machine vibrates at 50 rad/s. What stiffness must a 1 kg absorber tuned to that frequency have?' },
        explain: { es: '$k_2 = m_2\\omega^2 = 1 \\times 2500 = 2500$ N/m.', en: '$k_2 = m_2\\omega^2 = 1 \\times 2500 = 2500$ N/m.' },
      },
      {
        q: { es: '¿Cuál es el principal riesgo de un absorsor sin amortiguamiento?', en: 'What is the main risk of an undamped absorber?' },
        choices: { es: ['Que no funcione en la sintonía', 'Que la máquina caiga en una de las dos resonancias nuevas si cambia la velocidad', 'Que aumente la masa total', 'Que cambie la fase'], en: ['That it does not work at the tuning', 'That the machine lands on one of the two new resonances if the speed changes', 'That the total mass increases', 'That the phase changes'] },
        answer: 1,
        explain: { es: 'Las dos resonancias nuevas quedan a cada lado de la sintonía; con μ = 0.1 en 8.57 y 11.69 rad/s.', en: 'The two new resonances sit either side of the tuning; with μ = 0.1 at 8.57 and 11.69 rad/s.' },
      },
      {
        type: 'num', sim: true, unit: '', answer: 4.58, tol: 0.02,
        q: { es: 'Con μ = 0.1, ¿cuántas veces la deflexión estática es el pico óptimo de Den Hartog?', en: 'With μ = 0.1, how many times the static deflection is Den Hartog\'s optimum peak?' },
        explain: { es: '$\\sqrt{1 + 2/\\mu} = \\sqrt{21} = 4.58$.', en: '$\\sqrt{1 + 2/\\mu} = \\sqrt{21} = 4.58$.' },
      },
    ],
  },
};
