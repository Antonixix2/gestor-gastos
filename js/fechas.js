/**
 * Utilidades de fechas. Los meses se manejan como texto 'YYYY-MM' y los días como 'YYYY-MM-DD':
 * así se pueden comparar y ordenar como cadenas ('2026-09' < '2026-12').
 */

/** 'YYYY-MM' de una fecha. */
export function claveMes(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' de hoy. */
export function hoyISO() {
  const d = new Date();
  return `${claveMes(d)}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' → Date en hora local (new Date('2026-01-01') se interpretaría en UTC). */
export function parseFecha(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

/** Suma o resta meses a una clave 'YYYY-MM'. */
export function desplazarMes(clave, delta) {
  const [a, m] = clave.split('-').map(Number);
  return claveMes(new Date(a, m - 1 + delta, 1));
}

/** Número de días de un mes 'YYYY-MM'. */
export function diasDelMes(clave) {
  const [a, m] = clave.split('-').map(Number);
  return new Date(a, m, 0).getDate(); // día 0 del mes siguiente = último día de este
}

/** Nombre del mes en español, p. ej. 'diciembre' o 'dic'. */
export function nombreMes(clave, opciones = { month: 'long' }) {
  const [a, m] = clave.split('-').map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString('es-ES', opciones).replace('.', '');
}
