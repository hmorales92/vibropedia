# Vibropedia

Profesor interactivo de vibraciones mecánicas: 31 laboratorios en 9 niveles,
desde el sistema masa-resorte hasta diagnóstico de fallas, rotodinámica y
pruebas modales. En cada laboratorio se **lee** la teoría, se **simula** con
experimentos guiados y se **verifica** lo aprendido con preguntas que se
responden usando el propio simulador.

| Nivel | Simuladores |
|-------|-------------|
| 1. Un grado de libertad | Masa-resorte, masa-resorte-amortiguador, excitación armónica, excitación periódica (Fourier), respuesta al impulso (Duhamel), transmisibilidad |
| 2. Dos grados de libertad | Vibración libre, vibración forzada, absorsor dinámico (con óptimo de Den Hartog) |
| 3. Varios grados de libertad | Análisis matricial, modos de vibración, análisis modal (masa modal efectiva) |
| 4. Sistemas continuos | Cuerda, viga de Euler-Bernoulli, barra en vibración longitudinal |
| 5. Avanzado | Vibración no lineal (Duffing, péndulo, Coulomb), vibración aleatoria (PSD), rotor desbalanceado (Jeffcott) |
| 6. Señales y medición | Muestreo, aliasing y FFT (ventanas, fugas, promedios); desplazamiento, velocidad y aceleración según la frecuencia |
| 7. Diagnóstico de fallas | Firmas en el rotor (desbalance, desalineación, holgura, roce: espectro, forma de onda y órbita); rodamientos (BPFO, BPFI, BSF, FTF y envolvente); engranes y bandas laterales; severidad ISO 20816 |
| 8. Rotodinámica | Efecto giroscópico y diagrama de Campbell; oil whirl y oil whip; balanceo en uno y dos planos (coeficientes de influencia); vibración torsional |
| 9. Pruebas y control | Prueba de impacto (FRF H1 y coherencia); medir el amortiguamiento (decremento logarítmico y medio ancho de banda); aislamiento de vibraciones |

## Cómo usarlo: un solo archivo

`Vibropedia.html` es la aplicación completa en un archivo. No necesita
internet ni instalar nada.

1. Descarga `Vibropedia.html`: en GitHub, pestaña **Actions**, abre la última
   ejecución correcta de **CI** y baja el artefacto **Vibropedia-html** (viene
   en un .zip; descomprímelo).
2. Haz doble clic en `Vibropedia.html`. Se abre en el navegador (Chrome, Edge
   o Firefox).

Puedes copiarlo a una memoria USB o enviarlo por correo; funciona igual en
cualquier computador. `iniciar.bat` también lo abre si está en la misma carpeta.

## El profesor interactivo

El botón **Aprender** de la barra superior, o **Empezar a aprender** en la
página de inicio, abre un panel que recorre los 31 laboratorios en orden. Cada
laboratorio tiene tres pestañas:

1. **Leer**: la teoría con sus ecuaciones, los supuestos didácticos del modelo
   y las referencias (Rao, Ewins, Den Hartog, Muszynska, Randall, API 684,
   ISO 20816, entre otras).
2. **Simular**: qué observar y de 2 a 4 experimentos. El botón **Probar**
   devuelve el laboratorio a sus valores iniciales, pone los valores del
   experimento, abre la gráfica indicada y resalta los controles que cambió.
   Lo que el texto dice que vas a ver está comprobado contra el simulador en
   las pruebas.
3. **Verificar**: de 3 a 4 preguntas (97 en total) de opción múltiple o
   numéricas. Al menos una por laboratorio se responde leyendo el simulador.
   Con el 70 % de aciertos el laboratorio queda aprobado; el progreso se guarda
   en el navegador y se ve en el menú y en la página de inicio.

El panel se puede minimizar o cerrar, sigue al usuario si abre otro
laboratorio desde el menú y recuerda dónde quedó.

### Herramientas de cada laboratorio

- **Guardar referencia**: congela la corrida actual y la dibuja punteada en las
  gráficas para comparar con la siguiente.
- **CSV** y **PNG**: exportan los datos o la imagen de la gráfica visible.
- **SI / imperial** y **es / en** en la barra superior: cambian las unidades
  que se muestran y el idioma de toda la interfaz, el tour y las lecciones.

### Contenido

- Lecciones y preguntas: `js/lessons/nivelN.js`. Las ecuaciones se escriben en
  LaTeX y se convierten a MathML con `npm run math` (genera
  `js/lessons/math.generated.js`; las pruebas fallan si quedó desactualizado).
- Experimentos del tour: `js/tour/tour-content.js` y `js/tour/tour-labs-6-9.js`;
  versión en inglés en `js/tour/tour-content-en.js`.
- Traducción de la interfaz: `js/i18n/en.js` (diccionario y reglas).
## Generar el archivo único

Requiere [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm run build          # crea dist/Vibropedia.html
npm run test:single    # revisa que el archivo no dependa de nada externo
```

`scripts/build-single.mjs` hace tres cosas:

- empaqueta `js/app.js` y los 31 simuladores con esbuild en un solo script
  (los `import()` dinámicos se resuelven al construir);
- inserta Plotly 2.27.0 (paquete *cartesian*, el que cubre las gráficas que se
  usan) desde `node_modules`, la misma versión que usa `index.html` por CDN;
- inserta las hojas de estilo que enlaza `index.html`.

## Desarrollo

```bash
npm start      # servidor en http://localhost:8080 (abre el navegador)
npm test       # física, diagnóstico, lecciones, humo, tour e inglés
npm run math   # regenera el MathML de las lecciones tras editar una ecuación
```

La versión de desarrollo (`index.html`) carga los módulos ES por separado y
Plotly desde el CDN, así que necesita un servidor local e internet. No se
puede abrir `index.html` con doble clic porque los navegadores bloquean los
módulos ES en `file://`; para eso está el archivo único.

### Pruebas

- `tests/physics.test.mjs`: compara los motores de cálculo con soluciones
  exactas (varianza de ruido blanco, respuesta de Jeffcott, óptimo de Den
  Hartog, decremento de Coulomb, convolución de Duhamel, series de Fourier,
  masas modales efectivas, estabilidad del paso de integración, etc.).
- `tests/diagnostics.test.mjs`: motores nuevos contra valores exactos o de
  libro (frecuencias de rodamiento, aliasing y fugas de ventana, Campbell y
  velocidades críticas, umbral de oil whip, balanceo por coeficientes de
  influencia, frecuencias torsionales, decremento logarítmico, transmisibilidad).
- `tests/lessons.test.mjs`: cada laboratorio tiene lección en ambos idiomas,
  referencias y preguntas válidas, y el MathML está al día.
- `tests/i18n.test.mjs`: monta cada laboratorio en inglés y revisa que no
  queden textos en español.
- `tests/smoke.test.mjs`: monta cada simulador en un DOM simulado (jsdom),
  recorre todas las opciones y los extremos de los deslizadores, y revisa que
  ninguna gráfica tenga NaN o infinito.
- `tests/tour.test.mjs`: aplica cada experimento del tour y revisa que los
  controles existan, que los valores estén en rango y que el panel (Leer,
  Simular, Verificar, progreso) funcione dentro de la app.
- `tests/single-file.test.mjs`: revisa `dist/Vibropedia.html`.

GitHub Actions (`.github/workflows/ci.yml`) corre las pruebas, construye el
archivo único y lo publica como artefacto en cada push y cada PR.

### Estructura

```
index.html            versión de desarrollo
css/                  estilos (tema oscuro)
js/app.js             enrutador por hash y menú; LOADERS lista los simuladores
js/engine/            cálculo puro (RK4, autovalores, Fourier, PSD, rotor, ...)
js/ui/                controles, gráficas, animaciones, profesor, unidades, ajustes
js/lessons/           lecciones, supuestos, referencias y preguntas
js/tour/              experimentos del tour (es y en)
js/i18n/              traducción al inglés
js/simulators/nivelN/ un archivo por simulador
scripts/              construcción del archivo único
tests/                pruebas (node:test)
```

Para añadir un simulador: crea `js/simulators/nivelN/<id>.js` (exporta una
función `mount(container)` que devuelve la limpieza), agrégalo a `LEVELS` y a
`LOADERS` en `js/app.js`, añade su parada en el tour (y en
`tour-content-en.js`), su lección en `js/lessons/`, corre `npm run math` y
`npm test`.

## Convenciones de cálculo

- **Integración**: RK4 explícito. El paso se elige con la frecuencia o la raíz
  más rápida del sistema (ω·dt ≤ 0.1) y se alinea con el periodo de la fuerza
  para que las secciones de Poincaré y el keyphasor caigan en puntos
  integrados (`js/engine/timestep.js`).
- **Vibración aleatoria**: S_FF es una PSD bilateral en N²·s/rad (convención
  de Rao): σx² = π·S0/(k·c). También se muestra la PSD unilateral en Hz,
  G(f) = 4π·S0, que es la que entregan los analizadores.
- **Rotor**: modelo de Jeffcott con giro antihorario; amplitudes 0-pico; la
  fase es el retraso de la respuesta respecto a la marca de fase.
- **Diagnóstico**: las firmas de fallas, las amplitudes de los ejemplos y los
  límites de zona ISO 20816 que se muestran son valores didácticos; cada
  lección dice qué cifras son supuestos y cuáles vienen de la norma o del libro.
