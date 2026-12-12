/**
 * Gráfica de tarta (con agujero en el centro) dibujada con Canvas 2D.
 * Guarda la geometría de cada quesito para saber cuál hay bajo el ratón.
 */
const geometrias = new WeakMap(); // canvas -> { cx, cy, rInt, rExt, quesitos }

/** Color de una variable CSS (así las gráficas siguen el modo claro u oscuro). */
export function colorCSS(nombre) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${nombre}`).trim();
}

function preparar(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, ancho: width, alto: height };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{etiqueta:string, valor:number, color:string}[]} datos
 * @param {{resaltado?:number, titulo:string, cifra:string, colorCifra?:string}} opciones
 */
export function tarta(canvas, datos, { resaltado = -1, titulo, cifra, colorCifra = colorCSS('texto') }) {
  const { ctx, ancho, alto } = preparar(canvas);
  const cx = ancho / 2;
  const cy = alto / 2;
  const rExt = Math.min(ancho, alto) / 2 - 12; // margen para que el quesito resaltado "salga"
  const rInt = rExt * 0.58;
  const total = datos.reduce((s, d) => s + d.valor, 0);
  const quesitos = [];

  if (total === 0) {
    // Anillo gris vacío
    ctx.beginPath();
    ctx.arc(cx, cy, rExt, 0, Math.PI * 2);
    ctx.arc(cx, cy, rInt, 0, Math.PI * 2, true);
    ctx.fillStyle = colorCSS('superficie');
    ctx.fill();
  }

  let inicio = 0; // ángulo acumulado, 0 = arriba, sentido horario
  datos.forEach((d, i) => {
    const fin = inicio + (d.valor / total) * Math.PI * 2;
    quesitos.push({ inicio, fin });

    // El quesito resaltado se separa un poco del centro y crece
    const medio = (inicio + fin) / 2 - Math.PI / 2;
    const salto = i === resaltado ? 8 : 0;
    const dx = Math.cos(medio) * salto;
    const dy = Math.sin(medio) * salto;

    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, rExt, inicio - Math.PI / 2, fin - Math.PI / 2);
    ctx.arc(cx + dx, cy + dy, rInt, fin - Math.PI / 2, inicio - Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = d.color;
    ctx.globalAlpha = resaltado === -1 || i === resaltado ? 1 : 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    // Línea del color del fondo entre quesitos
    ctx.strokeStyle = colorCSS('fondo');
    ctx.lineWidth = 2;
    ctx.stroke();

    inicio = fin;
  });

  // Texto del centro
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorCSS('apagado');
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(titulo, cx, cy - 14);
  ctx.fillStyle = colorCifra;
  ctx.font = `bold ${rInt > 70 ? 24 : 18}px system-ui, sans-serif`;
  ctx.fillText(cifra, cx, cy + 12);

  geometrias.set(canvas, { cx, cy, rInt, rExt, quesitos });
}

/** Índice del quesito que hay en (x, y) (px relativos al canvas), o -1. */
export function quesitoEn(canvas, x, y) {
  const g = geometrias.get(canvas);
  if (!g) return -1;
  const dx = x - g.cx;
  const dy = y - g.cy;
  const distancia = Math.hypot(dx, dy);
  if (distancia < g.rInt || distancia > g.rExt + 10) return -1;
  // atan2 mide desde la derecha; lo pasamos a "desde arriba, sentido horario"
  let angulo = Math.atan2(dy, dx) + Math.PI / 2;
  if (angulo < 0) angulo += Math.PI * 2;
  return g.quesitos.findIndex((q) => angulo >= q.inicio && angulo < q.fin);
}

/** Punto en el borde exterior del quesito i (para colocar el tooltip). */
export function puntoDeQuesito(canvas, i) {
  const g = geometrias.get(canvas);
  const q = g?.quesitos[i];
  if (!q) return null;
  const medio = (q.inicio + q.fin) / 2 - Math.PI / 2;
  const r = (g.rInt + g.rExt) / 2;
  return { x: g.cx + Math.cos(medio) * r, y: g.cy + Math.sin(medio) * r };
}

// Redondea el máximo del eje a un número "bonito" (1, 2, 2.5, 5 × 10^n)
function maximoBonito(valor) {
  const exp = Math.pow(10, Math.floor(Math.log10(valor)));
  const f = valor / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}

/**
 * Barras agrupadas de ingresos (verde) y gastos (rojo) por mes.
 * @param {HTMLCanvasElement} canvas
 * @param {{etiqueta:string, ingresos:number, gastos:number}[]} meses
 * @param {{seleccionado?:number, resaltado?:number}} opciones
 */
export function barras(canvas, meses, { seleccionado = -1, resaltado = -1 } = {}) {
  const { ctx, ancho, alto } = preparar(canvas);
  const margen = { arriba: 10, abajo: 28, izquierda: 44 };
  const areaW = ancho - margen.izquierda;
  const areaH = alto - margen.arriba - margen.abajo;
  const maxEje = maximoBonito(Math.max(1, ...meses.flatMap((m) => [m.ingresos, m.gastos])));
  const y = (v) => margen.arriba + areaH - (v / maxEje) * areaH;
  const base = Math.round(y(0)) + 0.5;
  const grupoW = areaW / meses.length;

  // Fondo gris del mes seleccionado y del mes bajo el ratón
  [seleccionado, resaltado].forEach((i, n) => {
    if (i < 0) return;
    ctx.fillStyle = colorCSS(n === 0 ? 'superficie' : 'superficie-2');
    ctx.fillRect(margen.izquierda + grupoW * i + 2, 0, grupoW - 4, alto);
  });

  // Líneas de guía y números del eje
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const valor = (maxEje / 4) * i;
    const py = Math.round(y(valor)) + 0.5;
    ctx.strokeStyle = colorCSS(i === 0 ? 'linea-fuerte' : 'superficie');
    ctx.beginPath();
    ctx.moveTo(margen.izquierda, py);
    ctx.lineTo(ancho, py);
    ctx.stroke();
    ctx.fillStyle = colorCSS('apagado');
    ctx.fillText(Math.round(valor).toLocaleString('es-ES'), margen.izquierda - 8, py);
  }

  // Barras y nombre del mes
  const barraW = Math.min(16, grupoW * 0.25);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  meses.forEach((m, i) => {
    const centro = margen.izquierda + grupoW * i + grupoW / 2;
    ctx.fillStyle = '#37b24d';
    ctx.fillRect(centro - barraW - 1, y(m.ingresos), barraW, base - y(m.ingresos));
    ctx.fillStyle = '#f03e3e';
    ctx.fillRect(centro + 1, y(m.gastos), barraW, base - y(m.gastos));

    ctx.fillStyle = colorCSS(i === seleccionado ? 'texto' : 'apagado');
    ctx.font = `${i === seleccionado ? 'bold ' : ''}12px system-ui, sans-serif`;
    ctx.fillText(m.etiqueta, centro, base + 8);
  });

  geometrias.set(canvas, { izquierda: margen.izquierda, grupoW, n: meses.length });
}

/** Índice del mes (columna) que hay en la x dada, o -1. */
export function mesEn(canvas, x) {
  const g = geometrias.get(canvas);
  if (!g || x < g.izquierda) return -1;
  const i = Math.floor((x - g.izquierda) / g.grupoW);
  return i < g.n ? i : -1;
}

/** Centro (x) de la columna del mes i, para colocar el tooltip al usar el teclado. */
export function centroDeMes(canvas, i) {
  const g = geometrias.get(canvas);
  return g ? g.izquierda + g.grupoW * i + g.grupoW / 2 : 0;
}
