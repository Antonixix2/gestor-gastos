/**
 * Lógica principal: estado, formulario, gráficas, lista, presupuestos y fijos.
 */
import * as Storage from './storage.js';
import * as Charts from './charts.js';
import { CATEGORIAS, COLORES_LIBRES, añadirACategorias, colorDe } from './categorias.js';
import { claveMes, hoyISO, parseFecha, desplazarMes, diasDelMes, nombreMes } from './fechas.js';
import {
  formatoMoneda, formatoFecha, formatoFechaConAño, generarId, sumar, crear, crearPunto, nombreDe, normalizar,
} from './utilidades.js';
import { iniciarObjetivos, renderObjetivos, totalApartado } from './objetivos.js';
import { renderEstadisticas } from './estadisticas.js';

// ---------- Configuración ----------
const MAX_EN_TOOLTIP = 6;
const ETIQUETA_AHORRO = 'Te queda';
const COLOR_AHORRO = '#37b24d';
const NUEVA_CATEGORIA = '__nueva__'; // valor de la opción «+ Nueva categoría…»
const SEGUNDOS_DESHACER = 6;


// ---------- Estado ----------
const estado = {
  movimientos: Storage.cargar(),
  presupuestos: Storage.cargarPresupuestos(), // { categoría: límite mensual }
  fijos: Storage.cargarFijos(),               // movimientos que se repiten cada mes
  mes: claveMes(new Date()), // 'YYYY-MM'
  editandoId: null,
  quesitos: [],              // gastos del mes agrupados por categoría
  resaltado: -1,             // quesito bajo el ratón
  filtro: null,              // categoría seleccionada con clic
  meses: [],                 // los 6 meses de la gráfica de barras
  año: null,                 // año de las estadísticas (null = el del mes elegido)
};

// ---------- DOM ----------
const $ = (sel) => document.querySelector(sel);
const dom = {
  mes: $('#mes'),
  tarta: $('#tarta'),
  grafica: $('#grafica'),
  tooltip: $('#tooltip'),
  leyenda: $('#leyenda'),
  comparacion: $('#comparacion'),
  graficaMeses: $('#grafica-meses'),
  tooltipMeses: $('#tooltip-meses'),
  aviso: $('#aviso-form'),
  presupuestos: $('#presupuestos'),
  sinPresupuestos: $('#sin-presupuestos'),
  formPresupuestos: $('#form-presupuestos'),
  camposPresupuestos: $('#campos-presupuestos'),
  btnEditarPresupuestos: $('#btn-editar-presupuestos'),
  repetir: $('#repetir'),
  labelRepetir: $('#label-repetir'),
  fijos: $('#fijos'),
  sinFijos: $('#sin-fijos'),
  buscar: $('#buscar'),
  btnFiltros: $('#btn-filtros'),
  panelFiltros: $('#panel-filtros'),
  fDesde: $('#f-desde'),
  fHasta: $('#f-hasta'),
  fTipo: $('#f-tipo'),
  fCategoria: $('#f-categoria'),
  fMin: $('#f-min'),
  fMax: $('#f-max'),
  fOrden: $('#f-orden'),
  estadisticas: $('#estadisticas'),
  estadisticasCategorias: $('#estadisticas-categorias'),
  año: $('#año'),
  formCategoria: $('#form-categoria'),
  nombreCategoria: $('#nombre-categoria'),
  colorCategoria: $('#color-categoria'),
  misCategorias: $('#mis-categorias'),
  toast: $('#toast'),
  toastTexto: $('#toast-texto'),
  totalIngresos: $('#total-ingresos'),
  totalGastos: $('#total-gastos'),
  totalBalance: $('#total-balance'),
  form: $('#form-movimiento'),
  tipo: $('#tipo'),
  descripcion: $('#descripcion'),
  importe: $('#importe'),
  categoria: $('#categoria'),
  fecha: $('#fecha'),
  btnGuardar: $('#btn-guardar'),
  btnCancelar: $('#btn-cancelar'),
  error: $('#error-form'),
  tituloLista: $('#titulo-lista'),
  lista: $('#lista'),
  vacio: $('#vacio'),
};

// ---------- Utilidades ----------
function movimientosDelMes() {
  return estado.movimientos.filter((m) => m.fecha.startsWith(estado.mes));
}

function persistir() {
  Storage.guardar(estado.movimientos);
  render();
}

// ---------- Formulario ----------
function rellenarCategorias(seleccionada) {
  dom.descripcion.placeholder = dom.tipo.value === 'gasto' ? '¿En qué?' : 'Concepto (opcional)';
  dom.error.textContent = '';
  const nombres = Object.keys(CATEGORIAS[dom.tipo.value]);
  dom.categoria.replaceChildren(
    ...nombres.map((c) => new Option(c, c)),
    new Option('+ Nueva categoría…', NUEVA_CATEGORIA));
  if (seleccionada) dom.categoria.value = seleccionada;
  dom.categoria.dataset.anterior = dom.categoria.value;
  if (!dom.formCategoria.hidden) renderMisCategorias();
}

// ---------- Categorías propias ----------
function categoriasPropias() {
  return Storage.cargarCategorias();
}

function abrirFormCategoria() {
  const tipo = dom.tipo.value;
  // Volvemos a dejar elegida la categoría que había, por si cancela
  dom.categoria.value = dom.categoria.dataset.anterior;
  const usados = Object.values(CATEGORIAS.gasto);
  dom.colorCategoria.value = tipo === 'ingreso'
    ? '#2b8a3e'
    : COLORES_LIBRES.find((c) => !usados.includes(c)) ?? COLORES_LIBRES[0];
  dom.nombreCategoria.value = '';
  dom.nombreCategoria.placeholder = `Nueva categoría de ${tipo === 'gasto' ? 'gasto' : 'ingreso'}`;
  dom.formCategoria.hidden = false;
  renderMisCategorias();
  dom.nombreCategoria.focus();
}

function cerrarFormCategoria() {
  dom.formCategoria.hidden = true;
  dom.error.textContent = '';
}

function crearCategoria(e) {
  e.preventDefault();
  const nombre = dom.nombreCategoria.value.trim().replace(/\s+/g, ' ');
  const tipo = dom.tipo.value;
  if (!nombre) return void (dom.error.textContent = 'Ponle un nombre a la categoría.');
  // Sin repetir nombres (ni en gastos ni en ingresos, sin mirar mayúsculas)
  const existe = [...Object.keys(CATEGORIAS.gasto), ...Object.keys(CATEGORIAS.ingreso), ETIQUETA_AHORRO]
    .some((n) => n.toLowerCase() === nombre.toLowerCase());
  if (existe) return void (dom.error.textContent = `Ya hay una categoría que se llama «${nombre}».`);

  const nueva = { tipo, nombre, color: dom.colorCategoria.value };
  Storage.guardarCategorias([...categoriasPropias(), nueva]);
  añadirACategorias(nueva);
  cerrarFormCategoria();
  rellenarCategorias(nombre);
  render();
}

// Chips con las categorías propias del tipo elegido, con una ✕ para borrarlas
function renderMisCategorias() {
  const propias = categoriasPropias().filter((c) => c.tipo === dom.tipo.value);
  dom.misCategorias.replaceChildren(...(propias.length ? ['Tus categorías:'] : []), ...propias.map((c) => {
    const chip = crear('span', 'chip');
    const borrar = crear('button', '', '✕');
    borrar.type = 'button';
    borrar.dataset.categoria = c.nombre;
    borrar.setAttribute('aria-label', `Borrar la categoría ${c.nombre}`);
    chip.append(crearPunto(c.color), c.nombre, borrar);
    return chip;
  }));
}

function borrarCategoria(nombre) {
  // Si algún movimiento o fijo la usa, no la borramos: se quedarían sin categoría válida
  const usos = estado.movimientos.filter((m) => m.categoria === nombre).length
    + estado.fijos.filter((f) => f.categoria === nombre).length;
  if (usos) {
    dom.error.textContent = `No se puede borrar «${nombre}»: ${usos === 1 ? 'la usa 1 movimiento' : `la usan ${usos} movimientos`}.`;
    return;
  }
  const propia = categoriasPropias().find((c) => c.nombre === nombre);
  Storage.guardarCategorias(categoriasPropias().filter((c) => c.nombre !== nombre));
  delete CATEGORIAS[propia.tipo][nombre];
  if (estado.presupuestos[nombre]) {
    delete estado.presupuestos[nombre];
    Storage.guardarPresupuestos(estado.presupuestos);
  }
  dom.error.textContent = '';
  rellenarCategorias();
  render();
  mostrarDeshacer(`Categoría «${nombre}» borrada`, () => {
    Storage.guardarCategorias([...categoriasPropias(), propia]);
    añadirACategorias(propia);
    rellenarCategorias(dom.tipo.value === propia.tipo ? nombre : undefined);
    render();
  });
}

// ---------- Deshacer ----------
let accionDeshacer = null;
let temporizadorToast;

function mostrarDeshacer(texto, deshacer) {
  clearTimeout(temporizadorToast);
  dom.toastTexto.textContent = texto;
  dom.toast.hidden = false;
  accionDeshacer = deshacer;
  temporizadorToast = setTimeout(ocultarToast, SEGUNDOS_DESHACER * 1000);
}

function ocultarToast() {
  dom.toast.hidden = true;
  accionDeshacer = null;
}

function resetFormulario() {
  estado.editandoId = null;
  dom.form.reset();
  dom.fecha.value = hoyISO();
  rellenarCategorias();
  dom.error.textContent = '';
  dom.btnGuardar.textContent = 'Añadir';
  dom.btnCancelar.hidden = true;
  dom.labelRepetir.hidden = false;
}

function onSubmit(e) {
  e.preventDefault();
  dom.aviso.hidden = true;
  const descripcion = dom.descripcion.value.trim();
  const importe = Math.round(parseFloat(dom.importe.value) * 100) / 100;
  const fecha = dom.fecha.value;

  // El concepto solo es obligatorio en los gastos; en un ingreso puede ir vacío
  if (!descripcion && dom.tipo.value === 'gasto') return void (dom.error.textContent = 'Escribe en qué ha sido.');
  if (!(importe > 0)) return void (dom.error.textContent = 'Pon un importe mayor que 0.');
  if (!fecha) return void (dom.error.textContent = 'Falta la fecha.');

  const datos = { tipo: dom.tipo.value, descripcion, importe, categoria: dom.categoria.value, fecha };

  if (estado.editandoId) {
    estado.movimientos = estado.movimientos.map((m) =>
      m.id === estado.editandoId ? { ...m, ...datos } : m);
  } else {
    const nuevo = { id: generarId(), ...datos };
    if (dom.repetir.checked) {
      // Guardamos la "plantilla" del fijo y enlazamos este primer movimiento con ella
      const { fecha: _, ...plantilla } = datos;
      const fijo = { id: generarId(), ...plantilla, dia: Number(fecha.slice(8)), desde: fecha.slice(0, 7), omitidos: [] };
      estado.fijos.push(fijo);
      Storage.guardarFijos(estado.fijos);
      nuevo.fijoId = fijo.id;
    }
    estado.movimientos.push(nuevo);
    aplicarFijos(); // si la fecha era de un mes pasado, rellena los meses que faltan
  }

  estado.mes = fecha.slice(0, 7); // saltamos al mes del apunte para verlo
  resetFormulario();
  persistir();
  if (datos.tipo === 'gasto') avisarPresupuesto(datos.categoria);
  dom.descripcion.focus();
}

function editar(id) {
  const mov = estado.movimientos.find((m) => m.id === id);
  if (!mov) return;
  estado.editandoId = id;
  dom.tipo.value = mov.tipo;
  rellenarCategorias(mov.categoria);
  dom.descripcion.value = mov.descripcion;
  dom.importe.value = mov.importe;
  dom.fecha.value = mov.fecha;
  dom.error.textContent = '';
  dom.btnGuardar.textContent = 'Guardar';
  dom.btnCancelar.hidden = false;
  dom.labelRepetir.hidden = true; // al editar solo se cambia este mes
  dom.descripcion.focus();
}

function eliminar(id) {
  const mov = estado.movimientos.find((m) => m.id === id);
  if (!mov) return;
  const fijo = estado.fijos.find((f) => f.id === mov.fijoId);
  const mes = mov.fecha.slice(0, 7);
  if (fijo) {
    // Recordamos que este mes se borró a propósito para no volver a crearlo
    fijo.omitidos.push(mes);
    Storage.guardarFijos(estado.fijos);
  }
  estado.movimientos = estado.movimientos.filter((m) => m.id !== id);
  if (estado.editandoId === id) resetFormulario();
  persistir();

  // En vez de preguntar antes, dejamos deshacer durante unos segundos
  mostrarDeshacer(`«${nombreDe(mov)}» borrado${fijo ? ' (solo este mes)' : ''}`, () => {
    if (fijo) {
      fijo.omitidos = fijo.omitidos.filter((m) => m !== mes);
      Storage.guardarFijos(estado.fijos);
    }
    estado.movimientos.push(mov);
    persistir();
  });
}

// ---------- Tarta ----------
function calcularQuesitos(movsMes) {
  const grupos = {};
  movsMes.filter((m) => m.tipo === 'gasto').forEach((m) => {
    grupos[m.categoria] ??= { etiqueta: m.categoria, valor: 0, color: colorDe(m), movs: [] };
    grupos[m.categoria].valor += m.importe;
    grupos[m.categoria].movs.push(m);
  });
  const quesitos = Object.values(grupos).sort((a, b) => b.valor - a.valor);

  // Lo que no te has gastado va en un quesito verde: así el círculo entero son tus ingresos
  const ingresos = sumar(movsMes, 'ingreso');
  const gastos = sumar(movsMes, 'gasto');
  if (ingresos > gastos) {
    quesitos.push({
      etiqueta: ETIQUETA_AHORRO,
      valor: ingresos - gastos,
      color: COLOR_AHORRO,
      movs: [],
      nota: `Ingresos ${formatoMoneda.format(ingresos)} − gastos ${formatoMoneda.format(gastos)}`,
    });
  }
  return quesitos;
}

function dibujarTarta() {
  // En el centro: lo que te queda este mes (en rojo si estás en negativo)
  const movsMes = movimientosDelMes();
  const queda = sumar(movsMes, 'ingreso') - sumar(movsMes, 'gasto');
  Charts.tarta(dom.grafica, estado.quesitos, {
    resaltado: estado.resaltado,
    titulo: movsMes.length ? 'Te queda' : 'Sin datos',
    cifra: formatoMoneda.format(queda),
    colorCifra: queda < 0 ? '#e03131' : queda > 0 ? '#2b8a3e' : '#222',
  });
  [...dom.leyenda.children].forEach((li, i) =>
    li.classList.toggle('activa', i === estado.resaltado || estado.quesitos[i]?.etiqueta === estado.filtro));
}

function mostrarTooltip(i, x, y) {
  const q = estado.quesitos[i];
  const total = estado.quesitos.reduce((s, q2) => s + q2.valor, 0);

  const titulo = crear('div', 'tooltip__titulo');
  titulo.append(crearPunto(q.color), q.etiqueta);
  const resumen = crear('p', 'tooltip__total',
    `${formatoMoneda.format(q.valor)} · ${Math.round((q.valor / total) * 100)}% del total`);
  const limite = estado.presupuestos[q.etiqueta];
  if (limite) {
    resumen.append(crear('br'),
      `Presupuesto: ${Math.round((q.valor / limite) * 100)} % de ${formatoMoneda.format(limite)}`);
  }

  if (q.nota) {
    dom.tooltip.replaceChildren(titulo, resumen, crear('p', 'tooltip__nota', q.nota));
    dom.tooltip.hidden = false;
    colocarTooltip(x, y);
    return;
  }

  const lista = crear('ul');
  const movs = [...q.movs].sort((a, b) => b.importe - a.importe);
  movs.slice(0, MAX_EN_TOOLTIP).forEach((m) => {
    const li = crear('li');
    li.append(crear('span', '', nombreDe(m)),crear('span', '', formatoMoneda.format(m.importe)));
    lista.append(li);
  });
  if (movs.length > MAX_EN_TOOLTIP) {
    lista.append(crear('li', 'mas', `y ${movs.length - MAX_EN_TOOLTIP} más…`));
  }

  dom.tooltip.replaceChildren(titulo, resumen, lista);
  dom.tooltip.hidden = false;
  colocarTooltip(x, y);
}

// Colocar el tooltip al lado del ratón sin salirse de la pantalla
function colocarTooltip(x, y) {
  const caja = dom.tarta.getBoundingClientRect();
  const anchoTip = dom.tooltip.offsetWidth;
  let izquierda = x + 16;
  if (caja.left + izquierda + anchoTip > window.innerWidth - 8) izquierda = x - anchoTip - 16;
  if (caja.left + izquierda < 8) izquierda = 8 - caja.left;
  dom.tooltip.style.left = `${izquierda}px`;
  dom.tooltip.style.top = `${y + 16}px`;
}

function resaltar(i, x, y) {
  if (i !== estado.resaltado) {
    estado.resaltado = i;
    dibujarTarta();
  }
  if (i === -1) dom.tooltip.hidden = true;
  else mostrarTooltip(i, x, y);
}

function posicionEnCanvas(e) {
  const r = dom.grafica.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// Clic en un quesito: la lista de abajo muestra solo esa categoría
function alternarFiltro(categoria) {
  if (categoria === ETIQUETA_AHORRO) return; // el quesito verde no es una categoría
  estado.filtro = estado.filtro === categoria ? null : categoria;
  renderLista();
  dibujarTarta();
}

function renderLeyenda() {
  const total = estado.quesitos.reduce((s, q) => s + q.valor, 0);
  dom.leyenda.replaceChildren(...estado.quesitos.map((q, i) => {
    const li = crear('li');
    li.dataset.indice = i;
    li.append(crearPunto(q.color), q.etiqueta,
      crear('span', 'cifra', `${Math.round((q.valor / total) * 100)}%`));
    return li;
  }));
}

// ---------- Lista ----------
function crearFila(mov, conAño = false) {
  const li = crear('li');
  li.dataset.id = mov.id;

  const info = crear('div', 'info');
  const concepto = crear('div', 'concepto', nombreDe(mov));
  concepto.title = nombreDe(mov);
  const fecha = (conAño ? formatoFechaConAño : formatoFecha).format(parseFecha(mov.fecha));
  info.append(concepto, crear('div', 'detalle', `${fecha} · ${mov.categoria}`));
  if (mov.fijoId) info.lastChild.append(crear('span', 'etiqueta-fijo', '↻ fijo'));

  const esIngreso = mov.tipo === 'ingreso';
  const importe = crear('span', `importe ${esIngreso ? 'verde' : ''}`,
    `${esIngreso ? '+' : '−'}${formatoMoneda.format(mov.importe)}`);

  const acciones = crear('div', 'acciones');
  const btnEditar = crear('button', '', 'editar');
  btnEditar.type = 'button';
  btnEditar.dataset.accion = 'editar';
  const btnBorrar = crear('button', '', '✕');
  btnBorrar.type = 'button';
  btnBorrar.dataset.accion = 'borrar';
  btnBorrar.setAttribute('aria-label', 'Borrar');
  acciones.append(btnEditar, btnBorrar);

  li.append(crearPunto(colorDe(mov)), info, importe, acciones);
  return li;
}

// ---------- Historial (buscador + filtros) ----------
function leerFiltros() {
  const numero = (input) => (input.value === '' ? null : parseFloat(input.value));
  return {
    texto: normalizar(dom.buscar.value.trim()),
    desde: dom.fDesde.value,
    hasta: dom.fHasta.value,
    tipo: dom.fTipo.value,
    categoria: dom.fCategoria.value,
    min: numero(dom.fMin),
    max: numero(dom.fMax),
  };
}

// Cuántos filtros hay puestos (el orden no cuenta: también se aplica a la vista del mes)
function contarFiltros(f) {
  return [f.texto, f.desde, f.hasta, f.tipo, f.categoria, f.min !== null, f.max !== null].filter(Boolean).length;
}

function ordenar(movs) {
  const [campo, sentido] = dom.fOrden.value.split('-');
  const signo = sentido === 'asc' ? 1 : -1;
  return [...movs].sort((a, b) => signo * (campo === 'importe'
    ? a.importe - b.importe
    : a.fecha.localeCompare(b.fecha)));
}

// Las fechas 'YYYY-MM-DD' se comparan como texto sin problema
function cumpleFiltros(m, f) {
  return (!f.texto || normalizar(`${m.descripcion} ${m.categoria}`).includes(f.texto))
    && (!f.desde || m.fecha >= f.desde)
    && (!f.hasta || m.fecha <= f.hasta)
    && (!f.tipo || m.tipo === f.tipo)
    && (!f.categoria || m.categoria === f.categoria)
    && (f.min === null || m.importe >= f.min)
    && (f.max === null || m.importe <= f.max);
}

// Con algún filtro puesto, la lista es el historial completo (todos los meses)
function renderHistorial(filtros) {
  const encontrados = ordenar(estado.movimientos.filter((m) => cumpleFiltros(m, filtros)));

  dom.lista.replaceChildren(...encontrados.map((m) => crearFila(m, true)));
  if (!encontrados.length) dom.lista.append(crear('li', 'vacio', 'Ningún movimiento cumple los filtros.'));

  const n = encontrados.length;
  const ingresos = sumar(encontrados, 'ingreso');
  const gastos = sumar(encontrados, 'gasto');
  const partes = [`${n} movimiento${n === 1 ? '' : 's'}`];
  if (ingresos) partes.push(`+${formatoMoneda.format(ingresos)}`);
  if (gastos) partes.push(`−${formatoMoneda.format(gastos)}`);
  dom.tituloLista.textContent = partes.join(' · ');
  dom.vacio.hidden = true;
}

function rellenarFiltroCategorias() {
  const actual = dom.fCategoria.value;
  const tipos = dom.fTipo.value ? [dom.fTipo.value] : ['gasto', 'ingreso'];
  const nombres = tipos.flatMap((t) => Object.keys(CATEGORIAS[t]));
  dom.fCategoria.replaceChildren(new Option('Todas', ''), ...nombres.map((n) => new Option(n, n)));
  dom.fCategoria.value = nombres.includes(actual) ? actual : '';
}

function quitarFiltros() {
  dom.buscar.value = '';
  [dom.fDesde, dom.fHasta, dom.fMin, dom.fMax].forEach((input) => { input.value = ''; });
  dom.fTipo.value = '';
  dom.fOrden.value = 'fecha-desc';
  rellenarFiltroCategorias();
  renderLista();
}

function renderLista() {
  const filtros = leerFiltros();
  const activos = contarFiltros(filtros);
  dom.btnFiltros.textContent = activos ? `Filtros (${activos})` : 'Filtros';
  dom.btnFiltros.classList.toggle('activos', activos > 0);
  if (activos) return renderHistorial(filtros);

  const movsMes = movimientosDelMes();
  const visibles = ordenar(movsMes
    .filter((m) => !estado.filtro || (m.tipo === 'gasto' && m.categoria === estado.filtro)));

  dom.lista.replaceChildren(...visibles.map((m) => crearFila(m)));

  if (estado.filtro) {
    const verTodo = crear('button', 'link', 'ver todo');
    verTodo.type = 'button';
    verTodo.addEventListener('click', () => alternarFiltro(estado.filtro));
    dom.tituloLista.replaceChildren(`Gastos en ${estado.filtro} `, verTodo);
  } else {
    dom.tituloLista.textContent = 'Este mes';
  }

  dom.vacio.hidden = movsMes.length > 0;
  $('#btn-ejemplo').hidden = estado.movimientos.length > 0;
}

// ---------- Presupuestos ----------
// A partir del 80 % avisamos de que te acercas; por encima del 100 % te has pasado
function nivelPresupuesto(gastado, limite) {
  const porcentaje = (gastado / limite) * 100;
  return { porcentaje, clase: porcentaje > 100 ? 'pasado' : porcentaje >= 80 ? 'cerca' : '' };
}

function gastadoEn(categoria, movs) {
  return movs.filter((m) => m.tipo === 'gasto' && m.categoria === categoria)
    .reduce((t, m) => t + m.importe, 0);
}

function renderPresupuestos(movsMes) {
  const categorias = Object.keys(CATEGORIAS.gasto).filter((c) => estado.presupuestos[c]);
  dom.sinPresupuestos.hidden = categorias.length > 0 || !dom.formPresupuestos.hidden;
  dom.btnEditarPresupuestos.hidden = categorias.length === 0 || !dom.formPresupuestos.hidden;

  dom.presupuestos.replaceChildren(...categorias.map((categoria) => {
    const limite = estado.presupuestos[categoria];
    const gastado = gastadoEn(categoria, movsMes);
    const { porcentaje, clase } = nivelPresupuesto(gastado, limite);

    const fila = crear('div', 'presupuesto__fila');
    fila.append(crearPunto(CATEGORIAS.gasto[categoria]), categoria,
      crear('span', 'presupuesto__cifras',
        `${formatoMoneda.format(gastado)} / ${formatoMoneda.format(limite)}`));

    const barra = crear('div', 'presupuesto__barra');
    const relleno = crear('div', `presupuesto__relleno ${clase}`);
    relleno.style.width = `${Math.min(100, porcentaje)}%`;
    barra.append(relleno);

    const resto = limite - gastado;
    const texto = resto >= 0
      ? `Te quedan ${formatoMoneda.format(resto)} (${Math.round(porcentaje)} %)`
      : `Te has pasado ${formatoMoneda.format(-resto)}`;

    const li = crear('li');
    li.append(fila, barra, crear('div', `presupuesto__estado ${clase}`, texto));
    return li;
  }));
}

// Después de anotar un gasto: ¿te acercas o te pasas del límite de esa categoría?
function avisarPresupuesto(categoria) {
  const limite = estado.presupuestos[categoria];
  if (!limite) return;
  const gastado = gastadoEn(categoria, movimientosDelMes());
  const { porcentaje, clase } = nivelPresupuesto(gastado, limite);
  if (!clase) return;
  dom.aviso.className = `aviso ${clase}`;
  dom.aviso.textContent = clase === 'pasado'
    ? `Te has pasado del presupuesto de ${categoria}: llevas ${formatoMoneda.format(gastado)} de ${formatoMoneda.format(limite)}.`
    : `Ojo: llevas el ${Math.round(porcentaje)} % del presupuesto de ${categoria} (${formatoMoneda.format(gastado)} de ${formatoMoneda.format(limite)}).`;
  dom.aviso.hidden = false;
}

function abrirEditorPresupuestos() {
  dom.camposPresupuestos.replaceChildren(...Object.entries(CATEGORIAS.gasto).map(([categoria, color]) => {
    const input = crear('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.placeholder = 'sin límite';
    input.name = categoria;
    input.value = estado.presupuestos[categoria] ?? '';
    const label = crear('label');
    label.append(crearPunto(color), categoria, input);
    return label;
  }));
  dom.formPresupuestos.hidden = false;
  dom.presupuestos.hidden = true;
  renderPresupuestos(movimientosDelMes());
  dom.camposPresupuestos.querySelector('input').focus();
}

function cerrarEditorPresupuestos() {
  dom.formPresupuestos.hidden = true;
  dom.presupuestos.hidden = false;
  renderPresupuestos(movimientosDelMes());
}

function guardarPresupuestos(e) {
  e.preventDefault();
  const nuevos = {};
  dom.camposPresupuestos.querySelectorAll('input').forEach((input) => {
    const limite = Math.round(parseFloat(input.value) * 100) / 100;
    if (limite > 0) nuevos[input.name] = limite; // vacío o 0 = sin límite
  });
  estado.presupuestos = nuevos;
  Storage.guardarPresupuestos(nuevos);
  cerrarEditorPresupuestos();
}

// ---------- Fijos ----------
// Crea los movimientos de cada fijo que falten, desde su primer mes hasta el mes actual.
// No se adelanta a meses futuros: el gasto se apunta cuando llega su mes.
function aplicarFijos() {
  const hoy = claveMes(new Date());
  let hayNuevos = false;
  estado.fijos.forEach((fijo) => {
    for (let mes = fijo.desde; mes <= hoy; mes = desplazarMes(mes, 1)) {
      if (fijo.omitidos.includes(mes)) continue;
      const yaEsta = estado.movimientos.some((m) => m.fijoId === fijo.id && m.fecha.startsWith(mes));
      if (yaEsta) continue;
      const dia = Math.min(fijo.dia, diasDelMes(mes)); // el 31 en febrero pasa a ser el 28/29
      estado.movimientos.push({
        id: generarId(),
        tipo: fijo.tipo,
        descripcion: fijo.descripcion,
        importe: fijo.importe,
        categoria: fijo.categoria,
        fecha: `${mes}-${String(dia).padStart(2, '0')}`,
        fijoId: fijo.id,
      });
      hayNuevos = true;
    }
  });
  if (hayNuevos) Storage.guardar(estado.movimientos);
}

function renderFijos() {
  dom.sinFijos.hidden = estado.fijos.length > 0;
  const ordenados = [...estado.fijos].sort((a, b) => a.dia - b.dia);
  dom.fijos.replaceChildren(...ordenados.map((fijo) => {
    const li = crear('li');
    const info = crear('div', 'info');
    info.append(crear('div', 'concepto', nombreDe(fijo)),
      crear('div', 'detalle', `Día ${fijo.dia} de cada mes · ${fijo.categoria}`));

    const esIngreso = fijo.tipo === 'ingreso';
    const importe = crear('span', `importe ${esIngreso ? 'verde' : ''}`,
      `${esIngreso ? '+' : '−'}${formatoMoneda.format(fijo.importe)}`);

    const acciones = crear('div', 'acciones');
    const quitar = crear('button', '', 'dejar de repetir');
    quitar.type = 'button';
    quitar.dataset.fijo = fijo.id;
    acciones.append(quitar);

    li.append(crearPunto(CATEGORIAS[fijo.tipo][fijo.categoria] ?? '#adb5bd'), info, importe, acciones);
    return li;
  }));
}

// Deja de apuntarse en los meses siguientes; lo ya apuntado se queda como está
function dejarDeRepetir(id) {
  const fijo = estado.fijos.find((f) => f.id === id);
  if (!fijo) return;
  estado.fijos = estado.fijos.filter((f) => f.id !== id);
  Storage.guardarFijos(estado.fijos);
  render();
  mostrarDeshacer(`«${nombreDe(fijo)}» ya no se repetirá`, () => {
    estado.fijos.push(fijo);
    Storage.guardarFijos(estado.fijos);
    aplicarFijos();
    persistir();
  });
}

// ---------- Barras de los últimos 6 meses ----------
function movimientosDe(clave) {
  return estado.movimientos.filter((m) => m.fecha.startsWith(clave));
}

// Los 6 meses que se ven: hasta el mes actual, salvo que el seleccionado
// quede fuera de esa ventana; entonces terminan en el seleccionado.
function mesesVisibles() {
  const hoy = claveMes(new Date());
  const dentro = estado.mes <= hoy && estado.mes > desplazarMes(hoy, -6);
  const fin = dentro ? hoy : estado.mes;
  return Array.from({ length: 6 }, (_, i) => {
    const clave = desplazarMes(fin, i - 5);
    const movs = movimientosDe(clave);
    return {
      clave,
      etiqueta: nombreMes(clave, { month: 'short' }),
      ingresos: sumar(movs, 'ingreso'),
      gastos: sumar(movs, 'gasto'),
    };
  });
}

function dibujarBarras(resaltado = -1) {
  estado.meses = mesesVisibles();
  Charts.barras(dom.graficaMeses, estado.meses, {
    seleccionado: estado.meses.findIndex((m) => m.clave === estado.mes),
    resaltado,
  });
}

function tooltipMes(i, x, y) {
  const tip = dom.tooltipMeses;
  if (i === -1) { tip.hidden = true; return; }
  const m = estado.meses[i];
  const titulo = crear('div', 'tooltip__titulo', nombreMes(m.clave, { month: 'long', year: 'numeric' }));
  tip.replaceChildren(titulo,
    crear('p', '', `Ingresos ${formatoMoneda.format(m.ingresos)}`),
    crear('p', '', `Gastos ${formatoMoneda.format(m.gastos)}`));
  tip.hidden = false;
  const ancho = dom.graficaMeses.clientWidth;
  tip.style.left = `${Math.min(x + 12, ancho - tip.offsetWidth)}px`;
  tip.style.top = `${Math.max(0, y - tip.offsetHeight - 12)}px`;
}

// ---------- Comparación con el mes anterior ----------
function renderComparacion(movsMes) {
  const gastosAhora = sumar(movsMes, 'gasto');
  const claveAnterior = desplazarMes(estado.mes, -1);
  const gastosAntes = sumar(movimientosDe(claveAnterior), 'gasto');
  const p = dom.comparacion;

  // Sin gastos en alguno de los dos meses no hay nada que comparar
  if (!gastosAhora || !gastosAntes) { p.hidden = true; return; }

  const diferencia = Math.round(((gastosAhora - gastosAntes) / gastosAntes) * 100);
  const mesAnterior = nombreMes(claveAnterior);
  p.hidden = false;
  if (diferencia === 0) {
    p.textContent = `Has gastado lo mismo que en ${mesAnterior}.`;
    return;
  }
  const masGasto = diferencia > 0;
  const cifra = crear('strong', masGasto ? 'rojo' : 'verde',
    `un ${Math.abs(diferencia)} % ${masGasto ? 'más' : 'menos'}`);
  p.replaceChildren('Llevas ', cifra,
    ` de gasto que en ${mesAnterior} (${formatoMoneda.format(gastosAntes)}).`);
}

// ---------- Render general ----------
function render() {
  dom.mes.value = estado.mes;
  const movsMes = movimientosDelMes();

  const ingresos = sumar(movsMes, 'ingreso');
  const gastos = sumar(movsMes, 'gasto');
  dom.totalIngresos.textContent = formatoMoneda.format(ingresos);
  dom.totalGastos.textContent = formatoMoneda.format(gastos);
  dom.totalBalance.textContent = formatoMoneda.format(ingresos - gastos);
  dom.totalBalance.className = ingresos - gastos < 0 ? 'rojo' : '';

  estado.quesitos = calcularQuesitos(movsMes);
  estado.resaltado = -1;
  dom.tooltip.hidden = true;
  // Si la categoría filtrada ya no tiene gastos este mes, quitamos el filtro
  if (!estado.quesitos.some((q) => q.etiqueta === estado.filtro)) estado.filtro = null;

  renderComparacion(movsMes);
  rellenarFiltroCategorias(); // por si se ha creado o borrado alguna categoría
  pintarEstadisticas();
  renderPresupuestos(movsMes);
  renderFijos();
  dom.tooltipMeses.hidden = true;
  dibujarBarras();
  renderLeyenda();
  dibujarTarta();
  renderLista();
}

function cambiarMes(clave) {
  estado.mes = clave;
  estado.filtro = null;
  estado.año = null; // las estadísticas vuelven al año del mes elegido
  render();
}

// ---------- Estadísticas ----------
// Por defecto se ve el año del mes elegido; con las flechas se puede ver otro
function añoVisible() {
  return estado.año ?? Number(estado.mes.slice(0, 4));
}

function pintarEstadisticas() {
  const año = añoVisible();
  dom.año.textContent = año;
  renderEstadisticas({
    lista: dom.estadisticas,
    categorias: dom.estadisticasCategorias,
    movimientos: estado.movimientos,
    año,
    apartado: totalApartado(),
  });
}

function cambiarAño(delta) {
  estado.año = añoVisible() + delta;
  pintarEstadisticas();
}

// ---------- Datos de ejemplo ----------
function cargarEjemplo() {
  const ejemplos = [
    ['ingreso', 'Nómina', 'Nómina', 1650, 1],
    ['gasto', 'Alquiler', 'Vivienda', 550, 2],
    ['gasto', 'Mercadona', 'Alimentación', 85.4, 5],
    ['gasto', 'Abono transporte', 'Transporte', 20, 6],
    ['gasto', 'Gasolina', 'Transporte', 45, 9],
    ['gasto', 'Luz', 'Facturas', 48.3, 10],
    ['gasto', 'Internet', 'Facturas', 30, 10],
    ['gasto', 'Cine', 'Ocio', 18, 12],
    ['gasto', 'Cena con amigos', 'Ocio', 32.5, 13],
    ['gasto', 'Lidl', 'Alimentación', 72.15, 14],
    ['gasto', 'Panadería', 'Alimentación', 9.8, 16],
    ['ingreso', 'Proyecto web', 'Freelance', 300, 18],
    ['gasto', 'Farmacia', 'Salud', 12.5, 20],
    ['gasto', 'Zapatillas', 'Ropa', 59.99, 22],
    ['gasto', 'Concierto', 'Ocio', 35, 25],
  ];
  const nuevos = [];
  for (let i = 0; i < 3; i++) {
    const clave = desplazarMes(estado.mes, -i);
    ejemplos.forEach(([tipo, descripcion, categoria, importe, dia]) => {
      const factor = tipo === 'ingreso' ? 1 : 0.7 + Math.random() * 0.6;
      nuevos.push({
        id: generarId(), tipo, descripcion, categoria,
        importe: Math.round(importe * factor * 100) / 100,
        fecha: `${clave}-${String(dia).padStart(2, '0')}`,
      });
    });
  }
  estado.movimientos.push(...nuevos);
  persistir();
}

// ---------- Exportar / importar / borrar ----------
function exportar() {
  const blob = new Blob([JSON.stringify(estado.movimientos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gastos-${hoyISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importar(e) {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try {
    const datos = JSON.parse(await archivo.text());
    if (!Array.isArray(datos)) throw new Error('formato');
    const ids = new Set(estado.movimientos.map((m) => m.id));
    const nuevos = datos.filter(Storage.esMovimientoValido)
      .map((m) => ({ ...m, id: m.id ?? generarId() }))
      .filter((m) => !ids.has(m.id));
    estado.movimientos.push(...nuevos);
    persistir();
    alert(`Importados ${nuevos.length} movimientos.`);
  } catch {
    alert('Ese archivo no es un JSON de movimientos válido.');
  }
}

function borrarTodo() {
  if (!estado.movimientos.length) return;
  if (!confirm('¿Borrar todos los movimientos y los fijos? No se puede deshacer.')) return;
  estado.movimientos = [];
  estado.fijos = []; // si no, se volverían a apuntar solos
  Storage.guardarFijos(estado.fijos);
  resetFormulario();
  persistir();
}

// ---------- Eventos ----------
dom.form.addEventListener('submit', onSubmit);
dom.tipo.addEventListener('change', () => rellenarCategorias());

// Categorías propias
dom.categoria.addEventListener('change', () => {
  if (dom.categoria.value === NUEVA_CATEGORIA) abrirFormCategoria();
  else dom.categoria.dataset.anterior = dom.categoria.value;
});
dom.formCategoria.addEventListener('submit', crearCategoria);
$('#btn-cancelar-categoria').addEventListener('click', cerrarFormCategoria);
dom.misCategorias.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-categoria]');
  if (boton) borrarCategoria(boton.dataset.categoria);
});

// Buscador (Escape lo vacía) y filtros del historial
dom.buscar.addEventListener('input', renderLista);
dom.buscar.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { dom.buscar.value = ''; renderLista(); }
});
dom.btnFiltros.addEventListener('click', () => {
  const abrir = dom.panelFiltros.hidden;
  dom.panelFiltros.hidden = !abrir;
  dom.btnFiltros.setAttribute('aria-expanded', String(abrir));
});
dom.panelFiltros.addEventListener('input', (e) => {
  if (e.target === dom.fTipo) rellenarFiltroCategorias();
  renderLista();
});
$('#f-limpiar').addEventListener('click', quitarFiltros);

// Deshacer
$('#toast-deshacer').addEventListener('click', () => {
  const deshacer = accionDeshacer;
  ocultarToast();
  deshacer?.();
});
dom.btnCancelar.addEventListener('click', resetFormulario);

dom.lista.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-accion]');
  if (!boton) return;
  const id = boton.closest('li').dataset.id;
  if (boton.dataset.accion === 'editar') editar(id);
  else eliminar(id);
});

// Ratón sobre la tarta
dom.grafica.addEventListener('mousemove', (e) => {
  const { x, y } = posicionEnCanvas(e);
  resaltar(Charts.quesitoEn(dom.grafica, x, y), x, y);
});
dom.grafica.addEventListener('mouseleave', () => resaltar(-1));
dom.grafica.addEventListener('click', (e) => {
  const { x, y } = posicionEnCanvas(e);
  const i = Charts.quesitoEn(dom.grafica, x, y);
  resaltar(i, x, y); // en móvil no hay hover: el toque muestra el desglose
  if (i !== -1) alternarFiltro(estado.quesitos[i].etiqueta);
});

// Ratón sobre la leyenda: mismo efecto que sobre el quesito
dom.leyenda.addEventListener('mouseover', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const i = Number(li.dataset.indice);
  const p = Charts.puntoDeQuesito(dom.grafica, i);
  resaltar(i, p.x, p.y);
});
dom.leyenda.addEventListener('mouseleave', () => resaltar(-1));
dom.leyenda.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (li) alternarFiltro(estado.quesitos[li.dataset.indice].etiqueta);
});

dom.mes.addEventListener('change', () => { if (dom.mes.value) cambiarMes(dom.mes.value); });
$('#mes-anterior').addEventListener('click', () => cambiarMes(desplazarMes(estado.mes, -1)));
$('#mes-siguiente').addEventListener('click', () => cambiarMes(desplazarMes(estado.mes, 1)));

$('#btn-ejemplo').addEventListener('click', cargarEjemplo);
$('#btn-exportar').addEventListener('click', exportar);
$('#input-importar').addEventListener('change', importar);
$('#btn-borrar-todo').addEventListener('click', borrarTodo);

let temporizador;
window.addEventListener('resize', () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    resaltar(-1);
    dibujarTarta();
    tooltipMes(-1);
    dibujarBarras();
  }, 150);
});

// Sincronizar si se cambian los datos en otra pestaña
window.addEventListener('storage', () => {
  estado.movimientos = Storage.cargar();
  estado.presupuestos = Storage.cargarPresupuestos();
  estado.fijos = Storage.cargarFijos();
  renderObjetivos();
  render();
});

$('#año-anterior').addEventListener('click', () => cambiarAño(-1));
$('#año-siguiente').addEventListener('click', () => cambiarAño(1));

dom.btnEditarPresupuestos.addEventListener('click', abrirEditorPresupuestos);
$('#btn-poner-presupuestos').addEventListener('click', abrirEditorPresupuestos);
$('#btn-cancelar-presupuestos').addEventListener('click', cerrarEditorPresupuestos);
dom.formPresupuestos.addEventListener('submit', guardarPresupuestos);

// Ratón sobre las barras: resalta el mes y enseña sus cifras; clic = ir a ese mes
dom.graficaMeses.addEventListener('mousemove', (e) => {
  const r = dom.graficaMeses.getBoundingClientRect();
  const x = e.clientX - r.left;
  const i = Charts.mesEn(dom.graficaMeses, x);
  dibujarBarras(i);
  tooltipMes(i, x, e.clientY - r.top);
});
dom.graficaMeses.addEventListener('mouseleave', () => {
  dibujarBarras();
  tooltipMes(-1);
});
dom.graficaMeses.addEventListener('click', (e) => {
  const r = dom.graficaMeses.getBoundingClientRect();
  const i = Charts.mesEn(dom.graficaMeses, e.clientX - r.left);
  if (i !== -1) cambiarMes(estado.meses[i].clave);
});

dom.fijos.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-fijo]');
  if (boton) dejarDeRepetir(boton.dataset.fijo);
});

// ---------- Inicio ----------
aplicarFijos(); // apunta los fijos de los meses que hayan pasado desde la última visita
iniciarObjetivos({ mostrarDeshacer, alCambiar: pintarEstadisticas });
resetFormulario();
render();
