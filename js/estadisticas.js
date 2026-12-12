/**
 * Estadísticas de un año: totales, ahorro, medias, el mes con más y menos gasto,
 * el gasto más grande y el reparto por categorías. Los números salen de resumenAño().
 */
import { CATEGORIAS } from './categorias.js';
import { parseFecha, nombreMes } from './fechas.js';
import { formatoMoneda, formatoFechaConAño, crear, crearPunto, nombreDe } from './utilidades.js';
import { resumenAño } from './calculos.js';

const euros = (v) => formatoMoneda.format(v);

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
  const r = resumenAño(movimientos, año);

  if (!r) {
    lista.replaceChildren(crear('p', 'nota', `No hay movimientos en ${año}.`));
    categorias.replaceChildren();
    return;
  }

  const filas = [
    fila('Ingresado', euros(r.ingresos), '', 'verde'),
    fila('Gastado', euros(r.gastos), '', 'rojo'),
    fila('Ahorrado', euros(r.ahorro),
      r.porcentajeAhorro !== null ? ` (${r.porcentajeAhorro} % de lo ingresado)` : '',
      r.ahorro < 0 ? 'rojo' : ''),
    fila('Gasto medio al mes', euros(r.gastoMedio),
      ` (en ${r.mesesConDatos} mes${r.mesesConDatos === 1 ? '' : 'es'} con datos)`),
  ];
  if (r.mesMasGasto) {
    const [mes, total] = r.mesMasGasto;
    filas.push(fila('Mes con más gasto', nombreMes(mes), ` · ${euros(total)}`));
  }
  if (r.mesMenosGasto) {
    const [mes, total] = r.mesMenosGasto;
    filas.push(fila('Mes con menos gasto', nombreMes(mes), ` · ${euros(total)}`));
  }
  if (r.mayorGasto) {
    filas.push(fila('Gasto más grande', nombreDe(r.mayorGasto),
      ` · ${euros(r.mayorGasto.importe)} · ${formatoFechaConAño.format(parseFecha(r.mayorGasto.fecha))}`));
  }
  filas.push(fila('Ahorro acumulado (todos los años)', euros(r.ahorroAcumulado), '', r.ahorroAcumulado < 0 ? 'rojo' : ''));
  if (apartado > 0) filas.push(fila('Apartado en objetivos', euros(apartado)));
  lista.replaceChildren(...filas);

  // Reparto por categorías en el año, con barras como las de los presupuestos
  const maximo = r.porCategoria[0]?.[1] ?? 0;
  categorias.replaceChildren(...r.porCategoria.map(([categoria, total]) => {
    const color = CATEGORIAS.gasto[categoria] ?? '#adb5bd';
    const cabecera = crear('div', 'presupuesto__fila');
    cabecera.append(crearPunto(color), categoria,
      crear('span', 'presupuesto__cifras', `${euros(total)} · ${Math.round((total / r.gastos) * 100)} %`));
    const barra = crear('div', 'presupuesto__barra');
    const relleno = crear('div', 'presupuesto__relleno');
    relleno.style.width = `${(total / maximo) * 100}%`;
    relleno.style.background = color;
    barra.append(relleno);
    const li = crear('li');
    li.append(cabecera, barra);
    return li;
  }));
}
