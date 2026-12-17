// ===== Lessons, level 4: continuous systems =====

const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_4 = {
  'nivel4/cuerda-vibrante': {
    read: {
      es: `<p>Una cuerda tensa es el primer sistema <b>continuo</b>: la masa y la rigidez están repartidas y hay infinitos modos. La ecuación de onda,</p>
        $$T\\frac{\\partial^2 y}{\\partial x^2} = \\rho\\frac{\\partial^2 y}{\\partial t^2}, \\qquad c = \\sqrt{T/\\rho},$$
        <p>dice que una perturbación viaja a la velocidad $c$. Con los dos extremos fijos, solo sobreviven las ondas que caben un número entero de medias longitudes:</p>
        $$f_n = \\frac{n\\,c}{2L}, \\qquad \\phi_n(x) = \\sin\\frac{n\\pi x}{L}$$
        <p>Las frecuencias son <b>múltiplos enteros</b> de la primera (armónicos), algo que no pasa en vigas ni en estructuras reales.</p>
        <p>Dónde se excita decide qué modos aparecen: un modo que tiene un nodo en el punto de excitación no recibe energía. Es lo mismo que pasa al golpear
        una estructura en el nodo de un modo durante una prueba de impacto: ese modo no aparece en la FRF.</p>`,
      en: `<p>A taut string is the first <b>continuous</b> system: mass and stiffness are distributed and there are infinitely many modes. The wave equation,</p>
        $$T\\frac{\\partial^2 y}{\\partial x^2} = \\rho\\frac{\\partial^2 y}{\\partial t^2}, \\qquad c = \\sqrt{T/\\rho},$$
        <p>says a disturbance travels at speed $c$. With both ends fixed, only waves fitting a whole number of half-wavelengths survive:</p>
        $$f_n = \\frac{n\\,c}{2L}, \\qquad \\phi_n(x) = \\sin\\frac{n\\pi x}{L}$$
        <p>The frequencies are <b>integer multiples</b> of the first (harmonics), which does not happen in beams or real structures.</p>
        <p>Where it is excited decides which modes appear: a mode with a node at the excitation point receives no energy. The same happens when striking
        a structure at a mode's node in an impact test: that mode does not show in the FRF.</p>`,
    },
    assumptions: {
      es: ['Tensión constante y desplazamientos pequeños.', 'Cuerda perfectamente flexible (sin rigidez a flexión).', 'Sin amortiguamiento.'],
      en: ['Constant tension and small displacements.', 'Perfectly flexible string (no bending stiffness).', 'No damping.'],
    },
    refs: [`${RAO}, secs. 8.2 y 8.3.`],
    quiz: [
      {
        type: 'num', sim: true, unit: 'Hz', answer: 14.14, tol: 0.02,
        q: { es: 'Cuadruplica la tensión (T = 400 N). ¿Cuánto vale $f_1$?', en: 'Quadruple the tension (T = 400 N). What is $f_1$?' },
        explain: { es: '$c$ crece con $\\sqrt{T}$: se duplica, y $f_1 = c/2L$ pasa de 7.07 a 14.14 Hz.', en: '$c$ grows with $\\sqrt{T}$: it doubles and $f_1 = c/2L$ goes from 7.07 to 14.14 Hz.' },
      },
      {
        q: { es: 'Una cuerda se pulsa en el centro. ¿Qué modos no aparecen?', en: 'A string is plucked at its centre. Which modes do not appear?' },
        choices: { es: ['Los impares', 'Los pares', 'El primero', 'Ninguno falta'], en: ['The odd ones', 'The even ones', 'The first one', 'None is missing'] },
        answer: 1,
        explain: { es: 'Los modos pares tienen un nodo en el centro: $\\sin(n\\pi/2) = 0$ para n par.', en: 'Even modes have a node at the centre: $\\sin(n\\pi/2) = 0$ for even n.' },
      },
      {
        type: 'num', unit: 'Hz', answer: 21.2, tol: 0.02,
        q: { es: 'Si $f_1 = 7.07$ Hz, ¿cuánto vale $f_3$?', en: 'If $f_1 = 7.07$ Hz, what is $f_3$?' },
        explain: { es: 'En la cuerda $f_n = n f_1$: $f_3 = 21.2$ Hz.', en: 'For the string $f_n = n f_1$: $f_3 = 21.2$ Hz.' },
      },
    ],
  },

  'nivel4/viga-euler': {
    read: {
      es: `<p>Una viga resiste por flexión, no por tensión. La ecuación de Euler-Bernoulli tiene una cuarta derivada en el espacio:</p>
        $$EI\\frac{\\partial^4 w}{\\partial x^4} + \\rho A\\frac{\\partial^2 w}{\\partial t^2} = 0, \\qquad \\omega_n = (\\beta_n L)^2\\sqrt{\\frac{EI}{\\rho A L^4}}$$
        <p>Los valores $\\beta_n L$ salen de las condiciones de borde, y las frecuencias crecen como el cuadrado del número de modo, no linealmente:</p>
        <ul><li>Simplemente apoyada: $\\beta_n L = n\\pi$, relaciones 1 : 4 : 9 : 16.</li>
        <li>Voladizo: $\\beta_1 L = 1.875$, $\\beta_2 L = 4.694$; $\\omega_2/\\omega_1 = 6.27$.</li>
        <li>Biempotrada: $\\beta_1 L = 4.730$; $\\omega_2/\\omega_1 = 2.76$.</li></ul>
        <p>Un rotor flexible es una viga que gira: su primera crítica en cojinetes rígidos es la de una viga apoyada, y cojinetes más blandos la bajan hacia el caso libre.
        La dependencia $L^{-2}$ explica por qué alargar el tramo entre cojinetes baja tanto las críticas.</p>`,
      en: `<p>A beam resists by bending, not by tension. The Euler-Bernoulli equation has a fourth derivative in space:</p>
        $$EI\\frac{\\partial^4 w}{\\partial x^4} + \\rho A\\frac{\\partial^2 w}{\\partial t^2} = 0, \\qquad \\omega_n = (\\beta_n L)^2\\sqrt{\\frac{EI}{\\rho A L^4}}$$
        <p>The values $\\beta_n L$ come from the boundary conditions, and the frequencies grow as the square of the mode number, not linearly:</p>
        <ul><li>Simply supported: $\\beta_n L = n\\pi$, ratios 1 : 4 : 9 : 16.</li>
        <li>Cantilever: $\\beta_1 L = 1.875$, $\\beta_2 L = 4.694$; $\\omega_2/\\omega_1 = 6.27$.</li>
        <li>Clamped-clamped: $\\beta_1 L = 4.730$; $\\omega_2/\\omega_1 = 2.76$.</li></ul>
        <p>A flexible rotor is a spinning beam: its first critical on rigid bearings is that of a simply supported beam, and softer bearings lower it towards the free case.
        The $L^{-2}$ dependence explains why lengthening the bearing span lowers the critical speeds so much.</p>`,
    },
    assumptions: {
      es: ['Viga esbelta: se ignoran el corte y la inercia rotatoria (modelo de Timoshenko).', 'Sección y material uniformes.', 'Sin giro (el efecto giroscópico está en el nivel 8).'],
      en: ['Slender beam: shear and rotary inertia are ignored (Timoshenko model).', 'Uniform section and material.', 'No spin (the gyroscopic effect is in level 8).'],
    },
    refs: [`${RAO}, secs. 8.5 a 8.6.`],
    quiz: [
      {
        type: 'num', unit: '', answer: 4, tol: 0.01,
        q: { es: 'Si se duplica la longitud de una viga y nada más cambia, ¿entre cuánto se dividen sus frecuencias?', en: 'If a beam\'s length is doubled and nothing else changes, by what factor are its frequencies divided?' },
        explain: { es: '$\\omega \\propto L^{-2}$: duplicar $L$ divide las frecuencias entre 4.', en: '$\\omega \\propto L^{-2}$: doubling $L$ divides the frequencies by 4.' },
      },
      {
        type: 'num', sim: true, unit: '', answer: 6.27, tol: 0.01,
        q: { es: 'Elige el voladizo. ¿Cuánto vale $\\omega_2/\\omega_1$?', en: 'Choose the cantilever. What is $\\omega_2/\\omega_1$?' },
        explain: { es: '$(4.694/1.875)^2 = 6.27$.', en: '$(4.694/1.875)^2 = 6.27$.' },
      },
      {
        q: { es: 'Para duplicar todas las frecuencias de la viga, hay que multiplicar EI por…', en: 'To double all the beam\'s frequencies, EI must be multiplied by…' },
        choices: { es: ['2', '$\\sqrt{2}$', '4', '16'], en: ['2', '$\\sqrt{2}$', '4', '16'] },
        answer: 2,
        explain: { es: '$\\omega \\propto \\sqrt{EI}$.', en: '$\\omega \\propto \\sqrt{EI}$.' },
      },
    ],
  },

  'nivel4/barra-longitudinal': {
    read: {
      es: `<p>Una barra también vibra a lo largo de su eje, por compresión y tracción. La ecuación es de onda, como la cuerda, con la rigidez del material:</p>
        $$E\\frac{\\partial^2 u}{\\partial x^2} = \\rho\\frac{\\partial^2 u}{\\partial t^2}, \\qquad c = \\sqrt{E/\\rho}$$
        <p>En los metales $c$ ronda los 5000 m/s, así que las frecuencias longitudinales están en kHz. Con un extremo fijo y el otro libre,</p>
        $$f_n = \\frac{(2n-1)\\,c}{4L} \\qquad (1 : 3 : 5 : 7),$$
        <p>y con los dos fijos o los dos libres, $f_n = n c/2L$. El caso libre-libre tiene además un modo de cuerpo rígido a 0 Hz.</p>
        <p>Donde aparece en máquinas: resonancias axiales de ejes y tuberías, golpes de ariete y el sonido de un golpe de martillo en una pieza.
        La razón $E/\\rho$ casi igual en acero y aluminio explica por qué las frecuencias axiales casi no dependen del metal.</p>`,
      en: `<p>A bar also vibrates along its axis, in compression and tension. The equation is a wave equation, like the string, with the material's stiffness:</p>
        $$E\\frac{\\partial^2 u}{\\partial x^2} = \\rho\\frac{\\partial^2 u}{\\partial t^2}, \\qquad c = \\sqrt{E/\\rho}$$
        <p>In metals $c$ is about 5000 m/s, so longitudinal frequencies are in kHz. With one end fixed and the other free,</p>
        $$f_n = \\frac{(2n-1)\\,c}{4L} \\qquad (1 : 3 : 5 : 7),$$
        <p>and with both fixed or both free, $f_n = n c/2L$. The free-free case also has a rigid-body mode at 0 Hz.</p>
        <p>Where it shows in machines: axial resonances of shafts and piping, water hammer and the ring of a hammer blow on a part.
        The nearly equal $E/\\rho$ of steel and aluminium explains why axial frequencies hardly depend on the metal.</p>`,
    },
    assumptions: {
      es: ['Barra delgada: se ignora la contracción lateral (efecto de Poisson).', 'Material elástico lineal y sección constante.'],
      en: ['Thin bar: lateral contraction (Poisson effect) is ignored.', 'Linear elastic material and constant section.'],
    },
    refs: [`${RAO}, sec. 8.4.`],
    quiz: [
      {
        type: 'num', sim: true, unit: 'Hz', answer: 1273, tol: 0.02,
        q: { es: 'Barra de aluminio fija-libre de 1 m ($c = 5092$ m/s). ¿Cuánto vale $f_1$?', en: '1 m fixed-free aluminium bar ($c = 5092$ m/s). What is $f_1$?' },
        explain: { es: '$f_1 = c/4L = 5092/4 = 1273$ Hz.', en: '$f_1 = c/4L = 5092/4 = 1273$ Hz.' },
      },
      {
        q: { es: '¿Por qué una barra de acero y una de aluminio iguales tienen casi la misma frecuencia axial?', en: 'Why do equal steel and aluminium bars have almost the same axial frequency?' },
        choices: { es: ['Porque tienen la misma masa', 'Porque $E/\\rho$ es casi igual en los dos metales', 'Porque la frecuencia no depende del material', 'Por la condición de borde'], en: ['Because they have the same mass', 'Because $E/\\rho$ is nearly equal for both metals', 'Because the frequency does not depend on the material', 'Because of the boundary condition'] },
        answer: 1,
        explain: { es: 'El acero es 3 veces más rígido y 2.9 veces más denso: $c$ es 5189 contra 5092 m/s.', en: 'Steel is 3 times stiffer and 2.9 times denser: $c$ is 5189 against 5092 m/s.' },
      },
      {
        q: { es: '¿Qué relación siguen las frecuencias de una barra fija-libre?', en: 'Which ratios do the frequencies of a fixed-free bar follow?' },
        choices: { es: ['1 : 2 : 3 : 4', '1 : 3 : 5 : 7', '1 : 4 : 9 : 16', '1 : 6.27 : 17.5'], en: ['1 : 2 : 3 : 4', '1 : 3 : 5 : 7', '1 : 4 : 9 : 16', '1 : 6.27 : 17.5'] },
        answer: 1,
        explain: { es: 'Caben cuartos de onda impares: $(2n-1)c/4L$.', en: 'Odd quarter waves fit: $(2n-1)c/4L$.' },
      },
    ],
  },
};
