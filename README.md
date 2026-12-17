# Vibropedia

Simuladores interactivos de vibraciones mecánicas: 18 simuladores en 5 niveles,
desde el sistema masa-resorte hasta rotores desbalanceados, vibración aleatoria
y vibración no lineal. Cada simulador tiene animación, controles en vivo y
gráficas.

| Nivel | Simuladores |
|-------|-------------|
| 1. Un grado de libertad | Masa-resorte, masa-resorte-amortiguador, excitación armónica, excitación periódica (Fourier), respuesta al impulso (Duhamel), transmisibilidad |
| 2. Dos grados de libertad | Vibración libre, vibración forzada, absorsor dinámico (con óptimo de Den Hartog) |
| 3. Varios grados de libertad | Análisis matricial, modos de vibración, análisis modal (masa modal efectiva) |
| 4. Sistemas continuos | Cuerda, viga de Euler-Bernoulli, barra en vibración longitudinal |
| 5. Avanzado | Vibración no lineal (Duffing, péndulo, Coulomb), vibración aleatoria (PSD), rotor desbalanceado (Jeffcott) |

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

## Tour guiado

El botón **Iniciar tour guiado** de la página de inicio, o **Tour** en la barra
superior, abre un panel que recorre los 18 laboratorios en orden. En cada uno
explica qué modela, la ecuación, qué observar y propone de 2 a 4 experimentos.
El botón **Probar** de cada experimento devuelve el laboratorio a sus valores
iniciales, pone los valores del experimento, abre la gráfica indicada y resalta
los controles que cambió. Lo que el texto dice que vas a ver (frecuencias,
amplitudes, fases) está comprobado contra el propio simulador en las pruebas.

El panel se puede minimizar o cerrar, sigue al usuario si abre otro
laboratorio desde el menú y recuerda dónde quedó. El contenido está en
`js/tour/tour-content.js`.

## Generar el archivo único

Requiere [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm run build          # crea dist/Vibropedia.html
npm run test:single    # revisa que el archivo no dependa de nada externo
```

`scripts/build-single.mjs` hace tres cosas:

- empaqueta `js/app.js` y los 18 simuladores con esbuild en un solo script
  (los `import()` dinámicos se resuelven al construir);
- inserta Plotly 2.27.0 (paquete *cartesian*, el que cubre las gráficas que se
  usan) desde `node_modules`, la misma versión que usa `index.html` por CDN;
- inserta las tres hojas de estilo.

## Desarrollo

```bash
npm start      # servidor en http://localhost:8080 (abre el navegador)
npm test       # pruebas de física, de humo y del tour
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
- `tests/smoke.test.mjs`: monta cada simulador en un DOM simulado (jsdom),
  recorre todas las opciones y los extremos de los deslizadores, y revisa que
  ninguna gráfica tenga NaN o infinito.
- `tests/tour.test.mjs`: aplica cada experimento del tour y revisa que los
  controles existan, que los valores estén en rango y que el panel funcione
  dentro de la app.
- `tests/single-file.test.mjs`: revisa `dist/Vibropedia.html`.

GitHub Actions (`.github/workflows/ci.yml`) corre las pruebas, construye el
archivo único y lo publica como artefacto en cada push y cada PR.

### Estructura

```
index.html            versión de desarrollo
css/                  estilos (tema oscuro)
js/app.js             enrutador por hash y menú; LOADERS lista los simuladores
js/engine/            cálculo puro (RK4, autovalores, Fourier, PSD, rotor, ...)
js/ui/                controles, gráficas (Plotly), animaciones (Canvas) y tour
js/tour/              textos y experimentos del tour guiado
js/simulators/nivelN/ un archivo por simulador
scripts/              construcción del archivo único
tests/                pruebas (node:test)
```

Para añadir un simulador: crea `js/simulators/nivelN/<id>.js` (exporta una
función `mount(container)` que devuelve la limpieza), agrégalo a `LEVELS` y a
`LOADERS` en `js/app.js`, añade su parada en `js/tour/tour-content.js` y corre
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
