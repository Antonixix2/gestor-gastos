# Mis gastos

App web para llevar las cuentas personales: apuntas ingresos y gastos, y ves de un vistazo en qué se va el dinero y cuánto te queda a fin de mes.

**Pruébala aquí: [antonixix2.github.io/gestor-gastos](https://antonixix2.github.io/gestor-gastos/)**

Hecha con **HTML, CSS y JavaScript sin librerías ni frameworks**. Las gráficas están dibujadas a mano con la API de Canvas y los datos se guardan en el `localStorage` del navegador. Se puede **instalar en el móvil** y funciona **sin conexión**.

![Pantalla principal: círculo de gastos con el desglose de una categoría](capturas/principal.png)

## Funcionalidades

**Apuntar**
- **Ingresos y gastos** con concepto, importe, fecha y categoría. Se pueden editar y borrar (con «Deshacer» durante unos segundos).
- **Autocompletar**: al escribir el concepto te propone los que ya has usado y pone la categoría de la última vez.
- **Gastos fijos**: lo que se repite cada mes (alquiler, Netflix, la nómina…) se apunta solo.
- **Categorías propias** con su color.

**Ver en qué se va el dinero**
- **Círculo de quesitos** con lo que has gastado en cada categoría y, en verde, lo que te queda. Al pasar el ratón por un quesito se ve el desglose de esa categoría; al hacer clic, la lista se filtra.
- **Consulta por meses**, con una frase que compara el gasto con el mes anterior.
- **Previsión de fin de mes**: «a este ritmo acabarás el mes gastando unos X €», con aviso si vas a gastar más de lo que has ingresado.
- **Gráfica de los últimos 6 meses** (ingresos frente a gastos). Haciendo clic en un mes se salta a él.
- **Historial completo**: buscador (sin importar mayúsculas ni tildes) y filtros por fechas, tipo, categoría e importe, ordenando por fecha o por importe.
- **Estadísticas del año**: ingresado, gastado y ahorrado, gasto medio al mes, el mes con más y con menos gasto, el gasto más grande, el ahorro acumulado y el reparto por categorías.

**Ahorrar**
- **Presupuestos** por categoría: barra de progreso y aviso al acercarte (80 %) o pasarte del límite.
- **Objetivos de ahorro**: una meta con cantidad y fecha límite a la que vas apartando dinero. Muestra el progreso y cuánto tendrías que ahorrar al mes para llegar a tiempo.
- **Lo que sobra, a un objetivo**: al mirar un mes ya terminado en el que te sobró dinero, te propone pasarlo a uno de tus objetivos.

**Tus datos**
- **Copia de seguridad** de todo (movimientos, presupuestos, fijos, categorías y objetivos) en un JSON. Al cargarla se junta con lo que ya hay, sin borrar ni duplicar nada.
- **Exportar a Excel** en CSV (separado por `;`, con coma decimal y los gastos en negativo para poder sumar la columna).

**En cualquier sitio**
- Se adapta al **móvil** y se puede **instalar** como una app (PWA). Funciona **sin conexión**.
- **Modo oscuro** automático, según el ajuste del sistema.
- **Accesible con el teclado**: el círculo, la leyenda y las barras se recorren con las flechas e Intro, y un lector de pantalla lee las cifras.

| Objetivos, fijos y últimos meses | Estadísticas del año |
| --- | --- |
| ![Objetivo de ahorro, gastos fijos y gráfica de barras](capturas/objetivos-y-meses.png) | ![Estadísticas del año con el reparto por categorías](capturas/estadisticas.png) |

| Historial con filtros | Modo oscuro | En el móvil |
| --- | --- | --- |
| ![Historial filtrado por gastos de más de 40 €](capturas/historial.png) | ![La app en modo oscuro](capturas/modo-oscuro.png) | ![La app en un móvil](capturas/movil.png) |

## Cómo usarla

El código usa **módulos de JavaScript** (`import` / `export`), y los navegadores no los cargan si abres `index.html` con doble clic (`file://`). Hay que servir la carpeta con un servidor local, por ejemplo:

- **VS Code**: extensión *Live Server* → clic derecho en `index.html` → *Open with Live Server*.
- **Python**: `python -m http.server 5500` dentro de la carpeta y abrir `http://localhost:5500`.
- **Node**: `npx serve .`

Si está vacía, el botón «Poner datos de ejemplo» rellena tres meses para probarla.

## Tests

Los cálculos (fechas, validación de datos, fijos, previsión, autocompletar, CSV, estadísticas, objetivos y copias de seguridad) tienen tests con el *test runner* que trae Node, sin instalar nada:

```
npm test
```

Hace falta Node 22 o superior.

## Estructura

```
index.html            Estructura de la página
manifest.webmanifest  Datos para instalarla como app (nombre, iconos, colores)
sw.js                 Service worker: la guarda en caché para usarla sin conexión
css/styles.css        Estilos con variables CSS (modo claro y oscuro), adaptados a móvil
js/app.js             Estado, eventos y pintado de la interfaz
js/calculos.js        Cálculos puros, sin DOM ni localStorage (los que tienen tests)
js/charts.js          Gráficas en Canvas: círculo y barras, y qué hay bajo el ratón
js/storage.js         Lectura y escritura en localStorage, con validación
js/objetivos.js       Objetivos de ahorro
js/estadisticas.js    Estadísticas del año
js/categorias.js      Categorías de serie y propias, con sus colores
js/fechas.js          Utilidades de fechas ('YYYY-MM' y 'YYYY-MM-DD')
js/utilidades.js      Formatos de dinero y fecha, y ayudas para crear elementos
tests/                Tests de los cálculos (node:test)
iconos/               Iconos de la app
```

## Detalles técnicos

- **Persistencia**: cada tipo de dato va en su propia clave de `localStorage` (`gestor-gastos:movimientos`, `:presupuestos`, `:fijos`, `:categorias`, `:objetivos`). Al leer se valida todo, así que un JSON roto o manipulado no rompe la app.
- **Lógica separada de la interfaz**: todo lo que se calcula está en `calculos.js` como funciones puras (reciben datos y devuelven datos). Así se pueden probar con tests sin navegador.
- **Gráficas sin librerías**: el círculo se dibuja con `arc()` y, para saber qué quesito hay bajo el ratón, se calcula la distancia al centro (¿está dentro del anillo?) y el ángulo con `Math.atan2`. Se tiene en cuenta `devicePixelRatio` para que se vea nítido en pantallas de alta resolución.
- **Modo oscuro**: los colores son variables CSS que cambian con `prefers-color-scheme`. Las gráficas leen esas mismas variables con `getComputedStyle` y se redibujan si cambia el modo del sistema.
- **Sin conexión**: el service worker sigue la estrategia «primero la red»: con internet sirve siempre la versión más nueva y guarda una copia, y sin internet tira de esa copia.
- **Previsión**: los fijos ya están apuntados para todo el mes y cuentan tal cual. Para el resto del mes se usa lo que sueles gastar desde ese día hasta fin de mes en los meses anteriores, así un gasto grande de principio de mes (el alquiler) no se multiplica. Si no hay meses anteriores, se extrapola el ritmo diario.
- **Gastos fijos**: al abrir la app se crean los movimientos que falten de cada fijo, mes a mes hasta el actual. Si borras uno de un mes, se recuerda para no volver a crearlo.
- **Objetivos**: cada objetivo guarda la lista de aportaciones (sacar dinero es una aportación negativa), así lo ahorrado siempre es la suma y no se puede descuadrar.
- **Accesibilidad**: las gráficas tienen una descripción en texto (`aria-label`) con todas las cifras, se pueden recorrer con el teclado, y lo seleccionado se anuncia con una región `aria-live`.
- **Seguridad**: los textos que escribe el usuario se pintan con `textContent`, nunca con `innerHTML`, para evitar inyección de HTML.
- **Fechas**: los meses se guardan como texto `YYYY-MM`, que se puede comparar y ordenar directamente, y las fechas se leen en hora local para que no se descuadren por la zona horaria.
- **Delegación de eventos**: un solo *listener* en cada lista atiende los botones de todas sus filas.
