/**
 * Capa de persistencia: guarda y lee los movimientos en localStorage.
 * Un movimiento tiene la forma:
 *   { id, tipo: 'gasto'|'ingreso', descripcion, importe, categoria, fecha: 'YYYY-MM-DD' }
 */
const CLAVE = 'gestor-gastos:movimientos';

export function esMovimientoValido(m) {
  return Boolean(m) && typeof m === 'object'
    && (m.tipo === 'gasto' || m.tipo === 'ingreso')
    && typeof m.descripcion === 'string'
    && typeof m.importe === 'number' && m.importe > 0
    && typeof m.categoria === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha);
}

export function cargar() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(datos) ? datos.filter(esMovimientoValido) : [];
  } catch {
    return []; // JSON corrupto: empezamos de cero
  }
}

export function guardar(movimientos) {
  localStorage.setItem(CLAVE, JSON.stringify(movimientos));
}

// Presupuestos: { 'Alimentación': 200, 'Ocio': 80, ... } (límite mensual por categoría)
const CLAVE_PRESUPUESTOS = 'gestor-gastos:presupuestos';

export function cargarPresupuestos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_PRESUPUESTOS));
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return {};
    // Nos quedamos solo con los límites que sean números positivos
    return Object.fromEntries(Object.entries(datos)
      .filter(([, limite]) => typeof limite === 'number' && limite > 0));
  } catch {
    return {};
  }
}

export function guardarPresupuestos(presupuestos) {
  localStorage.setItem(CLAVE_PRESUPUESTOS, JSON.stringify(presupuestos));
}

// Fijos: movimientos que se repiten cada mes (alquiler, Netflix, nómina...)
//   { id, tipo, descripcion, importe, categoria, dia: 1-31, desde: 'YYYY-MM', omitidos: ['YYYY-MM', ...] }
const CLAVE_FIJOS = 'gestor-gastos:fijos';

export function esFijoValido(f) {
  return Boolean(f) && typeof f.id === 'string'
    && (f.tipo === 'gasto' || f.tipo === 'ingreso')
    && typeof f.descripcion === 'string'
    && typeof f.importe === 'number' && f.importe > 0
    && typeof f.categoria === 'string'
    && Number.isInteger(f.dia) && f.dia >= 1 && f.dia <= 31
    && /^\d{4}-\d{2}$/.test(f.desde)
    && Array.isArray(f.omitidos);
}

export function cargarFijos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_FIJOS));
    return Array.isArray(datos) ? datos.filter(esFijoValido) : [];
  } catch {
    return [];
  }
}

export function guardarFijos(fijos) {
  localStorage.setItem(CLAVE_FIJOS, JSON.stringify(fijos));
}

// Categorías creadas por el usuario: [{ tipo, nombre, color: '#rrggbb' }]
const CLAVE_CATEGORIAS = 'gestor-gastos:categorias';

export function esCategoriaValida(c) {
  return Boolean(c) && (c.tipo === 'gasto' || c.tipo === 'ingreso')
    && typeof c.nombre === 'string' && c.nombre.trim() !== ''
    && /^#[0-9a-f]{6}$/i.test(c.color);
}

export function cargarCategorias() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_CATEGORIAS));
    return Array.isArray(datos) ? datos.filter(esCategoriaValida) : [];
  } catch {
    return [];
  }
}

export function guardarCategorias(categorias) {
  localStorage.setItem(CLAVE_CATEGORIAS, JSON.stringify(categorias));
}

// Objetivos de ahorro:
//   { id, nombre, meta, fechaLimite: 'YYYY-MM-DD' | '', aportaciones: [{ fecha: 'YYYY-MM-DD', importe, origen? }] }
// Sacar dinero de un objetivo se guarda como una aportación con importe negativo.
// `origen` ('YYYY-MM') marca lo apartado desde «te sobraron X € en tal mes».
const CLAVE_OBJETIVOS = 'gestor-gastos:objetivos';

export function esObjetivoValido(o) {
  return Boolean(o) && typeof o.id === 'string'
    && typeof o.nombre === 'string' && o.nombre.trim() !== ''
    && typeof o.meta === 'number' && o.meta > 0
    && (o.fechaLimite === '' || /^\d{4}-\d{2}-\d{2}$/.test(o.fechaLimite))
    && Array.isArray(o.aportaciones)
    && o.aportaciones.every((a) => a && typeof a.importe === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(a.fecha)
      && (a.origen === undefined || /^\d{4}-\d{2}$/.test(a.origen)));
}

export function cargarObjetivos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_OBJETIVOS));
    return Array.isArray(datos) ? datos.filter(esObjetivoValido) : [];
  } catch {
    return [];
  }
}

export function guardarObjetivos(objetivos) {
  localStorage.setItem(CLAVE_OBJETIVOS, JSON.stringify(objetivos));
}
