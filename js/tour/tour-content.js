// ===== Guided tour content =====
// One stop per laboratory, in menu order, plus an opening and a closing stop.
// Each experiment starts from the laboratory's own default values and changes
// only the controls listed in `set` (control id → value). `tab` opens a chart
// tab, `click` presses a button of the simulator. tests/tour.test.mjs checks
// that every id exists and every value is inside the control's range.

import { TOUR_LABS_6_9 } from './tour-labs-6-9.js';

export const TOUR_INTRO = {
  route: 'home',
  title: 'Bienvenido al profesor interactivo',
  body: `
    <p>Vibropedia tiene 31 laboratorios en 9 niveles: de un grado de libertad hasta rotores, caos y vibración aleatoria,
    y luego medición, diagnóstico de fallas, rotodinámica de máquinas reales y pruebas modales.</p>
    <p>Cada laboratorio se aprende en tres pasos:</p>
    <ul>
      <li><b>1 · Leer:</b> el fenómeno, sus ecuaciones, los supuestos del modelo y dónde leer más.</li>
      <li><b>2 · Simular:</b> qué observar y experimentos guiados. El botón <b>Probar</b> pone los valores por ti;
      antes de pulsarlo piensa qué va a pasar, la explicación aparece después.</li>
      <li><b>3 · Verificar:</b> preguntas cortas, algunas se responden leyendo el simulador. Con 70 % de aciertos
      el laboratorio queda marcado como comprendido.</li>
    </ul>
    <p>Las páginas de los laboratorios tienen la misma estructura: animación o esquema, parámetros que recalculan al instante,
    fichas con los valores calculados y gráficas en pestañas. Con <b>Guardar referencia</b> puedes superponer una corrida anterior a la siguiente,
    y cada gráfica se exporta a PNG o CSV.</p>
    <p>Puedes minimizar el profesor, moverte libremente por el menú y retomarlo donde lo dejaste. Tu avance queda guardado en este navegador.</p>`,
};

export const TOUR_OUTRO = {
  route: 'home',
  title: 'Fin del recorrido',
  body: `
    <p>Recorriste los 31 laboratorios. Algunas ideas para seguir:</p>
    <ul>
      <li>Vuelve a los laboratorios sin la marca de comprendido: la página de inicio muestra tu avance por nivel.</li>
      <li>Repite un experimento cambiando un solo parámetro a la vez, guarda la corrida y compara.</li>
      <li>Une niveles: el rotor de Jeffcott del nivel 5 explica la fase del balanceo del nivel 8, y la FFT del nivel 6 explica
      por qué la prueba de impacto del nivel 9 necesita ventana exponencial.</li>
      <li>En el diagnóstico de fallas, intenta reconocer la falla por el espectro y la órbita antes de leer la ficha de pistas.</li>
    </ul>
    <p>Puedes volver a abrir el profesor desde el botón <b>Aprender</b> de la barra superior.</p>`,
};

export const TOUR_LABS = [
  // ===== Nivel 1 =====
  {
    route: 'nivel1/masa-resorte',
    title: 'Masa-resorte simple',
    what: 'El sistema más simple: una masa unida a un resorte, sin pérdidas. Oscila para siempre a su frecuencia natural.',
    equation: 'm·x″ + k·x = 0,   ωₙ = √(k/m)',
    watch: [
      'Con los valores iniciales ωₙ = 5 rad/s y el periodo es 1.257 s.',
      'La amplitud depende solo de las condiciones iniciales: X = √(x₀² + (v₀/ωₙ)²).',
      'En el diagrama de fase la trayectoria es una elipse cerrada: la energía se conserva.',
    ],
    experiments: [
      { label: 'Cuadruplica la rigidez', set: { 'p-k': 200 },
        expect: 'ωₙ pasa de 5 a 10 rad/s y el periodo baja a 0.628 s: la frecuencia crece con la raíz de k.' },
      { label: 'Cuadruplica la masa', set: { 'p-m': 8 },
        expect: 'ωₙ baja a 2.5 rad/s. Masa y rigidez entran como cociente k/m.' },
      { label: 'Arranca con velocidad', set: { 'p-x0': 0, 'p-v0': 2 }, tab: 'phase',
        expect: 'Parte del equilibrio y llega a X = v₀/ωₙ = 0.4 m. La elipse ahora empieza en el eje de velocidad.' },
    ],
  },
  {
    route: 'nivel1/masa-resorte-amort',
    title: 'Masa-resorte-amortiguador',
    what: 'Se agrega un amortiguador viscoso. La razón de amortiguamiento ζ decide si el sistema oscila o vuelve lentamente al equilibrio.',
    equation: 'm·x″ + c·x′ + k·x = 0,   ζ = c / (2√(k·m))',
    watch: [
      'Con c = 4 N·s/m, ζ = 0.2: oscila a ω_d = ωₙ√(1 − ζ²) = 4.90 rad/s y decae.',
      'El amortiguamiento crítico es c_cr = 2√(k·m) = 20 N·s/m.',
      'La pestaña Comparación superpone los regímenes sub, crítico y sobreamortiguado.',
    ],
    experiments: [
      { label: 'Decremento logarítmico', set: { 'p-c': 2 },
        expect: 'ζ = 0.1. Cada pico es 0.53 veces el anterior: δ = 2πζ/√(1 − ζ²) = 0.63, la forma práctica de medir ζ en campo.' },
      { label: 'Amortiguamiento crítico', set: { 'p-c': 20 },
        expect: 'ζ = 1: vuelve al equilibrio lo más rápido posible sin cruzar el cero.' },
      { label: 'Sobreamortiguado', set: { 'p-c': 60 },
        expect: 'ζ = 3: tampoco oscila, pero tarda más que el crítico. Más amortiguamiento no siempre es más rápido.' },
      { label: 'Compara los regímenes', set: {}, tab: 'compare',
        expect: 'Las curvas de ζ < 1, ζ = 1 y ζ > 1 con la misma masa, rigidez y condiciones iniciales.' },
    ],
  },
  {
    route: 'nivel1/excitacion-armonica',
    title: 'Excitación armónica',
    what: 'Una fuerza senoidal actúa sobre el sistema amortiguado. La respuesta es un transitorio que se apaga más una vibración estacionaria a la frecuencia de la fuerza.',
    equation: 'm·x″ + c·x′ + k·x = F₀·cos(ωt),   X = (F₀/k)·|H(r)|,   r = ω/ωₙ',
    watch: [
      'Los valores iniciales están en resonancia: ω = ωₙ = 5 rad/s.',
      'En resonancia |H| = 1/(2ζ) = 5 y la fase es 90°.',
      'La pestaña FRF muestra amplitud y fase contra la frecuencia, con el punto actual marcado.',
    ],
    experiments: [
      { label: 'En resonancia', set: {}, tab: 'frf',
        expect: 'X = 1 m, cinco veces la deflexión estática F₀/k = 0.2 m. La fase está en 90°.' },
      { label: 'Muy por encima de la resonancia', set: { 'p-w': 15 }, tab: 'frf',
        expect: 'r = 3, |H| = 0.125 y X ≈ 0.025 m. La fase se acerca a 180°: la masa se mueve en contra de la fuerza.' },
      { label: 'Pulsaciones sin amortiguamiento', set: { 'p-c': 0, 'p-w': 4.5 }, tab: 'time',
        expect: 'Cerca de la resonancia y sin amortiguamiento, la respuesta crece y decrece cada 2π/(ωₙ − ω) = 12.6 s.' },
    ],
  },
  {
    route: 'nivel1/excitacion-periodica',
    title: 'Excitación periódica',
    what: 'Una fuerza periódica cualquiera es una suma de armónicos (serie de Fourier). Por ser lineal, el sistema responde a cada armónico por separado.',
    equation: 'F(t) = a₀/2 + Σ [aₙcos(nω₀t) + bₙsin(nω₀t)],   x(t) = Σ xₙ(t)',
    watch: [
      'La onda cuadrada solo tiene armónicos impares, con amplitud 4A/(nπ).',
      'El sistema amplifica el armónico más cercano a ωₙ y atenúa los demás.',
      'La ficha "Armónico dominante" dice cuál manda en la respuesta.',
    ],
    experiments: [
      { label: 'Espectro de la onda cuadrada', set: {}, tab: 'spectrum',
        expect: 'Solo aparecen 1, 3 y 5 Hz, cada uno más pequeño: 4A/π, 4A/(3π), 4A/(5π).' },
      { label: 'Sintoniza con el tercer armónico', set: { 'p-m': 1, 'p-k': 355 }, tab: 'response',
        expect: 'ωₙ = 18.84 rad/s coincide con 3 Hz. La masa oscila tres veces por cada periodo de la fuerza: el armónico dominante es 3·f.' },
      { label: 'Diente de sierra', set: { 'p-type': 'sawtooth' }, tab: 'spectrum',
        expect: 'Aparecen todos los armónicos, pares e impares, decreciendo como 1/n.' },
      { label: 'Fenómeno de Gibbs', set: { 'p-N': 50 }, tab: 'signal',
        expect: 'Con 50 armónicos la reconstrucción se pega a la onda, pero junto a cada salto queda un sobrepaso de cerca del 9 % del salto (11.8 contra 10) que no desaparece al sumar más términos.' },
    ],
  },
  {
    route: 'nivel1/respuesta-impulso',
    title: 'Respuesta a impulso',
    what: 'La respuesta a un golpe, h(t), caracteriza al sistema. Con la integral de Duhamel se obtiene la respuesta a cualquier fuerza.',
    equation: 'h(t) = e^(−ζωₙt)·sin(ω_d t)/(m·ω_d),   x(t) = ∫ F(τ)·h(t − τ) dτ',
    watch: [
      'La pestaña Respuesta compara Duhamel con una integración RK4 independiente (línea naranja punteada): deben coincidir.',
      'Para el impulso, F₀ es el impulso Î en N·s; para el escalón, una fuerza en N; para la rampa, N/s.',
    ],
    experiments: [
      { label: 'Respuesta al impulso', set: {}, tab: 'impulse',
        expect: 'Una senoide que decae con ζ = 0.2. Su primer pico es cerca de Î/(m·ω_d), reducido por el amortiguamiento.' },
      { label: 'Escalón: factor dinámico', set: { 'p-type': 'step' }, tab: 'response',
        expect: 'La respuesta sube hasta 0.305 m y se asienta en F₀/k = 0.2 m: un escalón carga 1.5 veces más que la misma fuerza aplicada lento.' },
      { label: 'Escalón sin amortiguamiento', set: { 'p-type': 'step', 'p-c': 0 }, tab: 'response',
        expect: 'Oscila entre 0 y 0.4 m: el factor dinámico es exactamente 2.' },
    ],
  },
  {
    route: 'nivel1/transmisibilidad',
    title: 'Transmisibilidad',
    what: 'Qué fracción de la fuerza de una máquina pasa a la base (o del movimiento de la base a la máquina). Es la base del diseño de aisladores.',
    equation: 'TR = √(1 + (2ζr)²) / √((1 − r²)² + (2ζr)²)',
    watch: [
      'Todas las curvas valen 1 en r = √2: solo hay aislamiento por encima de ese punto.',
      'Bajo √2 el amortiguamiento ayuda; por encima, empeora el aislamiento.',
    ],
    experiments: [
      { label: 'El punto de cruce', set: { 'p-rmax': 2 }, tab: 'trans',
        expect: 'Todas las curvas pasan por TR = 1 en r = 1.414, sin importar ζ.' },
      { label: 'Aislamiento en decibeles', set: { 'p-rmax': 6 }, tab: 'db',
        expect: 'En r = 6, sin amortiguamiento TR = −31 dB; con ζ = 0.5 solo −15 dB. Un aislador muy amortiguado aísla peor a alta frecuencia.' },
    ],
  },

  // ===== Nivel 2 =====
  {
    route: 'nivel2/dos-gdl-libre',
    title: 'Vibración libre de 2 GDL',
    what: 'Dos masas acopladas por resortes. Tienen dos frecuencias naturales y dos formas de modo; cualquier movimiento libre es una mezcla de ambas.',
    equation: '[M]{x″} + [K]{x} = 0,   det([K] − ω²[M]) = 0',
    watch: [
      'Con los valores iniciales ω₁ = 5 y ω₂ = 10 rad/s, con formas {1, 2} y {1, −1}.',
      'En el modo 1 las masas se mueven juntas; en el modo 2, en oposición.',
      'La pestaña Modos dibuja ambas formas.',
    ],
    experiments: [
      { label: 'Solo el modo 1', set: { 'p-x20': 0.2 },
        expect: 'Con x₂ = 2·x₁ las masas parten en la forma del modo 1 y oscilan juntas a una sola frecuencia, 5 rad/s.' },
      { label: 'Solo el modo 2', set: { 'p-x20': -0.1 },
        expect: 'Con x₂ = −x₁ oscilan en oposición, solo a 10 rad/s.' },
      { label: 'Pulsaciones: intercambio de energía', set: { 'p-m1': 1, 'p-m2': 1, 'p-k1': 100, 'p-k2': 5, 'p-k3': 100 },
        expect: 'Un acople débil separa poco las frecuencias (10 y 10.49 rad/s). La energía pasa de una masa a la otra y vuelve cada 12.9 s.' },
    ],
  },
  {
    route: 'nivel2/dos-gdl-forzada',
    title: 'Vibración forzada de 2 GDL',
    what: 'Una fuerza armónica sobre la masa 1. La respuesta en frecuencia tiene dos resonancias y, entre ellas, una antirresonancia.',
    equation: '([K] − ω²[M] + iω[C]){X} = {F}',
    watch: [
      'Las resonancias están en 5 y 10 rad/s.',
      'La masa 1 casi no se mueve en ω = √(k₂/m₂) = 7.07 rad/s: la masa 2 actúa como absorsor.',
      'El punto "Actual" en la FRF marca la frecuencia elegida.',
    ],
    experiments: [
      { label: 'Respuesta en frecuencia', set: {}, tab: 'frf',
        expect: 'Dos picos en 5 y 10 rad/s y un valle profundo de la masa 1 en 7.07 rad/s.' },
      { label: 'En la antirresonancia', set: { 'p-w': 7.1 }, tab: 'time',
        expect: 'La masa 1 se mueve unas ocho veces menos que la masa 2, que oscila en contra de la fuerza y la cancela.' },
      { label: 'Segunda resonancia', set: { 'p-w': 10 }, tab: 'time',
        expect: 'Las masas vibran en oposición, con la forma del modo 2.' },
    ],
  },
  {
    route: 'nivel2/absorsor-vibraciones',
    title: 'Absorsor de vibraciones',
    what: 'Una masa pequeña con su resorte, sintonizada a la frecuencia molesta, detiene a la máquina. A cambio aparecen dos resonancias nuevas.',
    equation: 'Sintonía: k₂/m₂ = ω²,   X₂ = −F₀/k₂',
    watch: [
      'Los valores iniciales ponen la máquina justo en su resonancia (10 rad/s) y el absorsor sintonizado ahí.',
      'Sin absorsor la amplitud sería infinita; con él, la masa principal queda quieta.',
      'μ = m₂/m₁ = 0.1 fija cuánto se separan las dos resonancias nuevas.',
    ],
    experiments: [
      { label: 'Absorsor sintonizado', set: {}, tab: 'time',
        expect: 'La ficha |X₁| con absorsor da 0: en régimen estacionario la máquina queda quieta y la masa 2 oscila con F₀/k₂ = 0.1 m en contra de la fuerza. Sin ningún amortiguamiento, la gráfica de tiempo conserva para siempre la vibración de arranque.' },
      { label: 'Las dos resonancias nuevas', set: { 'p-w': 8.6 }, tab: 'frf',
        expect: 'Con μ = 0.1 aparecen picos en 8.57 y 11.69 rad/s. Con ω = 8.6 la máquina queda encima del primero.' },
      { label: 'Diseño óptimo de Den Hartog', set: {}, click: 'btn-denhartog', tab: 'frf',
        expect: 'Ajusta k₂ y c₂ para que las dos crestas queden a la misma altura (4.58 veces la deflexión estática): el mejor compromiso cuando la frecuencia varía.' },
    ],
  },

  // ===== Nivel 3 =====
  {
    route: 'nivel3/n-gdl-matricial',
    title: 'Análisis matricial de N GDL',
    what: 'Una cadena de N masas iguales. Se arman las matrices de masa y rigidez y se resuelve el problema de valores propios.',
    equation: '[K]{φ} = ω²[M]{φ}',
    watch: [
      'Con N = 3 y extremo libre: 4.45, 12.47 y 18.02 rad/s.',
      'La pestaña Matrices muestra [M] diagonal y [K] tridiagonal: cada masa solo toca a sus vecinas.',
      'Las frecuencias nunca superan 2√(k/m) = 20 rad/s.',
    ],
    experiments: [
      { label: 'Ocho masas', set: { 'p-N': '8' }, tab: 'spectrum',
        expect: 'Ocho frecuencias entre 1.85 y 19.66 rad/s, cada vez más juntas cerca del límite de 20 rad/s.' },
      { label: 'Fija el otro extremo', set: { 'p-N': '8', 'p-bc': 'fixed' }, tab: 'spectrum',
        expect: 'La más baja sube de 1.85 a 3.47 rad/s; la más alta casi no cambia (19.70).' },
      { label: 'Mira las matrices', set: {}, tab: 'matrices',
        expect: '[K] tiene 2k en la diagonal salvo la última masa, que solo tiene un resorte, y −k junto a la diagonal.' },
    ],
  },
  {
    route: 'nivel3/modos-vibracion',
    title: 'Modos de vibración',
    what: 'Las formas de modo de una cadena empotrada en un extremo y libre en el otro, y su ortogonalidad.',
    equation: '{φᵢ}ᵀ[M]{φⱼ} = 0  y  {φᵢ}ᵀ[K]{φⱼ} = 0  para i ≠ j',
    watch: [
      'El modo n cambia de signo n − 1 veces a lo largo de la cadena (tiene n − 1 nodos).',
      'La pestaña Ortogonalidad muestra ΦᵀMΦ y ΦᵀKΦ: fuera de la diagonal todo es cero.',
    ],
    experiments: [
      { label: 'Todos los modos', set: {}, tab: 'all-modes',
        expect: 'El modo 1 se mueve todo hacia el mismo lado; los superiores alternan de signo.' },
      { label: 'Un modo alto', set: { 'p-N': '5', 'p-mode': '3' }, tab: 'single-mode',
        expect: 'El modo 3 de 5 masas cruza el cero dos veces: tiene dos nodos.' },
      { label: 'Ortogonalidad', set: {}, tab: 'ortho',
        expect: 'Las matrices modales son diagonales: cada modo vibra por su cuenta, que es lo que permite el análisis modal.' },
    ],
  },
  {
    route: 'nivel3/analisis-modal',
    title: 'Análisis modal',
    what: 'La respuesta se calcula como suma de modos independientes. Con pocos modos se ahorra cálculo; el truncamiento mide qué se pierde.',
    equation: '{x} = Σ {φᵣ}·qᵣ(t),   qᵣ″ + 2ζᵣωᵣqᵣ′ + ωᵣ²qᵣ = {φᵣ}ᵀ{F}/Mᵣ',
    watch: [
      'Las fichas dan el factor de participación Γ y la masa efectiva de cada modo: 91.4 %, 7.5 % y 1.1 %.',
      'La masa efectiva suma 100 % con todos los modos. En análisis sísmico se suelen incluir modos hasta cubrir el 90 %.',
    ],
    experiments: [
      { label: 'Un solo modo', set: { 'p-nmodes': '1' }, tab: 'error',
        expect: 'El error RMS es de 14 % aunque el modo 1 tiene el 91 % de la masa: da la forma general y los modos altos corrigen los detalles.' },
      { label: 'Excita el modo 2 con un solo modo', set: { 'p-nmodes': '1', 'p-wexc': 12.5 }, tab: 'error',
        expect: 'Ahora la fuerza está en ω₂ = 12.47 rad/s y el modo 2 no está incluido: el error sube a casi 100 %. Qué modos sobran depende de la frecuencia de excitación.' },
      { label: 'Seis masas', set: { 'p-N': '6' },
        expect: 'La masa efectiva se reparte 87.0, 8.9, 2.7, 1.0, 0.4 y 0.1 %: dos modos ya cubren el 96 %.' },
    ],
  },

  // ===== Nivel 4 =====
  {
    route: 'nivel4/cuerda-vibrante',
    title: 'Cuerda vibrante',
    what: 'Una cuerda tensa entre dos apoyos, el primer sistema continuo. Tiene infinitos modos y sus frecuencias son múltiplos enteros de la primera.',
    equation: 'T·∂²y/∂x² = ρ·∂²y/∂t²,   c = √(T/ρ),   fₙ = n·c/(2L)',
    watch: [
      'Con los valores iniciales c = 14.14 m/s y f₁ = 7.07 Hz.',
      'Dónde se pulsa la cuerda decide qué modos aparecen: un modo con nodo en ese punto no se excita.',
    ],
    experiments: [
      { label: 'Pulsada en el centro', set: {}, tab: 'spectrum',
        expect: 'Solo aparecen los modos impares: los pares tienen un nodo en el centro.' },
      { label: 'Pulsada cerca del extremo', set: { 'p-xp': 0.2, 'p-Nmodes': 20 }, tab: 'spectrum',
        expect: 'Ahora aparecen los pares, pero faltan los modos 5, 10, 15 y 20, que tienen nodo en x = 0.2·L. Así cambia el timbre de una guitarra.' },
      { label: 'Cuadruplica la tensión', set: { 'p-T': 400 },
        expect: 'c y todas las frecuencias se duplican: f₁ = 14.14 Hz. Así se afina una cuerda.' },
    ],
  },
  {
    route: 'nivel4/viga-euler',
    title: 'Viga de Euler-Bernoulli',
    what: 'Vibración a flexión de una viga. A diferencia de la cuerda, las frecuencias no son múltiplos enteros y dependen mucho de los apoyos.',
    equation: 'EI·∂⁴w/∂x⁴ + ρA·∂²w/∂t² = 0,   ωₙ = (βₙL)²·√(EI/(ρA·L⁴))',
    watch: [
      'Simplemente apoyada: ω₁ = 69.8 rad/s y las frecuencias crecen como 1 : 4 : 9 : 16.',
      'La ficha ω₂/ω₁ resume cómo cambia la relación con los apoyos.',
    ],
    experiments: [
      { label: 'Voladizo', set: { 'p-bc': 'cantilever' }, tab: 'modes',
        expect: 'ω₂/ω₁ = 6.27 y la tercera está 17.5 veces arriba. Es el caso de un álabe o una tubería en ménsula.' },
      { label: 'Biempotrada', set: { 'p-bc': 'clamped-clamped' }, tab: 'modes',
        expect: 'ω₂/ω₁ = 2.76: empotrar los dos extremos sube la primera frecuencia más que las otras.' },
      { label: 'Cuadruplica EI', set: { 'p-EI': 400 },
        expect: 'Todas las frecuencias se duplican: ω crece con √(EI).' },
    ],
  },
  {
    route: 'nivel4/barra-longitudinal',
    title: 'Barra longitudinal',
    what: 'Ondas de compresión a lo largo de una barra. Las frecuencias son muy altas porque la velocidad de onda del metal es de varios km/s.',
    equation: 'E·∂²u/∂x² = ρ·∂²u/∂t²,   c = √(E/ρ)',
    watch: [
      'Aluminio (E = 70 GPa, ρ = 2700 kg/m³): c = 5092 m/s.',
      'Fija-libre: fₙ = (2n − 1)·c/(4L), relaciones 1 : 3 : 5 : 7.',
    ],
    experiments: [
      { label: 'Cambia a acero', set: { 'p-E': 210, 'p-rho': 7800 },
        expect: 'c = 5189 m/s, casi igual que el aluminio: el acero es tres veces más rígido pero también casi tres veces más denso.' },
      { label: 'Fija en los dos extremos', set: { 'p-bc': 'fixed-fixed' }, tab: 'modes',
        expect: 'f₁ = c/(2L) = 2546 Hz y la serie es 1 : 2 : 3 : 4, como en la cuerda.' },
      { label: 'Libre-libre', set: { 'p-bc': 'free-free' }, tab: 'modes',
        expect: 'Las frecuencias son las mismas que fija-fija (2546 Hz), pero ahora los extremos son los que más se mueven. Existe además un modo de cuerpo rígido a 0 Hz que no se dibuja.' },
    ],
  },

  // ===== Nivel 5 =====
  {
    route: 'nivel5/vibracion-no-lineal',
    title: 'Vibración no lineal',
    what: 'Tres sistemas donde la superposición ya no vale: el resorte de Duffing, el péndulo a grandes ángulos y la fricción seca de Coulomb.',
    equation: 'm·x″ + c·x′ + k·x + α·x³ = F₀·cos(ωt)',
    watch: [
      'La línea punteada de la gráfica de tiempo es el sistema lineal equivalente, para comparar.',
      'El mapa de Poincaré toma un punto por cada periodo de la fuerza, ya sin transitorio: un punto es respuesta periódica, una nube es caos.',
    ],
    experiments: [
      { label: 'Duffing periódico', set: {}, tab: 'poincare',
        expect: 'Todos los puntos de Poincaré caen en el mismo lugar: la respuesta se repite cada periodo.' },
      { label: 'Duffing caótico', set: { 'p-k': 1, 'p-alpha': 5, 'p-F0': 20, 'p-w': 1.2 }, tab: 'poincare',
        expect: 'Los puntos forman una nube con estructura: la respuesta nunca se repite. Cambia x₀ de 0.5 a 0.6 y la historia en el tiempo es otra.' },
      { label: 'Péndulo a gran amplitud', set: { 'p-type': 'pendulum', 'p-c': 0, 'p-F0': 0, 'p-x0': 3 }, tab: 'time',
        expect: 'Desde 3 rad el periodo es 5.16 s, contra 2.01 s para ángulos pequeños: la frecuencia depende de la amplitud.' },
      { label: 'Fricción seca', set: { 'p-type': 'coulomb', 'p-c': 0, 'p-F0': 0, 'p-alpha': 3, 'p-x0': 1 }, tab: 'time',
        expect: 'La amplitud cae 2μN/k = 0.3 m en cada media oscilación, en línea recta y no exponencial, y la masa se queda pegada en x = −0.1 m.' },
    ],
  },
  {
    route: 'nivel5/vibracion-aleatoria',
    title: 'Vibración aleatoria',
    what: 'Una fuerza aleatoria estacionaria descrita por su densidad espectral (PSD). Ya no hay una respuesta única sino una estadística: el valor RMS σ.',
    equation: 'S_xx(ω) = |H(ω)|²·S_FF(ω),   σ² = π·S₀/(k·c) para ruido blanco',
    watch: [
      'Con los valores iniciales σ = 0.056 m; el histograma es gaussiano y casi todo queda dentro de ±3σ.',
      'La respuesta se concentra cerca de ωₙ: el sistema filtra el ruido.',
    ],
    experiments: [
      { label: 'Histograma y 3σ', set: {}, tab: 'hist',
        expect: 'La campana de Gauss teórica y el histograma de la muestra coinciden.' },
      { label: 'Más amortiguamiento', set: { 'p-zeta': 0.2 },
        expect: 'σ baja a 0.028 m: cuadruplicar ζ divide σ entre 2, porque σ crece con 1/√ζ.' },
      { label: 'Sistema más rígido', set: { 'p-wn': 20 },
        expect: 'σ baja a 0.0198 m, con ωₙ^(−3/2).' },
      { label: 'Otra realización', set: {}, click: 'btn-realizacion', tab: 'time',
        expect: 'La señal es distinta pero σ casi no cambia: lo que se repite es la estadística, no la forma de onda.' },
    ],
  },
  {
    route: 'nivel5/rotor-desbalanceado',
    title: 'Rotor desbalanceado (Jeffcott)',
    what: 'Un disco con desbalance sobre un eje flexible. Es el modelo base del diagnóstico de maquinaria: amplitud y fase 1X contra velocidad.',
    equation: 'X = (m·e/m)·r² / √((1 − r²)² + (2ζr)²),   r = Ω/ωₙ',
    watch: [
      'La velocidad crítica es 302 RPM. La fase pasa por 90° justo ahí.',
      'Muy por encima de la crítica el rotor gira sobre su centro de masa y la amplitud tiende a m·e/m.',
      'La pestaña Órbita muestra el sentido de precesión.',
    ],
    experiments: [
      { label: 'Debajo de la crítica', set: { 'p-rpm': 250 }, tab: 'bode',
        expect: 'La fase va 9.4° detrás de la marca de desbalance: el punto alto casi coincide con la masa pesada.' },
      { label: 'En la crítica', set: { 'p-rpm': 300 }, tab: 'polar',
        expect: 'La amplitud es máxima y el retraso llega a 78°, acercándose a 90° en 302 RPM. En el diagrama polar es el punto más alejado del origen.' },
      { label: 'Muy por encima', set: { 'p-rpm': 1500 }, tab: 'bode',
        expect: 'Retraso de 179° y amplitud de unos 5200 µm, cerca de m·e/m = 5000 µm: el punto alto está opuesto a la masa pesada.' },
      { label: 'Apoyos anisótropos', set: { 'p-aniso': 2, 'p-rpm': 360 }, tab: 'orbit',
        expect: 'La crítica se divide en dos (302 y 427 RPM). Entre ellas la órbita gira al revés del rotor: precesión inversa.' },
    ],
  },
  ...TOUR_LABS_6_9,
];
