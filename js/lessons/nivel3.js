// ===== Lessons, level 3: N degrees of freedom =====

const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_3 = {
  'nivel3/n-gdl-matricial': {
    read: {
      es: `<p>Un modelo de elementos finitos de un rotor o de una estructura no es más que muchas masas unidas por resortes. Para una cadena de N masas,
        la matriz de masa es diagonal y la de rigidez es <b>tridiagonal</b>: cada masa solo está conectada con sus vecinas.</p>
        $$[K]\\{\\phi\\} = \\omega^2[M]\\{\\phi\\}$$
        <p>Este problema de valores propios da N frecuencias naturales y N formas de modo. El simulador lo resuelve con el método de Jacobi,
        el mismo principio que usan los programas comerciales para modelos pequeños.</p>
        <p>Dos observaciones sobre la cadena de masas iguales $m$ y resortes iguales $k$:</p>
        <ul><li>Ninguna frecuencia supera $2\\sqrt{k/m}$: es el límite en que masas vecinas se mueven en oposición total.</li>
        <li>Las condiciones de borde cambian sobre todo las frecuencias bajas. Fijar el extremo libre sube mucho la primera y casi nada la última.</li></ul>
        <p>Cuantas más masas, más se parece la cadena a una barra continua (nivel 4).</p>`,
      en: `<p>A finite element model of a rotor or a structure is just many masses connected by springs. For a chain of N masses
        the mass matrix is diagonal and the stiffness matrix is <b>tridiagonal</b>: each mass connects only to its neighbours.</p>
        $$[K]\\{\\phi\\} = \\omega^2[M]\\{\\phi\\}$$
        <p>This eigenvalue problem gives N natural frequencies and N mode shapes. The simulator solves it with the Jacobi method,
        the same principle commercial programs use for small models.</p>
        <p>Two observations about a chain of equal masses $m$ and equal springs $k$:</p>
        <ul><li>No frequency exceeds $2\\sqrt{k/m}$: the limit where neighbouring masses move in full opposition.</li>
        <li>Boundary conditions mainly change the low frequencies. Fixing the free end raises the first one a lot and the last one hardly at all.</li></ul>
        <p>The more masses, the more the chain resembles a continuous bar (level 4).</p>`,
    },
    assumptions: {
      es: ['Masas puntuales y resortes sin masa.', 'Sin amortiguamiento.'],
      en: ['Point masses and massless springs.', 'No damping.'],
    },
    refs: [`${RAO}, cap. 6.`],
    quiz: [
      {
        q: { es: '¿Por qué la matriz de rigidez de la cadena es tridiagonal?', en: 'Why is the chain\'s stiffness matrix tridiagonal?' },
        choices: { es: ['Porque las masas son iguales', 'Porque cada masa solo está unida por resortes a sus vecinas', 'Porque no hay amortiguamiento', 'Por el método de Jacobi'], en: ['Because the masses are equal', 'Because each mass is linked by springs only to its neighbours', 'Because there is no damping', 'Because of the Jacobi method'] },
        answer: 1,
        explain: { es: 'Un término $K_{ij}$ es distinto de cero solo si las masas i y j comparten un resorte.', en: 'A term $K_{ij}$ is non-zero only if masses i and j share a spring.' },
      },
      {
        type: 'num', unit: 'rad/s', answer: 20, tol: 0.02,
        q: { es: 'Con $m = 2$ kg y $k = 200$ N/m, ¿cuál es el límite superior de las frecuencias de la cadena?', en: 'With $m = 2$ kg and $k = 200$ N/m, what is the upper limit of the chain\'s frequencies?' },
        explain: { es: '$2\\sqrt{k/m} = 2\\sqrt{100} = 20$ rad/s.', en: '$2\\sqrt{k/m} = 2\\sqrt{100} = 20$ rad/s.' },
      },
      {
        type: 'num', sim: true, unit: 'rad/s', answer: 3.47, tol: 0.02,
        q: { es: 'Con 8 masas y el otro extremo fijo, ¿cuánto vale $\\omega_1$?', en: 'With 8 masses and the other end fixed, what is $\\omega_1$?' },
        explain: { es: 'Fijar el extremo sube la primera de 1.85 a 3.47 rad/s; la más alta casi no cambia.', en: 'Fixing the end raises the first from 1.85 to 3.47 rad/s; the highest hardly changes.' },
      },
    ],
  },

  'nivel3/modos-vibracion': {
    read: {
      es: `<p>Las formas de modo tienen una propiedad que hace posible todo el análisis modal: son <b>ortogonales</b> respecto a las matrices de masa y de rigidez.</p>
        $$\\{\\phi_i\\}^T[M]\\{\\phi_j\\} = 0, \\qquad \\{\\phi_i\\}^T[K]\\{\\phi_j\\} = 0 \\qquad (i \\neq j)$$
        <p>En palabras: la energía de un modo no se pasa a otro. Por eso, en la base de los modos, un sistema de N ecuaciones acopladas se convierte en N osciladores
        de un grado de libertad independientes.</p>
        <p>Una regla para reconocer modos en una medición: el modo n de una cadena tiene n − 1 <b>nodos</b>, puntos que no se mueven.
        Un sensor colocado en un nodo no ve ese modo; en un rotor, una sonda en el nodo de un modo de flexión no detecta su crítica.
        Por eso las normas piden sondas cerca de los cojinetes y conviene conocer las formas modales antes de elegir dónde medir.</p>`,
      en: `<p>Mode shapes have a property that makes all of modal analysis possible: they are <b>orthogonal</b> with respect to the mass and stiffness matrices.</p>
        $$\\{\\phi_i\\}^T[M]\\{\\phi_j\\} = 0, \\qquad \\{\\phi_i\\}^T[K]\\{\\phi_j\\} = 0 \\qquad (i \\neq j)$$
        <p>In words: the energy of one mode does not pass to another. So, in the basis of the modes, a system of N coupled equations becomes N independent
        one-degree-of-freedom oscillators.</p>
        <p>A rule to recognise modes in a measurement: mode n of a chain has n − 1 <b>nodes</b>, points that do not move.
        A sensor placed at a node does not see that mode; on a rotor, a probe at the node of a bending mode does not detect its critical speed.
        That is why standards ask for probes near the bearings and why the mode shapes should be known before choosing where to measure.</p>`,
    },
    assumptions: {
      es: ['Modos reales: amortiguamiento nulo o proporcional.', 'Masas y resortes iguales a lo largo de la cadena.'],
      en: ['Real modes: zero or proportional damping.', 'Equal masses and springs along the chain.'],
    },
    refs: [`${RAO}, secs. 6.10 a 6.12.`, 'D. J. Ewins, <i>Modal Testing: Theory, Practice and Application</i>, 2.ª ed., Research Studies Press, 2000, cap. 2.'],
    quiz: [
      {
        type: 'num', sim: true, unit: '', answer: 3,
        q: { es: '¿Cuántos nodos tiene el modo 4 de una cadena empotrada-libre (sin contar el empotramiento)?', en: 'How many nodes does mode 4 of a fixed-free chain have (not counting the fixed end)?' },
        tol: 0.01,
        explain: { es: 'El modo n tiene n − 1 cambios de signo a lo largo de la cadena.', en: 'Mode n changes sign n − 1 times along the chain.' },
      },
      {
        q: { es: '¿Qué permite la ortogonalidad de los modos?', en: 'What does mode orthogonality allow?' },
        choices: { es: ['Que todos los modos tengan la misma frecuencia', 'Resolver N ecuaciones acopladas como N osciladores independientes', 'Eliminar el amortiguamiento', 'Que la masa total sea cero'], en: ['All modes having the same frequency', 'Solving N coupled equations as N independent oscillators', 'Removing damping', 'The total mass being zero'] },
        answer: 1,
        explain: { es: 'En coordenadas modales [M] y [K] quedan diagonales.', en: 'In modal coordinates [M] and [K] become diagonal.' },
      },
      {
        q: { es: 'Una sonda está en el nodo de un modo de flexión del rotor. Al pasar por esa crítica, la sonda…', en: 'A probe sits at the node of a rotor bending mode. Passing through that critical speed, the probe…' },
        choices: { es: ['muestra el pico más alto', 'casi no lo ve', 'mide el doble', 'cambia de fase 360°'], en: ['shows the highest peak', 'hardly sees it', 'reads double', 'changes phase by 360°'] },
        answer: 1,
        explain: { es: 'En un nodo la forma modal vale cero: ese modo no mueve ese punto.', en: 'At a node the mode shape is zero: that mode does not move that point.' },
      },
    ],
  },

  'nivel3/analisis-modal': {
    read: {
      es: `<p>Con la ortogonalidad, la respuesta se escribe como suma de modos, cada uno con su coordenada modal $q_r(t)$:</p>
        $$\\{x\\} = \\sum_r \\{\\phi_r\\}\\,q_r(t), \\qquad \\ddot{q}_r + 2\\zeta_r\\omega_r\\dot{q}_r + \\omega_r^2 q_r = \\frac{\\{\\phi_r\\}^T\\{F\\}}{M_r}$$
        <p>Cada modo se resuelve como un sistema de 1 GDL. En la práctica se usan solo los modos que importan y se descartan los demás: es el <b>truncamiento modal</b>.</p>
        <p>¿Cuáles importan? Dos criterios:</p>
        <ul><li><b>Masa modal efectiva</b>: qué parte de la masa total se mueve con cada modo cuando se sacude la base. En análisis sísmico se incluyen modos hasta sumar 90 %.</li>
        <li><b>Frecuencia de excitación</b>: un modo con poca masa efectiva domina la respuesta si la fuerza está en su frecuencia. Por eso el criterio de masa no basta en máquinas.</li></ul>
        <p>La regla práctica: incluir todos los modos hasta 1.5 a 2 veces la frecuencia más alta de la excitación.</p>`,
      en: `<p>With orthogonality the response is written as a sum of modes, each with its modal coordinate $q_r(t)$:</p>
        $$\\{x\\} = \\sum_r \\{\\phi_r\\}\\,q_r(t), \\qquad \\ddot{q}_r + 2\\zeta_r\\omega_r\\dot{q}_r + \\omega_r^2 q_r = \\frac{\\{\\phi_r\\}^T\\{F\\}}{M_r}$$
        <p>Each mode is solved as a 1-DOF system. In practice only the modes that matter are kept and the rest discarded: <b>modal truncation</b>.</p>
        <p>Which matter? Two criteria:</p>
        <ul><li><b>Effective modal mass</b>: the share of the total mass that moves with each mode when the base is shaken. Seismic analysis includes modes up to 90 %.</li>
        <li><b>Excitation frequency</b>: a mode with little effective mass dominates if the force is at its frequency. That is why the mass criterion is not enough for machines.</li></ul>
        <p>Rule of thumb: include all modes up to 1.5 to 2 times the highest excitation frequency.</p>`,
    },
    assumptions: {
      es: ['Amortiguamiento modal (cada modo con su ζ, sin acople).', 'Excitación armónica en una frecuencia.'],
      en: ['Modal damping (each mode with its own ζ, uncoupled).', 'Harmonic excitation at one frequency.'],
    },
    refs: [`${RAO}, sec. 6.14.`, 'A. K. Chopra, <i>Dynamics of Structures</i>, 5.ª ed., Pearson, 2017, cap. 13 (masa modal efectiva).'],
    quiz: [
      {
        type: 'num', sim: true, unit: '%', answer: 91.4, tol: 0.01,
        q: { es: 'Con los valores iniciales (3 masas), ¿qué porcentaje de la masa efectiva tiene el modo 1?', en: 'With the default values (3 masses), what percentage of the effective mass does mode 1 carry?' },
        explain: { es: 'Las fichas muestran 91.4 %, 7.5 % y 1.1 %.', en: 'The chips show 91.4 %, 7.5 % and 1.1 %.' },
      },
      {
        q: { es: 'Con un solo modo y la fuerza a 12.5 rad/s (cerca de ω₂), el error es casi 100 %. ¿Por qué?', en: 'With one mode and the force at 12.5 rad/s (near ω₂) the error is almost 100 %. Why?' },
        sim: true,
        choices: { es: ['Porque el modo 1 tiene poca masa', 'Porque el modo excitado en resonancia no está incluido', 'Por el amortiguamiento', 'Por un error numérico'], en: ['Because mode 1 has little mass', 'Because the mode excited at resonance is not included', 'Because of damping', 'Because of a numerical error'] },
        answer: 1,
        explain: { es: 'Qué modos sobran depende de la frecuencia de la fuerza, no solo de la masa efectiva.', en: 'Which modes can be dropped depends on the forcing frequency, not only on effective mass.' },
      },
      {
        q: { es: 'La suma de las masas modales efectivas de todos los modos es…', en: 'The sum of the effective modal masses of all modes is…' },
        choices: { es: ['100 % de la masa total', 'mayor que la masa total', 'depende de cómo se normalicen los modos', 'cero'], en: ['100 % of the total mass', 'larger than the total mass', 'it depends on how the modes are normalised', 'zero'] },
        answer: 0,
        explain: { es: 'Es independiente de la normalización y suma 100 % con todos los modos.', en: 'It does not depend on normalisation and adds to 100 % with all modes.' },
      },
    ],
  },
};
