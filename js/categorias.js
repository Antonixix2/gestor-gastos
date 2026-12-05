/**
 * Categorías de serie con su color, más las que crea el usuario.
 */
import { cargarCategorias } from './storage.js';

export const CATEGORIAS = {
  gasto: {
    'Alimentación': '#ff922b',
    'Vivienda': '#4c6ef5',
    'Transporte': '#15aabf',
    'Facturas': '#fcc419',
    'Ocio': '#f06595',
    'Salud': '#fa5252',   // sin verdes: el verde es para lo que te queda
    'Ropa': '#845ef7',
    'Educación': '#a0522d',
    'Otros gastos': '#adb5bd',
  },
  ingreso: {
    'Nómina': '#2b8a3e',
    'Freelance': '#2b8a3e',
    'Regalos': '#2b8a3e',
    'Inversiones': '#2b8a3e',
    'Otros ingresos': '#2b8a3e',
  },
};

// Colores para las categorías nuevas de gasto: sin verdes (el verde es para lo que te queda)
// y elegidos para que no se confundan con los de las categorías de serie
export const COLORES_LIBRES = ['#862e9c', '#0b7285', '#e67700', '#364fc7', '#d6336c', '#495057'];

/** Mete una categoría justo antes de «Otros gastos» / «Otros ingresos». */
export function añadirACategorias({ tipo, nombre, color }) {
  const entradas = Object.entries(CATEGORIAS[tipo]);
  const posOtros = entradas.findIndex(([n]) => n.startsWith('Otros'));
  entradas.splice(posOtros === -1 ? entradas.length : posOtros, 0, [nombre, color]);
  CATEGORIAS[tipo] = Object.fromEntries(entradas);
}

/** Color de la categoría de un movimiento (gris si ya no existe). */
export function colorDe(mov) {
  return CATEGORIAS[mov.tipo][mov.categoria] ?? '#adb5bd';
}

// Al cargar el módulo añadimos las categorías propias guardadas
cargarCategorias().forEach(añadirACategorias);
