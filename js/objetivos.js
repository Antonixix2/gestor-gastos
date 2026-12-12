/**
 * Objetivos de ahorro: una meta con nombre, cantidad y (opcional) fecha límite,
 * a la que vas apartando dinero. Calcula cuánto tendrías que ahorrar al mes para llegar.
 */
import { cargarObjetivos, guardarObjetivos } from './storage.js';
import { hoyISO, parseFecha } from './fechas.js';
import { formatoMoneda, formatoFechaConAño, generarId, redondear, crear } from './utilidades.js';

let objetivos = cargarObjetivos();
let opciones = { mostrarDeshacer: () => {}, alCambiar: () => {} };

const $ = (sel) => document.querySelector(sel);
const dom = {
  lista: $('#objetivos'),
  vacio: $('#sin-objetivos'),
  form: $('#form-objetivo'),
  nombre: $('#objetivo-nombre'),
  meta: $('#objetivo-meta'),
  fecha: $('#objetivo-fecha'),
  error: $('#error-objetivo'),
  btnNuevo: $('#btn-nuevo-objetivo'),
};

/** Dinero que hay ahora mismo en un objetivo. */
function ahorrado(objetivo) {
  return redondear(objetivo.aportaciones.reduce((t, a) => t + a.importe, 0));
}

/** Total apartado entre todos los objetivos (para las estadísticas). */
export function totalApartado() {
  return objetivos.reduce((t, o) => t + ahorrado(o), 0);
}

function guardar() {
  guardarObjetivos(objetivos);
  renderObjetivos(false);
  opciones.alCambiar();
}

// Meses que quedan hasta la fecha límite contando desde el mes actual (el mes actual cuenta)
function mesesHasta(fechaLimite) {
  const hoy = new Date();
  const limite = parseFecha(fechaLimite);
  return (limite.getFullYear() - hoy.getFullYear()) * 12 + (limite.getMonth() - hoy.getMonth()) + 1;
}

/** Frase de estado: lo que falta y, si hay fecha, cuánto ahorrar al mes. */
function textoEstado(objetivo, falta) {
  if (falta <= 0) return { texto: '¡Conseguido!', clase: 'conseguido' };

  let texto = `Te faltan ${formatoMoneda.format(falta)}`;
  if (!objetivo.fechaLimite) return { texto, clase: '' };

  if (objetivo.fechaLimite < hoyISO()) {
    return { texto: `${texto} · la fecha (${formatoFechaConAño.format(parseFecha(objetivo.fechaLimite))}) ya ha pasado`, clase: 'atrasado' };
  }
  const meses = mesesHasta(objetivo.fechaLimite);
  const alMes = falta / meses;
  texto += ` · hasta el ${formatoFechaConAño.format(parseFecha(objetivo.fechaLimite))}`;
  texto += meses === 1
    ? ` · tendrías que apartarlo este mes`
    : ` · unos ${formatoMoneda.format(alMes)} al mes durante ${meses} meses`;
  return { texto, clase: '' };
}

function crearTarjeta(objetivo) {
  const total = ahorrado(objetivo);
  const falta = redondear(objetivo.meta - total);
  const porcentaje = Math.min(100, (total / objetivo.meta) * 100);
  const { texto, clase } = textoEstado(objetivo, falta);

  const li = crear('li', 'objetivo');
  li.dataset.id = objetivo.id;

  const fila = crear('div', 'presupuesto__fila');
  fila.append(crear('strong', '', objetivo.nombre),
    crear('span', 'presupuesto__cifras',
      `${formatoMoneda.format(total)} / ${formatoMoneda.format(objetivo.meta)} · ${Math.floor(porcentaje)} %`));

  const barra = crear('div', 'presupuesto__barra');
  const relleno = crear('div', `presupuesto__relleno objetivo__relleno ${falta <= 0 ? 'conseguido' : ''}`);
  relleno.style.width = `${porcentaje}%`;
  barra.append(relleno);

  // Mini formulario para apartar o sacar dinero
  const form = crear('form', 'objetivo__acciones');
  form.noValidate = true;
  const importe = crear('input');
  importe.type = 'number';
  importe.min = '0.01';
  importe.step = '0.01';
  importe.name = 'importe';
  importe.placeholder = '€';
  importe.setAttribute('aria-label', `Importe para ${objetivo.nombre}`);
  const apartar = crear('button', '', 'Apartar');
  apartar.value = 'apartar';
  const sacar = crear('button', 'secundario', 'Sacar');
  sacar.value = 'sacar';
  sacar.hidden = total <= 0;
  const borrar = crear('button', 'link-gris', 'borrar');
  borrar.type = 'button';
  borrar.dataset.borrar = objetivo.id;
  form.append(importe, apartar, sacar, borrar);

  li.append(fila, barra, crear('div', `presupuesto__estado ${clase}`, texto), form);
  return li;
}

/** Pinta la lista. Con recargar=true vuelve a leer de localStorage (cambios en otra pestaña). */
export function renderObjetivos(recargar = true) {
  if (recargar) objetivos = cargarObjetivos();
  dom.vacio.hidden = objetivos.length > 0 || !dom.form.hidden;
  dom.lista.replaceChildren(...objetivos.map(crearTarjeta));
}

function abrirForm() {
  dom.form.reset();
  dom.error.textContent = '';
  dom.form.hidden = false;
  dom.btnNuevo.hidden = true;
  dom.vacio.hidden = true;
  dom.nombre.focus();
}

function cerrarForm() {
  dom.form.hidden = true;
  dom.btnNuevo.hidden = false;
  renderObjetivos(false);
}

function crearObjetivo(e) {
  e.preventDefault();
  const nombre = dom.nombre.value.trim();
  const meta = redondear(parseFloat(dom.meta.value));
  const fechaLimite = dom.fecha.value;
  if (!nombre) return void (dom.error.textContent = 'Ponle un nombre al objetivo.');
  if (!(meta > 0)) return void (dom.error.textContent = 'La cantidad tiene que ser mayor que 0.');
  if (fechaLimite && fechaLimite < hoyISO()) return void (dom.error.textContent = 'La fecha límite no puede ser pasada.');

  objetivos.push({ id: generarId(), nombre, meta, fechaLimite, aportaciones: [] });
  cerrarForm();
  guardar();
}

function moverDinero(e) {
  e.preventDefault();
  const form = e.target;
  const objetivo = objetivos.find((o) => o.id === form.closest('li').dataset.id);
  const cantidad = redondear(parseFloat(form.elements.importe.value));
  if (!objetivo || !(cantidad > 0)) {
    form.elements.importe.focus();
    return;
  }
  // No se puede sacar más de lo que hay
  const importe = e.submitter?.value === 'sacar' ? -Math.min(cantidad, ahorrado(objetivo)) : cantidad;
  if (importe === 0) return;
  objetivo.aportaciones.push({ fecha: hoyISO(), importe });
  guardar();
}

function borrarObjetivo(id) {
  const posicion = objetivos.findIndex((o) => o.id === id);
  if (posicion === -1) return;
  const [borrado] = objetivos.splice(posicion, 1);
  guardar();
  opciones.mostrarDeshacer(`Objetivo «${borrado.nombre}» borrado`, () => {
    objetivos.splice(posicion, 0, borrado);
    guardar();
  });
}

/** Engancha los eventos y pinta por primera vez. */
export function iniciarObjetivos(opts) {
  opciones = { ...opciones, ...opts };
  dom.btnNuevo.addEventListener('click', abrirForm);
  $('#btn-cancelar-objetivo').addEventListener('click', cerrarForm);
  dom.form.addEventListener('submit', crearObjetivo);
  // Delegación: un listener para los formularios y botones de todas las tarjetas
  dom.lista.addEventListener('submit', moverDinero);
  dom.lista.addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-borrar]');
    if (boton) borrarObjetivo(boton.dataset.borrar);
  });
  renderObjetivos(false);
}
