// ===== Lessons, level 8: rotordynamics of real machines =====

const BH = 'D. E. Bently y C. T. Hatch, <i>Fundamentals of Rotating Machinery Diagnostics</i>, Bently Pressurized Bearing Press, 2002';
const API684 = 'API 684, <i>Tutorial on the API Standard Paragraphs Covering Rotor Dynamics and Balancing</i>, 2.ª ed., 2005';

export const LESSONS_8 = {
  'nivel8/campbell-giroscopico': {
    read: {
      es: `<p>Cuando un rotor con un disco precesiona, el disco se inclina. Si además gira, la inclinación genera un <b>momento giroscópico</b> proporcional
        a $I_p\\Omega$ que actúa como rigidez extra en la precesión directa y como rigidez negativa en la inversa. Para un disco en el extremo de un eje en voladizo:</p>
        $$(k_{11} - m\\omega^2)(k_{22} - I_d\\omega^2 + I_p\\Omega\\omega) - k_{12}^2 = 0$$
        <p>Cada modo se separa en dos ramas que cambian con la velocidad: la <b>directa</b> sube y la <b>inversa</b> baja. El <b>diagrama de Campbell</b> grafica esas
        frecuencias contra la velocidad de giro; las <b>velocidades críticas</b> por desbalance son los cruces de las ramas directas con la recta 1X.</p>
        <p>La relación $I_p/I_d$ decide mucho: en un disco delgado ($I_p \\approx 2I_d$) el modo de cabeceo directo sube más rápido que 1X y nunca la cruza;
        en un tambor largo ($I_p < I_d$) sí la cruza y aparece una segunda crítica.</p>
        <p>API 617 y API 684 piden un <b>margen de separación</b> entre las críticas y el rango de operación, que depende del factor de amplificación;
        para modos poco amortiguados suele estar entre 10 y 26 %.</p>`,
      en: `<p>When a rotor with a disc whirls, the disc tilts. If it also spins, the tilt produces a <b>gyroscopic moment</b> proportional
        to $I_p\\Omega$ that acts as extra stiffness in forward whirl and as negative stiffness in backward whirl. For a disc at the end of a cantilever shaft:</p>
        $$(k_{11} - m\\omega^2)(k_{22} - I_d\\omega^2 + I_p\\Omega\\omega) - k_{12}^2 = 0$$
        <p>Each mode splits into two branches that change with speed: the <b>forward</b> one rises and the <b>backward</b> one falls. The <b>Campbell diagram</b> plots those
        frequencies against spin speed; the unbalance <b>critical speeds</b> are where the forward branches cross the 1X line.</p>
        <p>The ratio $I_p/I_d$ matters a lot: in a thin disc ($I_p \\approx 2I_d$) the forward tilt mode rises faster than 1X and never crosses it;
        in a long drum ($I_p < I_d$) it does cross and a second critical appears.</p>
        <p>API 617 and API 684 require a <b>separation margin</b> between the criticals and the operating range that depends on the amplification factor;
        for lightly damped modes it is usually between 10 and 26 %.</p>`,
    },
    assumptions: {
      es: ['Eje de acero sin masa, empotrado en el cojinete (cojinete infinitamente rígido).', 'Disco rígido macizo en el extremo libre.', 'Amortiguamiento viscoso equivalente en la punta, solo para la respuesta al desbalance.'],
      en: ['Massless steel shaft clamped at the bearing (infinitely stiff bearing).', 'Rigid solid disc at the free end.', 'Equivalent viscous damping at the tip, only for the unbalance response.'],
    },
    refs: [`${API684}, cap. 1.`, 'M. I. Friswell, J. E. T. Penny, S. D. Garvey y A. W. Lees, <i>Dynamics of Rotating Machines</i>, Cambridge University Press, 2010, cap. 3.', `${BH}, cap. 10.`],
    quiz: [
      {
        q: { es: 'Con la velocidad, la frecuencia del modo de precesión directa de un rotor con disco…', en: 'As speed increases, the forward whirl frequency of a rotor with a disc…' },
        choices: { es: ['baja', 'sube', 'no cambia', 'se vuelve negativa'], en: ['drops', 'rises', 'does not change', 'becomes negative'] },
        answer: 1,
        explain: { es: 'El momento giroscópico rigidiza la precesión directa y ablanda la inversa.', en: 'The gyroscopic moment stiffens forward whirl and softens backward whirl.' },
      },
      {
        type: 'num', sim: true, unit: 'RPM', answer: 2779, tol: 0.01,
        q: { es: 'Cambia el disco por un tambor de 0.5 m de largo. ¿Cuánto vale la segunda crítica directa?', en: 'Change the disc for a 0.5 m long drum. What is the second forward critical?' },
        explain: { es: 'Con $I_p/I_d = 0.649 < 1$ el modo de cabeceo cruza 1X: aparecen críticas en 390.5 y 2779 RPM.', en: 'With $I_p/I_d = 0.649 < 1$ the tilt mode crosses 1X: criticals at 390.5 and 2779 RPM.' },
      },
      {
        q: { es: 'En un diagrama de Campbell, ¿dónde están las velocidades críticas por desbalance?', en: 'In a Campbell diagram, where are the unbalance critical speeds?' },
        choices: { es: ['En los cruces de cualquier rama con 1X', 'En los cruces de las ramas directas con 1X', 'En los mínimos de las ramas inversas', 'En los cruces con 2X'], en: ['Where any branch crosses 1X', 'Where the forward branches cross 1X', 'At the minima of the backward branches', 'Where they cross 2X'] },
        answer: 1,
        explain: { es: 'El desbalance es una fuerza de precesión directa: con apoyos simétricos no excita los modos inversos.', en: 'Unbalance is a forward whirling force: with symmetric supports it does not excite backward modes.' },
      },
    ],
  },

  'nivel8/oil-whirl': {
    read: {
      es: `<p>En un cojinete de película de aceite, el fluido gira con el muñón a una fracción $\\lambda$ de su velocidad (algo menos de 0.5). Esa circulación produce una fuerza
        <b>tangencial</b>, perpendicular al desplazamiento, que empuja al eje en el sentido de la precesión. Es una rigidez cruzada que inyecta energía:
        cuando supera lo que disipa el amortiguamiento, el rotor se vuelve inestable.</p>
        <p>Para un rotor rígido de masa $M$ en el cojinete, Bently y Muszynska obtienen el umbral:</p>
        $$\\Omega_{th} = \\frac{1}{\\lambda}\\sqrt{\\frac{K}{M}}$$
        <ul><li><b>Oil whirl:</b> por encima del umbral aparece una vibración directa subsíncrona que sigue a la velocidad, cerca de $\\lambda\\Omega$ (0.42 a 0.48X), limitada por la no linealidad del aceite.</li>
        <li><b>Oil whip:</b> cuando $\\lambda\\Omega$ alcanza la primera natural del rotor, la subsíncrona se queda bloqueada en esa natural aunque la velocidad siga subiendo,
        con órbitas que pueden ocupar toda la holgura. Es peligroso.</li></ul>
        <p>Remedios: más carga o precarga en el cojinete (sube $K$), reducir $\\lambda$ (cojinetes de geometría fija con lóbulos, ranuras antiswirl) o usar cojinetes de zapatas
        basculantes, que casi no tienen rigidez cruzada. En la cascada y en el espectro completo, la firma es una línea directa ($+$) cerca de 0.45X.</p>`,
      en: `<p>In a fluid-film bearing the oil swirls with the journal at a fraction $\\lambda$ of its speed (a bit under 0.5). That circulation produces a
        <b>tangential</b> force, perpendicular to the displacement, that pushes the shaft in the direction of whirl. It is cross-coupled stiffness that feeds energy in:
        once it exceeds what damping dissipates, the rotor becomes unstable.</p>
        <p>For a rigid rotor of mass $M$ in the bearing, Bently and Muszynska obtain the threshold:</p>
        $$\\Omega_{th} = \\frac{1}{\\lambda}\\sqrt{\\frac{K}{M}}$$
        <ul><li><b>Oil whirl:</b> above the threshold a forward subsynchronous vibration appears that tracks speed, near $\\lambda\\Omega$ (0.42 to 0.48X), limited by the oil's nonlinearity.</li>
        <li><b>Oil whip:</b> when $\\lambda\\Omega$ reaches the rotor's first natural frequency, the subsynchronous component locks onto that natural frequency even as speed keeps rising,
        with orbits that can fill the clearance. It is dangerous.</li></ul>
        <p>Remedies: more bearing load or preload (raises $K$), lower $\\lambda$ (multi-lobe fixed-geometry bearings, anti-swirl grooves) or tilting-pad bearings,
        which have almost no cross-coupling. In the cascade and the full spectrum the signature is a forward ($+$) line near 0.45X.</p>`,
    },
    assumptions: {
      es: [
        'Modelo de Bently-Muszynska: disco sobre un eje elástico y muñón sin masa en un cojinete con rigidez y amortiguamiento radiales que crecen con la excentricidad, $(1-e^2)^{-3/2}$.',
        'λ constante; en un cojinete real baja con la excentricidad.',
        'Parámetros didácticos (masa 50 kg, holgura radial 150 µm), no de una máquina concreta.',
      ],
      en: [
        'Bently-Muszynska model: disc on an elastic shaft and massless journal in a bearing whose radial stiffness and damping grow with eccentricity, $(1-e^2)^{-3/2}$.',
        'Constant λ; in a real bearing it drops with eccentricity.',
        'Teaching parameters (50 kg, 150 µm radial clearance), not from a specific machine.',
      ],
    },
    refs: [`${BH}, caps. 21 y 22 (inestabilidad por fluido).`, 'A. Muszynska, <i>Rotordynamics</i>, CRC Press, 2005, cap. 4.', `${API684}, sec. 2 (estabilidad).`],
    quiz: [
      {
        type: 'num', unit: 'RPM', answer: 6000, tol: 0.01,
        q: { es: 'Un rotor rígido tiene $\\sqrt{K/M}$ = 2700 cpm en el cojinete y λ = 0.45. ¿Cuál es el umbral de inestabilidad?', en: 'A rigid rotor has $\\sqrt{K/M}$ = 2700 cpm in the bearing and λ = 0.45. What is the instability threshold?' },
        explain: { es: '$\\Omega_{th} = 2700/0.45 = 6000$ RPM.', en: '$\\Omega_{th} = 2700/0.45 = 6000$ RPM.' },
      },
      {
        q: { es: 'Por encima del umbral la subsíncrona deja de seguir a 0.47X y se queda fija aunque suba la velocidad. ¿Qué es?', en: 'Above the threshold the subsynchronous component stops tracking 0.47X and stays fixed while speed rises. What is it?' },
        choices: { es: ['Oil whirl', 'Oil whip: bloqueada en la natural del rotor', 'Desbalance', 'Holgura'], en: ['Oil whirl', 'Oil whip: locked onto the rotor natural frequency', 'Unbalance', 'Looseness'] },
        answer: 1,
        explain: { es: 'En el simulador, a 10 000 RPM queda en 4062 cpm, junto a la natural del eje (4271 cpm).', en: 'In the simulator, at 10 000 RPM it stays at 4062 cpm, next to the shaft natural (4271 cpm).' },
      },
      {
        type: 'num', sim: true, unit: 'RPM', answer: 5222, tol: 0.01,
        q: { es: 'Sube la rigidez del cojinete a K₀ = 4 MN/m. ¿Dónde queda el umbral?', en: 'Raise the bearing stiffness to K₀ = 4 MN/m. Where is the threshold now?' },
        explain: { es: 'Sube de 3426 a 5222 RPM: por eso más carga o precarga aleja el whirl.', en: 'It rises from 3426 to 5222 RPM: that is why more load or preload pushes whirl away.' },
      },
      {
        q: { es: 'En el espectro completo, ¿de qué lado aparece el oil whirl?', en: 'In the full spectrum, on which side does oil whirl appear?' },
        choices: { es: ['Directo (+), porque el aceite empuja en el sentido de giro', 'Inverso (−)', 'En los dos por igual', 'En 0 Hz'], en: ['Forward (+), because the oil pushes in the direction of rotation', 'Backward (−)', 'Equally on both', 'At 0 Hz'] },
        answer: 0,
        explain: { es: 'La fuerza tangencial del aceite sigue el sentido de rotación: precesión directa.', en: 'The oil\'s tangential force follows the rotation: forward whirl.' },
      },
    ],
  },

  'nivel8/balanceo': {
    read: {
      es: `<p>El balanceo en campo por <b>coeficientes de influencia</b> no necesita conocer el rotor: lo mide. En un plano:</p>
        <ol><li>Corrida inicial: vector 1X $V_0$ (amplitud y fase desde el Keyphasor).</li>
        <li>Se pone un peso de prueba conocido $T$ y se mide $V_1$.</li>
        <li>Coeficiente de influencia: $H = (V_1 - V_0)/T$, cuánto responde el rotor por gramo y con qué retraso.</li>
        <li>Corrección: $W = -V_0/H$.</li></ol>
        <p>Con dos planos y dos sensores se hacen dos corridas de prueba y se resuelve un sistema 2×2:</p>
        $$\\{W\\} = -[H]^{-1}\\{V_0\\}$$
        <p>Buenas prácticas que el simulador permite probar: el peso de prueba debe cambiar la vibración por lo menos 30 % en amplitud o 30° en fase,
        si no los coeficientes quedan dominados por el ruido; un solo plano no corrige desbalance de par; y si el rotor tiene agujeros fijos,
        la corrección se reparte entre los dos agujeros vecinos.</p>
        <p>La fase es la clave: cerca de una crítica el retraso entre el punto pesado y el punto alto cambia rápido, por eso se balancea a velocidad estable y siempre a la misma.</p>`,
      en: `<p>Field balancing by <b>influence coefficients</b> does not need to know the rotor: it measures it. In one plane:</p>
        <ol><li>Initial run: 1X vector $V_0$ (amplitude and phase from the Keyphasor).</li>
        <li>A known trial weight $T$ is added and $V_1$ measured.</li>
        <li>Influence coefficient: $H = (V_1 - V_0)/T$, how much the rotor responds per gram and with what lag.</li>
        <li>Correction: $W = -V_0/H$.</li></ol>
        <p>With two planes and two sensors, two trial runs are made and a 2×2 system is solved:</p>
        $$\\{W\\} = -[H]^{-1}\\{V_0\\}$$
        <p>Good practice the simulator lets you test: the trial weight should change the vibration by at least 30 % in amplitude or 30° in phase,
        otherwise the coefficients are dominated by noise; a single plane does not correct couple unbalance; and if the rotor has fixed holes,
        the correction is split between the two neighbouring holes.</p>
        <p>Phase is the key: near a critical the lag between heavy and high spot changes quickly, so balance at a steady speed and always the same one.</p>`,
    },
    assumptions: {
      es: [
        'Rotor lineal: la respuesta es proporcional al desbalance (base del método).',
        'Coeficientes de influencia fijos y didácticos para la planta rígida y la acoplada; el ruido es gaussiano y se suma a cada medición.',
        'Sin runout ni arco: el vector de slow roll es cero.',
      ],
      en: [
        'Linear rotor: response is proportional to unbalance (the basis of the method).',
        'Fixed teaching influence coefficients for the rigid and coupled plants; noise is Gaussian and added to every reading.',
        'No runout or bow: the slow-roll vector is zero.',
      ],
    },
    refs: [`${BH}, cap. 12.`, 'ISO 21940-11:2016, <i>Mechanical vibration — Rotor balancing — Part 11: Procedures and tolerances for rotors with rigid behaviour</i>.', `${API684}, sec. 4.`],
    quiz: [
      {
        type: 'num', unit: 'g', answer: 20, tol: 0.01,
        q: { es: 'Corrida inicial 80 µm ∠ 30°. Con un peso de prueba de 10 g ∠ 0° la vibración cambia a 40 µm ∠ 30°. ¿Cuántos gramos tiene la corrección?', en: 'Initial run 80 µm ∠ 30°. With a 10 g ∠ 0° trial weight the vibration changes to 40 µm ∠ 30°. How many grams is the correction?' },
        explain: { es: '$H = (40 - 80)\\angle 30° / 10 = 4\\angle 210°$ µm/g; $W = -V_0/H = 80/4 = 20$ g (en ∠ 0°).', en: '$H = (40 - 80)\\angle 30° / 10 = 4\\angle 210°$ µm/g; $W = -V_0/H = 80/4 = 20$ g (at ∠ 0°).' },
      },
      {
        q: { es: 'Con un solo plano el cojinete 1 bajó 81 % pero el 2 subió 44 %. ¿Por qué?', en: 'With one plane bearing 1 dropped 81 % but bearing 2 rose 44 %. Why?' },
        sim: true,
        choices: { es: ['El peso de prueba era pequeño', 'El desbalance tiene una parte de par que un plano no corrige', 'Hay ruido', 'La fase está mal'], en: ['The trial weight was small', 'The unbalance has a couple part one plane cannot correct', 'There is noise', 'The phase is wrong'] },
        answer: 1,
        explain: { es: 'Un plano cancela la vibración en un sensor; el par necesita un segundo plano.', en: 'One plane cancels vibration at one sensor; the couple needs a second plane.' },
      },
      {
        q: { es: '¿Cuál es un criterio práctico para un peso de prueba suficiente?', en: 'What is a practical criterion for a sufficient trial weight?' },
        choices: { es: ['Que no cambie la vibración', 'Que cambie la amplitud al menos 30 % o la fase al menos 30°', 'Que pese 1 g', 'Que se ponga a 180° del punto alto siempre'], en: ['That it does not change the vibration', 'That it changes amplitude at least 30 % or phase at least 30°', 'That it weighs 1 g', 'That it always goes 180° from the high spot'] },
        answer: 1,
        explain: { es: 'Si el cambio es comparable al ruido, el coeficiente de influencia sale mal.', en: 'If the change is comparable to the noise, the influence coefficient is wrong.' },
      },
    ],
  },

  'nivel8/torsional': {
    read: {
      es: `<p>Un tren motor-acople-máquina también vibra girando: las inercias $J$ oscilan unas contra otras y los ejes se tuercen. El modelo es una cadena de inercias y resortes torsionales:</p>
        $$[J]\\{\\ddot{\\theta}\\} + [K]\\{\\theta\\} = \\{T(t)\\}, \\qquad \\omega = \\sqrt{\\frac{k(J_1 + J_2)}{J_1 J_2}} \\ \\text{(dos inercias)}$$
        <p>Lo traicionero de la torsión: las sondas radiales y los acelerómetros en las carcasas casi no la ven, pero el par dinámico puede romper acoples, cuñas o dientes de engranes.</p>
        <p>Las excitaciones torsionales son órdenes de la velocidad: 1X por excentricidad de engranes, 2X en motores síncronos y por desalineación de juntas universales,
        el paso de polos o de pistones, los pulsos de un variador de frecuencia. El análisis de interferencia (diagrama de Campbell torsional) busca cruces entre
        las naturales y esas órdenes; API 617 y API 684 piden un margen de separación de por lo menos 10 % respecto al rango de operación.</p>
        <p>El acople suele ser lo más blando del tren: el primer modo concentra allí la torsión, y cambiar la rigidez del acople es la forma más común de mover esa natural.</p>`,
      en: `<p>A motor-coupling-machine train also vibrates by twisting: the inertias $J$ oscillate against each other and the shafts twist. The model is a chain of inertias and torsional springs:</p>
        $$[J]\\{\\ddot{\\theta}\\} + [K]\\{\\theta\\} = \\{T(t)\\}, \\qquad \\omega = \\sqrt{\\frac{k(J_1 + J_2)}{J_1 J_2}} \\ \\text{(two inertias)}$$
        <p>What makes torsion treacherous: radial probes and accelerometers on the casings hardly see it, but the dynamic torque can break couplings, keys or gear teeth.</p>
        <p>Torsional excitations are orders of speed: 1X from gear eccentricity, 2X in synchronous motors and from misaligned universal joints,
        pole or piston passing, the pulses of a variable frequency drive. Interference analysis (a torsional Campbell diagram) looks for crossings between
        natural frequencies and those orders; API 617 and API 684 require a separation margin of at least 10 % from the operating range.</p>
        <p>The coupling is usually the softest part of the train: the first mode concentrates the twist there, and changing coupling stiffness is the most common way to move that natural frequency.</p>`,
    },
    assumptions: {
      es: ['Tres inercias concentradas (motor, cubo del acople, máquina) y dos ejes sin inercia.', 'Par excitador de 1000 N·m en la máquina a la orden elegida; amortiguamiento modal ζ igual en los dos modos.', 'Valores de inercia y rigidez didácticos.'],
      en: ['Three lumped inertias (motor, coupling hub, machine) and two massless shafts.', '1000 N·m exciting torque on the machine at the chosen order; equal modal damping ζ in both modes.', 'Teaching inertia and stiffness values.'],
    },
    refs: [`${API684}, cap. 3 (análisis torsional).`, 'W. Ker Wilson, <i>Practical Solution of Torsional Vibration Problems</i>, 3.ª ed., Chapman & Hall, 1956.'],
    quiz: [
      {
        type: 'num', unit: 'Hz', answer: 41.1, tol: 0.02,
        q: { es: 'Dos inercias de 10 y 30 kg·m² unidas por un eje de 0.5 MN·m/rad. ¿Cuál es su natural torsional en Hz?', en: 'Two inertias of 10 and 30 kg·m² joined by a 0.5 MN·m/rad shaft. What is their torsional natural frequency in Hz?' },
        explain: { es: '$\\omega = \\sqrt{5\\times10^5 \\cdot 40/300} = 258$ rad/s = 41.1 Hz.', en: '$\\omega = \\sqrt{5\\times10^5 \\cdot 40/300} = 258$ rad/s = 41.1 Hz.' },
      },
      {
        q: { es: '¿Por qué un problema torsional puede pasar desapercibido en un sistema de monitoreo radial?', en: 'Why can a torsional problem go unnoticed by a radial monitoring system?' },
        choices: { es: ['Porque la torsión no existe en máquinas reales', 'Porque las oscilaciones torsionales casi no producen movimiento radial en los cojinetes', 'Porque es de muy alta frecuencia', 'Porque solo ocurre en el arranque'], en: ['Because torsion does not exist in real machines', 'Because torsional oscillations produce almost no radial motion at the bearings', 'Because it is very high frequency', 'Because it only happens at start-up'] },
        answer: 1,
        explain: { es: 'Se necesita medir el par o la velocidad instantánea (encoder, galgas) para verla.', en: 'Torque or instantaneous speed (encoder, strain gauges) must be measured to see it.' },
      },
      {
        type: 'num', sim: true, unit: 'cpm', answer: 3500, tol: 0.01,
        q: { es: 'Sube la rigidez del acople a 1.9 MN·m/rad. ¿Dónde queda la primera natural?', en: 'Raise the coupling stiffness to 1.9 MN·m/rad. Where is the first natural frequency?' },
        explain: { es: 'Sube de 2104 a 3500 cpm, a solo 2.76 % de 2X (3600 cpm): el par en el acople se amplifica 4.17 veces.', en: 'It rises from 2104 to 3500 cpm, only 2.76 % from 2X (3600 cpm): coupling torque is amplified 4.17 times.' },
      },
    ],
  },
};
