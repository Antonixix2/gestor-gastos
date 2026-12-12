/**
 * Cálculos puros: reciben datos y devuelven datos, sin tocar el DOM ni localStorage.
 * Por eso se pueden probar con tests (carpeta tests/).
 */
import { claveMes, desplazarMes, diasDelMes, parseFecha } from './fechas.js';
import { sumar, redondear } from './utilidades.js';
import {
  esMovimientoValido, esFijoValido, esObjetivoValido, esCategoriaValida,
} from './storage.js';

// ---------- Fijos ----------
/**
 * Movimientos que faltan por apuntar de cada fijo, desde su primer mes hasta `hasta` ('YYYY-MM').
 * No modifica nada: devuelve la lista de movimientos nuevos.
 */
export function fijosPendientes(fijos, movimientos, hasta, generarId) {
  const nuevos = [];
  fijos.forEach((fijo) => {
    for (let mes = fijo.desde; mes <= hasta; mes = desplazarMes(mes, 1)) {
      if (fijo.omitidos.includes(mes)) continue;
      const yaEsta = movimientos.some((m) => m.fijoId === fijo.id && m.fecha.startsWith(mes));
      if (yaEsta) continue;
      const dia = Math.min(fijo.dia, diasDelMes(mes)); // el 31 en febrero pasa a ser el 28/29
      nuevos.push({
        id: generarId(),
        tipo: fijo.tipo,
        descripcion: fijo.descripcion,
        importe: fijo.importe,
        categoria: fijo.categoria,
        fecha: `${mes}-${String(dia).padStart(2, '0')}`,
        fijoId: fijo.id,
      });
    }
  });
  return nuevos;
}

// ---------- Previsión de fin de mes ----------
export const DIAS_MINIMOS_PREVISION = 3;
export const MESES_DE_HISTORIA = 3;

const esVariable = (m) => m.tipo === 'gasto' && !m.fijoId;

/**
 * Cuánto se habrá gastado a final de mes.
 * - Los fijos ya están apuntados para todo el mes: cuentan tal cual.
 * - Para lo que queda de mes se mira lo que se suele gastar desde este día hasta fin de mes
 *   en los meses anteriores (así un gasto grande de principio de mes, como el alquiler, no se multiplica).
 * - Si no hay meses anteriores, se extrapola el ritmo diario de lo gastado hasta hoy.
 * Devuelve null si el mes no es el actual o si aún es pronto para saberlo.
 */
export function prevision(movimientos, clave, hoy = new Date()) {
  if (clave !== claveMes(hoy)) return null;
  const dia = hoy.getDate();
  if (dia < DIAS_MINIMOS_PREVISION) return null;

  const diasMes = diasDelMes(clave);
  const hoyISO = `${clave}-${String(dia).padStart(2, '0')}`;
  const movsMes = movimientos.filter((m) => m.fecha.startsWith(clave));
  const gastos = movsMes.filter((m) => m.tipo === 'gasto');
  const variables = gastos.filter(esVariable);
  const hastaHoy = sumar(variables.filter((m) => m.fecha <= hoyISO), 'gasto');
  const futuros = sumar(variables.filter((m) => m.fecha > hoyISO), 'gasto'); // apuntados con fecha de más adelante
  if (!hastaHoy) return null;

  // Lo gastado del día siguiente a hoy hasta fin de mes en los meses anteriores que tengan datos
  const restos = [];
  for (let i = 1; i <= MESES_DE_HISTORIA; i++) {
    const mes = desplazarMes(clave, -i);
    const movs = movimientos.filter((m) => m.fecha.startsWith(mes));
    if (!movs.length) continue;
    restos.push(sumar(movs.filter((m) => esVariable(m) && Number(m.fecha.slice(8)) > dia), 'gasto'));
  }
  const resto = restos.length
    ? Math.max(futuros, restos.reduce((t, r) => t + r, 0) / restos.length)
    : futuros + (hastaHoy / dia) * (diasMes - dia);

  const gastoPrevisto = redondear(sumar(gastos.filter((m) => m.fijoId), 'gasto') + hastaHoy + resto);
  const ingresos = sumar(movsMes, 'ingreso');
  return {
    gastoPrevisto,
    ingresos,
    quedaria: redondear(ingresos - gastoPrevisto),
    diasRestantes: diasMes - dia,
    segunHistoria: restos.length > 0,
  };
}

// ---------- Autocompletar conceptos ----------
/**
 * Conceptos ya usados para un tipo, del más usado al menos, con la última categoría que se les puso.
 * Sin distinguir mayúsculas: «mercadona» y «Mercadona» cuentan como el mismo.
 */
export function sugerenciasConcepto(movimientos, tipo) {
  const porConcepto = new Map();
  [...movimientos]
    .filter((m) => m.tipo === tipo && m.descripcion)
    .sort((a, b) => a.fecha.localeCompare(b.fecha)) // del más antiguo al más reciente
    .forEach((m) => {
      const clave = m.descripcion.trim().toLowerCase();
      const previo = porConcepto.get(clave);
      porConcepto.set(clave, {
        descripcion: m.descripcion.trim(),
        categoria: m.categoria, // al ir en orden, se queda la más reciente
        veces: (previo?.veces ?? 0) + 1,
      });
    });
  return [...porConcepto.values()].sort((a, b) => b.veces - a.veces || a.descripcion.localeCompare(b.descripcion));
}

/** La sugerencia que coincide exactamente (sin mirar mayúsculas) con lo escrito, o null. */
export function buscarSugerencia(sugerencias, texto) {
  const clave = texto.trim().toLowerCase();
  return clave ? sugerencias.find((s) => s.descripcion.toLowerCase() === clave) ?? null : null;
}

// ---------- CSV ----------
// Pensado para Excel en español: separador «;», coma decimal y BOM para que lea bien las tildes
function celda(valor) {
  const texto = String(valor);
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function aCSV(movimientos) {
  const filas = [...movimientos]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((m) => [
      m.fecha,
      m.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
      m.descripcion,
      m.categoria,
      // Gastos en negativo, para poder sumar la columna directamente
      (m.tipo === 'gasto' ? -m.importe : m.importe).toFixed(2).replace('.', ','),
    ].map(celda).join(';'));
  return `﻿${['Fecha;Tipo;Concepto;Categoría;Importe', ...filas].join('\r\n')}\r\n`;
}

// ---------- Estadísticas del año ----------
function gastosPor(movs, clave) {
  const grupos = new Map();
  movs.filter((m) => m.tipo === 'gasto').forEach((m) => {
    const k = clave(m);
    grupos.set(k, (grupos.get(k) ?? 0) + m.importe);
  });
  return [...grupos].sort((a, b) => b[1] - a[1]); // [[clave, total], ...] de mayor a menor
}

/** Resumen de un año, o null si ese año no tiene movimientos. */
export function resumenAño(movimientos, año) {
  const delAño = movimientos.filter((m) => m.fecha.startsWith(`${año}-`));
  if (!delAño.length) return null;

  const ingresos = sumar(delAño, 'ingreso');
  const gastos = sumar(delAño, 'gasto');
  // La media se hace sobre los meses con algún movimiento, no sobre 12
  const mesesConDatos = new Set(delAño.map((m) => m.fecha.slice(0, 7))).size;
  const porMes = gastosPor(delAño, (m) => m.fecha.slice(0, 7));
  const mayorGasto = delAño
    .filter((m) => m.tipo === 'gasto')
    .reduce((max, m) => (!max || m.importe > max.importe ? m : max), null);

  return {
    ingresos,
    gastos,
    ahorro: ingresos - gastos,
    porcentajeAhorro: ingresos > 0 ? Math.round(((ingresos - gastos) / ingresos) * 100) : null,
    mesesConDatos,
    gastoMedio: gastos / mesesConDatos,
    mesMasGasto: porMes[0] ?? null,
    mesMenosGasto: porMes.length > 1 ? porMes.at(-1) : null,
    mayorGasto,
    porCategoria: gastosPor(delAño, (m) => m.categoria),
    ahorroAcumulado: sumar(movimientos, 'ingreso') - sumar(movimientos, 'gasto'),
  };
}

// ---------- Objetivos ----------
/** Dinero que hay ahora mismo en un objetivo. */
export function ahorrado(objetivo) {
  return redondear(objetivo.aportaciones.reduce((t, a) => t + a.importe, 0));
}

/** Meses que quedan hasta la fecha límite, contando el mes actual. */
export function mesesHasta(fechaLimite, hoy = new Date()) {
  const limite = parseFecha(fechaLimite);
  return (limite.getFullYear() - hoy.getFullYear()) * 12 + (limite.getMonth() - hoy.getMonth()) + 1;
}

/** Cuánto habría que apartar al mes para llegar a tiempo. */
export function cuotaMensual(falta, fechaLimite, hoy = new Date()) {
  const meses = mesesHasta(fechaLimite, hoy);
  return { meses, alMes: redondear(falta / meses) };
}

/**
 * Lo que sobró en un mes ya terminado y aún no se ha pasado a ningún objetivo.
 * Las aportaciones hechas desde aquí llevan `origen: 'YYYY-MM'` para no ofrecerlo dos veces.
 */
export function sobranteDelMes(movimientos, objetivos, clave) {
  const movs = movimientos.filter((m) => m.fecha.startsWith(clave));
  const balance = sumar(movs, 'ingreso') - sumar(movs, 'gasto');
  const yaApartado = objetivos
    .flatMap((o) => o.aportaciones)
    .filter((a) => a.origen === clave)
    .reduce((t, a) => t + a.importe, 0);
  return { balance: redondear(balance), yaApartado: redondear(yaApartado), disponible: redondear(balance - yaApartado) };
}

// ---------- Copia de seguridad ----------
export const VERSION_COPIA = 2;

/** Todo lo guardado en un solo objeto. */
export function crearCopia({ movimientos, presupuestos, fijos, categorias, objetivos }, fecha = new Date()) {
  return {
    app: 'gestor-gastos',
    version: VERSION_COPIA,
    fecha: fecha.toISOString(),
    movimientos, presupuestos, fijos, categorias, objetivos,
  };
}

/**
 * Junta una copia con los datos actuales sin perder nada: añade lo que no esté (por id o por nombre)
 * y los presupuestos de la copia sustituyen a los actuales de la misma categoría.
 * Acepta también el formato antiguo (un array con solo los movimientos).
 * Lanza un error si el contenido no se reconoce.
 */
export function combinarCopia(actual, copia, generarId) {
  const esAntigua = Array.isArray(copia);
  if (!esAntigua && (!copia || copia.app !== 'gestor-gastos')) throw new Error('formato');

  const lista = (valor) => (Array.isArray(valor) ? valor : []);
  const añadirPorId = (actuales, nuevos, valido) => {
    const ids = new Set(actuales.map((x) => x.id));
    const añadidos = lista(nuevos)
      .filter(valido)
      .map((x) => ({ ...x, id: x.id ?? generarId() }))
      .filter((x) => !ids.has(x.id));
    return { todos: [...actuales, ...añadidos], añadidos: añadidos.length };
  };

  const movimientos = añadirPorId(actual.movimientos, esAntigua ? copia : copia.movimientos, esMovimientoValido);
  if (esAntigua) {
    return { ...actual, movimientos: movimientos.todos, cuentas: { movimientos: movimientos.añadidos } };
  }

  const fijos = añadirPorId(actual.fijos, copia.fijos, esFijoValido);
  const objetivos = añadirPorId(actual.objetivos, copia.objetivos, esObjetivoValido);

  const nombres = new Set(actual.categorias.map((c) => c.nombre.toLowerCase()));
  const categoriasNuevas = lista(copia.categorias)
    .filter((c) => esCategoriaValida(c) && !nombres.has(c.nombre.toLowerCase()));

  const presupuestosCopia = copia.presupuestos && typeof copia.presupuestos === 'object' && !Array.isArray(copia.presupuestos)
    ? Object.fromEntries(Object.entries(copia.presupuestos).filter(([, v]) => typeof v === 'number' && v > 0))
    : {};

  return {
    movimientos: movimientos.todos,
    fijos: fijos.todos,
    objetivos: objetivos.todos,
    categorias: [...actual.categorias, ...categoriasNuevas],
    presupuestos: { ...actual.presupuestos, ...presupuestosCopia },
    cuentas: {
      movimientos: movimientos.añadidos,
      fijos: fijos.añadidos,
      objetivos: objetivos.añadidos,
      categorias: categoriasNuevas.length,
      presupuestos: Object.keys(presupuestosCopia).length,
    },
  };
}
