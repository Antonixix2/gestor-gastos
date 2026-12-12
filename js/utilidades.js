/**
 * Utilidades compartidas: formatos, cálculos sencillos y creación de elementos del DOM.
 */

export const formatoMoneda = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
export const formatoFecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
export const formatoFechaConAño = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

export function generarId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Suma los importes de un tipo ('gasto' o 'ingreso'). */
export function sumar(movs, tipo) {
  return movs.filter((m) => m.tipo === tipo).reduce((t, m) => t + m.importe, 0);
}

/** Redondea a céntimos (evita cosas como 0.1 + 0.2 = 0.30000000000000004). */
export function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

/** Crea un elemento con clase y texto. Usa textContent: nunca se inyecta HTML. */
export function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

/** Puntito de color (categorías, leyendas…). */
export function crearPunto(color) {
  const p = crear('span', 'punto');
  p.style.background = color;
  return p;
}

/** Si un movimiento no tiene concepto, se muestra su categoría. */
export function nombreDe(mov) {
  return mov.descripcion || mov.categoria;
}

/** Minúsculas y sin tildes, para que «alimentacion» encuentre «Alimentación». */
export function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
