/**
 * Estadísticas de un año: totales, ahorro, medias, el mes con más y menos gasto,
 * el gasto más grande y el reparto por categorías.
 */
import { CATEGORIAS } from './categorias.js';
import { parseFecha, nombreMes } from './fechas.js';
import { formatoMoneda, formatoFechaConAño, sumar, crear, crearPunto, nombreDe } from './utilidades.js';

const euros = (v) => formatoMoneda.format(v);

/** Agrupa una lista de movimientos por una clave y suma los gastos de cada grupo. */
function gastosPor(movs, clave) {
  const grupos = new Map();
  movs.filter((m) => m.tipo === 'gasto').forEach((m) => {
    const k = clave(m);
    grupos.set(k, (grupos.get(k) ?? 0) + m.importe);
  });
  return [...grupos].sort((a, b) => b[1] - a[1]); // [[clave, total], ...] de mayor a menor
}

function fila(titulo, valor, detalle, clase = '') {
  const div = crear('div', 'estadistica');
  const dd = crear('dd', clase, valor);
  if (detalle) dd.append(crear('span', 'estadistica__detalle', detalle));
  div.append(crear('dt', '', titulo), dd);
  return div;
}

/**
 * @param {{ lista: HTMLElement, categorias: HTMLElement, movimientos: object[], año: number, apartado: number }} datos
 */
export function renderEstadisticas({ lista, categorias, movimientos, año, apartado }) {
  const delAño = movimientos.filter((m) => m.fecha.startsWith(`${año}-`));

  if (!delAño.length) {
    lista.replaceChildren(crear('p', 'nota', `No hay movimientos en ${año}.`));
    categorias.replaceChildren();
    return;
  }

  const ingresos = sumar(delAño, 'ingreso');
  const gastos = sumar(delAño, 'gasto');
  const ahorro = ingresos - gastos;

  // Meses con algún movimiento: la media se hace sobre ellos, no sobre 12
  const meses = new Set(delAño.map((m) => m.fecha.slice(0, 7)));
  const porMes = gastosPor(delAño, (m) => m.fecha.slice(0, 7));
  const gastosDelAño = delAño.filter((m) => m.tipo === 'gasto');
  const mayor = gastosDelAño.reduce((max, m) => (!max || m.importe > max.importe ? m : max), null);

  // Ahorro acumulado de todos los años (ingresos menos gastos de siempre)
  const acumulado = sumar(movimientos, 'ingreso') - sumar(movimientos, 'gasto');

  const filas = [
    fila('Ingresado', euros(ingresos), '', 'verde'),
    fila('Gastado', euros(gastos), '', 'rojo'),
    fila('Ahorrado', euros(ahorro),
      ingresos > 0 ? ` (${Math.round((ahorro / ingresos) * 100)} % de lo ingresado)` : '',
      ahorro < 0 ? 'rojo' : ''),
    fila('Gasto medio al mes', euros(gastos / meses.size),
      ` (en ${meses.size} mes${meses.size === 1 ? '' : 'es'} con datos)`),
  ];
  if (porMes.length) {
    const [mesMax, totalMax] = porMes[0];
    filas.push(fila('Mes con más gasto', nombreMes(mesMax), ` · ${euros(totalMax)}`));
  }
  if (porMes.length > 1) {
    const [mesMin, totalMin] = porMes.at(-1);
    filas.push(fila('Mes con menos gasto', nombreMes(mesMin), ` · ${euros(totalMin)}`));
  }
  if (mayor) {
    filas.push(fila('Gasto más grande', nombreDe(mayor),
      ` · ${euros(mayor.importe)} · ${formatoFechaConAño.format(parseFecha(mayor.fecha))}`));
  }
  filas.push(fila('Ahorro acumulado (todos los años)', euros(acumulado), '', acumulado < 0 ? 'rojo' : ''));
  if (apartado > 0) filas.push(fila('Apartado en objetivos', euros(apartado)));
  lista.replaceChildren(...filas);

  // Reparto por categorías en el año, con barras como las de los presupuestos
  const porCategoria = gastosPor(delAño, (m) => m.categoria);
  const maximo = porCategoria[0]?.[1] ?? 0;
  categorias.replaceChildren(...porCategoria.map(([categoria, total]) => {
    const cabecera = crear('div', 'presupuesto__fila');
    cabecera.append(crearPunto(CATEGORIAS.gasto[categoria] ?? '#adb5bd'), categoria,
      crear('span', 'presupuesto__cifras', `${euros(total)} · ${Math.round((total / gastos) * 100)} %`));
    const barra = crear('div', 'presupuesto__barra');
    const relleno = crear('div', 'presupuesto__relleno');
    relleno.style.width = `${(total / maximo) * 100}%`;
    relleno.style.background = CATEGORIAS.gasto[categoria] ?? '#adb5bd';
    barra.append(relleno);
    const li = crear('li');
    li.append(cabecera, barra);
    return li;
  }));
}
