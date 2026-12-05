# Mis gastos

App web para llevar las cuentas personales: apuntas ingresos y gastos, y ves de un vistazo en qué se va el dinero y cuánto te queda a fin de mes.

**👉 Pruébala aquí: [antonixix2.github.io/gestor-gastos](https://antonixix2.github.io/gestor-gastos/)**

Hecha con **HTML, CSS y JavaScript sin librerías ni frameworks**. Las gráficas están dibujadas a mano con la API de Canvas y los datos se guardan en el `localStorage` del navegador.

![Pantalla principal: círculo de gastos con el desglose de una categoría](capturas/principal.png)

## Funcionalidades

- **Ingresos y gastos** con concepto, importe, fecha y categoría. Se pueden editar y borrar (con «Deshacer» durante unos segundos).
- **Círculo de quesitos** con lo que has gastado en cada categoría y, en verde, lo que te queda. Al pasar el ratón por un quesito se ve el desglose de esa categoría; al hacer clic, la lista se filtra.
- **Consulta por meses**, con una frase que compara el gasto con el mes anterior.
- **Gráfica de los últimos 6 meses** (ingresos frente a gastos). Haciendo clic en un mes se salta a él.
- **Presupuestos** por categoría: barra de progreso y aviso al acercarte (80 %) o pasarte del límite.
- **Gastos fijos**: lo que se repite cada mes (alquiler, Netflix, la nómina…) se apunta solo.
- **Categorías propias** con su color.
- **Buscador** en todos los meses, sin importar mayúsculas ni tildes.
- **Exportar e importar** los movimientos en JSON.
- Se adapta al **móvil**.

| Presupuestos, fijos y últimos meses | En el móvil |
| --- | --- |
| ![Presupuestos, gastos fijos y gráfica de barras](capturas/presupuestos-y-meses.png) | ![La app en un móvil](capturas/movil.png) |

## Cómo usarla

El código usa **módulos de JavaScript** (`import` / `export`), y los navegadores no los cargan si abres `index.html` con doble clic (`file://`). Hay que servir la carpeta con un servidor local, por ejemplo:

- **VS Code**: extensión *Live Server* → clic derecho en `index.html` → *Open with Live Server*.
- **Python**: `python -m http.server 5500` dentro de la carpeta y abrir `http://localhost:5500`.
- **Node**: `npx serve .`

Si está vacía, el botón «Poner datos de ejemplo» rellena tres meses para probarla.

## Estructura

```
index.html          Estructura de la página
css/styles.css      Estilos (sin frameworks), adaptados a móvil
js/app.js           Estado, eventos y pintado de la interfaz
js/charts.js        Gráficas en Canvas: círculo y barras, y qué hay bajo el ratón
js/storage.js       Lectura y escritura en localStorage, con validación
js/categorias.js    Categorías de serie y propias, con sus colores
js/fechas.js        Utilidades de fechas ('YYYY-MM' y 'YYYY-MM-DD')
```

## Detalles técnicos

- **Persistencia**: cada tipo de dato va en su propia clave de `localStorage` (`gestor-gastos:movimientos`, `:presupuestos`, `:fijos`, `:categorias`). Al leer se valida todo, así que un JSON roto o manipulado no rompe la app.
- **Gráficas sin librerías**: el círculo se dibuja con `arc()` y, para saber qué quesito hay bajo el ratón, se calcula la distancia al centro (¿está dentro del anillo?) y el ángulo con `Math.atan2`. Se tiene en cuenta `devicePixelRatio` para que se vea nítido en pantallas de alta resolución.
- **Gastos fijos**: al abrir la app, `aplicarFijos()` recorre cada fijo mes a mes hasta el actual y crea los movimientos que falten. Si borras uno de un mes, se recuerda para no volver a crearlo.
- **Seguridad**: los textos que escribe el usuario se pintan con `textContent`, nunca con `innerHTML`, para evitar inyección de HTML.
- **Fechas**: los meses se guardan como texto `YYYY-MM`, que se puede comparar y ordenar directamente, y las fechas se leen en hora local para que no se descuadren por la zona horaria.
- **Delegación de eventos**: un solo *listener* en cada lista atiende los botones de todas sus filas.
