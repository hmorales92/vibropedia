// ===== Lessons, level 5: nonlinear, random and rotor =====

const RAO = 'S. S. Rao, <i>Mechanical Vibrations</i>, 6.ª ed., Pearson, 2017';

export const LESSONS_5 = {
  'nivel5/vibracion-no-lineal': {
    read: {
      es: `<p>Hasta aquí todo era lineal: duplicar la fuerza duplica la respuesta y la frecuencia natural no depende de la amplitud. En máquinas reales eso falla con frecuencia.
        Este laboratorio muestra tres casos:</p>
        <ul><li><b>Duffing</b>, resorte que se endurece: $m\\ddot{x} + c\\dot{x} + kx + \\alpha x^3 = F_0\\cos\\omega t$. La frecuencia natural sube con la amplitud,
        la curva de resonancia se dobla y puede haber saltos y respuesta caótica.</li>
        <li><b>Péndulo</b> a grandes ángulos: $\\ddot{\\theta} + (g/L)\\sin\\theta = 0$. El periodo crece con la amplitud.</li>
        <li><b>Fricción seca</b> (Coulomb): la amplitud cae en línea recta, $2\\mu N/k$ por media oscilación, y la masa se queda pegada lejos del cero.</li></ul>
        <p>Para reconocer la no linealidad en una medición: armónicos y subarmónicos de la excitación, frecuencias que cambian con la carga, órbitas recortadas.
        Un rotor con holgura o con roce es un sistema no lineal: por eso aparecen 2X, 3X y fracciones como ½X.</p>
        <p>El <b>mapa de Poincaré</b> toma un punto por periodo de la fuerza: un punto es respuesta periódica, unos pocos son subarmónicos, una nube estructurada es caos.</p>`,
      en: `<p>Until now everything was linear: doubling the force doubles the response and the natural frequency does not depend on amplitude. In real machines that often fails.
        This lab shows three cases:</p>
        <ul><li><b>Duffing</b>, a hardening spring: $m\\ddot{x} + c\\dot{x} + kx + \\alpha x^3 = F_0\\cos\\omega t$. The natural frequency rises with amplitude,
        the resonance curve bends and jumps or chaotic response may appear.</li>
        <li><b>Pendulum</b> at large angles: $\\ddot{\\theta} + (g/L)\\sin\\theta = 0$. The period grows with amplitude.</li>
        <li><b>Dry friction</b> (Coulomb): the amplitude falls in a straight line, $2\\mu N/k$ per half cycle, and the mass sticks away from zero.</li></ul>
        <p>To recognise nonlinearity in a measurement: harmonics and subharmonics of the excitation, frequencies that change with load, clipped orbits.
        A rotor with looseness or rub is a nonlinear system: that is why 2X, 3X and fractions such as ½X appear.</p>
        <p>The <b>Poincaré map</b> takes one point per forcing period: one point is a periodic response, a few are subharmonics, a structured cloud is chaos.</p>`,
    },
    assumptions: {
      es: ['Un grado de libertad.', 'Péndulo de L = 1 m; fricción de Coulomb ideal (coeficiente estático igual al dinámico).'],
      en: ['One degree of freedom.', 'Pendulum with L = 1 m; ideal Coulomb friction (static equals dynamic coefficient).'],
    },
    refs: [`${RAO}, cap. 13.`, 'A. H. Nayfeh y D. T. Mook, <i>Nonlinear Oscillations</i>, Wiley, 1979.'],
    quiz: [
      {
        q: { es: 'En un resorte que se endurece (Duffing con α > 0), al crecer la amplitud la frecuencia natural…', en: 'In a hardening spring (Duffing with α > 0), as the amplitude grows the natural frequency…' },
        choices: { es: ['baja', 'sube', 'no cambia', 'se vuelve cero'], en: ['drops', 'rises', 'does not change', 'becomes zero'] },
        answer: 1,
        explain: { es: 'La rigidez efectiva $k + \\alpha x^2$ crece con la amplitud.', en: 'The effective stiffness $k + \\alpha x^2$ grows with amplitude.' },
      },
      {
        q: { es: '¿Qué forma tiene la caída de amplitud con fricción seca?', en: 'What shape does the amplitude decay take with dry friction?' },
        choices: { es: ['Exponencial', 'Lineal', 'Constante', 'Crece'], en: ['Exponential', 'Linear', 'Constant', 'It grows'] },
        answer: 1,
        explain: { es: 'Cada media oscilación pierde $2\\mu N/k$, sin importar la amplitud.', en: 'Every half cycle loses $2\\mu N/k$, whatever the amplitude.' },
      },
      {
        type: 'num', sim: true, unit: 's', answer: 5.16, tol: 0.03,
        q: { es: 'Elige el péndulo, sin amortiguamiento ni fuerza, y suéltalo desde 3 rad. ¿Cuál es su periodo?', en: 'Choose the pendulum, without damping or force, and release it from 3 rad. What is its period?' },
        explain: { es: 'Para ángulos pequeños sería 2.01 s; a 3 rad la frecuencia depende de la amplitud y el periodo es 5.16 s.', en: 'For small angles it would be 2.01 s; at 3 rad the frequency depends on amplitude and the period is 5.16 s.' },
      },
    ],
  },

  'nivel5/vibracion-aleatoria': {
    read: {
      es: `<p>El viento, el oleaje, la turbulencia en una tubería o la carretera bajo un vehículo no se repiten: son <b>procesos aleatorios</b>. No tiene sentido
        preguntar por la respuesta en un instante, sino por su estadística: el valor RMS $\\sigma$ y la distribución de amplitudes.</p>
        <p>Una excitación estacionaria se describe por su densidad espectral de potencia (PSD). Un sistema lineal la filtra con el cuadrado de su FRF:</p>
        $$S_{xx}(\\omega) = |H(\\omega)|^2\\,S_{FF}(\\omega), \\qquad \\sigma_x^2 = \\int_{-\\infty}^{\\infty} S_{xx}(\\omega)\\,d\\omega$$
        <p>Para ruido blanco de nivel $S_0$ (bilateral, por rad/s, convención de Rao):</p>
        $$\\sigma_x^2 = \\frac{\\pi S_0}{k\\,c}$$
        <p>Consecuencias prácticas: la respuesta se concentra cerca de $\\omega_n$; $\\sigma$ crece como $1/\\sqrt{\\zeta}$; con distribución gaussiana, el 99.7 % de los valores
        está dentro de ±3σ. Cuidado con las convenciones: un analizador muestra la PSD unilateral en Hz, $G(f) = 4\\pi S_0$.</p>`,
      en: `<p>Wind, waves, turbulence in a pipe or the road under a vehicle do not repeat: they are <b>random processes</b>. It makes no sense
        to ask for the response at one instant, only for its statistics: the RMS value $\\sigma$ and the amplitude distribution.</p>
        <p>A stationary excitation is described by its power spectral density (PSD). A linear system filters it with the square of its FRF:</p>
        $$S_{xx}(\\omega) = |H(\\omega)|^2\\,S_{FF}(\\omega), \\qquad \\sigma_x^2 = \\int_{-\\infty}^{\\infty} S_{xx}(\\omega)\\,d\\omega$$
        <p>For white noise of level $S_0$ (two-sided, per rad/s, Rao's convention):</p>
        $$\\sigma_x^2 = \\frac{\\pi S_0}{k\\,c}$$
        <p>Practical consequences: the response concentrates near $\\omega_n$; $\\sigma$ grows as $1/\\sqrt{\\zeta}$; with a Gaussian distribution 99.7 % of the values
        lie within ±3σ. Mind the conventions: an analyser shows the one-sided PSD in Hz, $G(f) = 4\\pi S_0$.</p>`,
    },
    assumptions: {
      es: ['Proceso estacionario y gaussiano.', 'Sistema lineal de 1 GDL.', 'La muestra es finita (40 s): su σ se acerca al teórico, no lo iguala.'],
      en: ['Stationary, Gaussian process.', 'Linear 1-DOF system.', 'The sample is finite (40 s): its σ approaches the theoretical one, it does not equal it.'],
    },
    refs: [`${RAO}, cap. 14.`, 'D. E. Newland, <i>An Introduction to Random Vibrations, Spectral and Wavelet Analysis</i>, 3.ª ed., Dover, 2005.'],
    quiz: [
      {
        q: { es: 'Si se cuadruplica el amortiguamiento ζ con ruido blanco, σ…', en: 'If damping ζ is quadrupled with white noise, σ…' },
        choices: { es: ['se divide entre 4', 'se divide entre 2', 'no cambia', 'se duplica'], en: ['is divided by 4', 'is divided by 2', 'does not change', 'doubles'] },
        answer: 1,
        explain: { es: '$\\sigma \\propto 1/\\sqrt{c} \\propto 1/\\sqrt{\\zeta}$.', en: '$\\sigma \\propto 1/\\sqrt{c} \\propto 1/\\sqrt{\\zeta}$.' },
      },
      {
        type: 'num', unit: '%', answer: 99.7, tol: 0.005,
        q: { es: '¿Qué porcentaje de los valores de una señal gaussiana cae dentro de ±3σ?', en: 'What percentage of a Gaussian signal\'s values lies within ±3σ?' },
        explain: { es: '99.73 %: por eso 3σ se usa como valor de pico de diseño.', en: '99.73 %: that is why 3σ is used as a design peak value.' },
      },
      {
        type: 'num', sim: true, unit: 'm', answer: 0.028, tol: 0.04,
        q: { es: 'Sube ζ a 0.2. ¿Cuánto vale el σ teórico?', en: 'Raise ζ to 0.2. What is the theoretical σ?' },
        explain: { es: 'De 0.056 m con ζ = 0.05 pasa a 0.028 m: cuadruplicar ζ divide σ entre 2.', en: 'From 0.056 m at ζ = 0.05 to 0.028 m: quadrupling ζ halves σ.' },
      },
    ],
  },

  'nivel5/rotor-desbalanceado': {
    read: {
      es: `<p>El rotor de Jeffcott, un disco de masa $m$ en el centro de un eje sin masa, es el modelo base del diagnóstico de maquinaria rotativa.
        Si el centro de masa está a una distancia $e$ del centro geométrico, el desbalance produce una fuerza que gira con el eje y crece con $\\Omega^2$:</p>
        $$X = e\\,\\frac{r^2}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad \\tan\\phi = \\frac{2\\zeta r}{1 - r^2}, \\qquad r = \\frac{\\Omega}{\\omega_n}$$
        <p>Lo que un analista lee en el diagrama de Bode y en el polar de un arranque:</p>
        <ul><li>Debajo de la crítica, el punto alto (máximo desplazamiento) casi coincide con el punto pesado.</li>
        <li>En la <b>velocidad crítica</b> la amplitud es máxima y el retraso de fase es 90°.</li>
        <li>Muy por encima, el rotor gira sobre su centro de masa: la amplitud tiende a $e$ y el punto alto queda opuesto al pesado (180°).</li></ul>
        <p>Con apoyos de rigidez distinta en las dos direcciones la crítica se divide en dos, la órbita es elíptica y entre ambas críticas la precesión es <b>inversa</b>.
        La convención de fase de este laboratorio es la del Keyphasor: retraso desde la marca del eje, en el sentido contrario a la rotación.</p>`,
      en: `<p>The Jeffcott rotor, a disc of mass $m$ at the middle of a massless shaft, is the basic model of rotating machinery diagnostics.
        If the centre of mass is at a distance $e$ from the geometric centre, unbalance produces a force that turns with the shaft and grows with $\\Omega^2$:</p>
        $$X = e\\,\\frac{r^2}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}, \\qquad \\tan\\phi = \\frac{2\\zeta r}{1 - r^2}, \\qquad r = \\frac{\\Omega}{\\omega_n}$$
        <p>What an analyst reads in a start-up Bode and polar plot:</p>
        <ul><li>Below the critical, the high spot (maximum displacement) nearly coincides with the heavy spot.</li>
        <li>At the <b>critical speed</b> the amplitude peaks and the phase lag is 90°.</li>
        <li>Far above, the rotor spins about its centre of mass: the amplitude tends to $e$ and the high spot is opposite the heavy spot (180°).</li></ul>
        <p>With supports of different stiffness in the two directions the critical splits in two, the orbit is elliptical and between the two criticals the precession is <b>reverse</b>.
        This lab's phase convention is the Keyphasor one: lag from the shaft mark, against rotation.</p>`,
    },
    assumptions: {
      es: ['Disco en el centro del tramo: sin efecto giroscópico (está en el nivel 8).', 'Cojinetes rígidos o resortes lineales; sin película de aceite.', 'Amortiguamiento viscoso externo.'],
      en: ['Disc at mid-span: no gyroscopic effect (that is level 8).', 'Rigid bearings or linear springs; no oil film.', 'External viscous damping.'],
    },
    refs: [
      'D. E. Bently y C. T. Hatch, <i>Fundamentals of Rotating Machinery Diagnostics</i>, Bently Pressurized Bearing Press, 2002, caps. 3 a 5 y 11.',
      `${RAO}, sec. 9.8.`,
    ],
    quiz: [
      {
        q: { es: 'En la velocidad crítica, ¿cuánto vale el retraso entre el punto pesado y el punto alto?', en: 'At the critical speed, what is the lag between the heavy spot and the high spot?' },
        choices: { es: ['0°', '90°', '180°', '270°'], en: ['0°', '90°', '180°', '270°'] },
        answer: 1,
        explain: { es: 'Igual que en cualquier resonancia de 1 GDL.', en: 'As in any 1-DOF resonance.' },
      },
      {
        type: 'num', sim: true, unit: 'RPM', answer: 302, tol: 0.02,
        q: { es: 'Con los valores iniciales ($m = 10$ kg, $k = 10\\,000$ N/m), ¿cuál es la velocidad crítica?', en: 'With the default values ($m = 10$ kg, $k = 10\\,000$ N/m), what is the critical speed?' },
        explain: { es: '$\\omega_n = \\sqrt{1000} = 31.6$ rad/s = 302 RPM.', en: '$\\omega_n = \\sqrt{1000} = 31.6$ rad/s = 302 RPM.' },
      },
      {
        q: { es: 'Muy por encima de la crítica, la amplitud de desbalance tiende a…', en: 'Far above the critical, the unbalance amplitude tends to…' },
        choices: { es: ['cero', 'infinito', 'la excentricidad $e$ del centro de masa', 'la holgura del cojinete'], en: ['zero', 'infinity', 'the eccentricity $e$ of the centre of mass', 'the bearing clearance'] },
        answer: 2,
        explain: { es: 'El rotor gira sobre su centro de masa: el centro geométrico describe un círculo de radio $e$.', en: 'The rotor spins about its centre of mass: the geometric centre describes a circle of radius $e$.' },
      },
    ],
  },
};
