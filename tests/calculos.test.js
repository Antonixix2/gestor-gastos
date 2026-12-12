import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  fijosPendientes, prevision, sugerenciasConcepto, buscarSugerencia, aCSV, resumenAño,
  ahorrado, cuotaMensual, sobranteDelMes, crearCopia, combinarCopia,
} from '../js/calculos.js';

// Generador de ids predecible para poder comparar resultados
function contador() {
  let n = 0;
  return () => `id-${++n}`;
}

const mov = (fecha, importe, tipo = 'gasto', extra = {}) => ({
  id: `${fecha}-${importe}-${tipo}`, tipo, descripcion: 'x', importe, categoria: 'Otros gastos', fecha, ...extra,
});

describe('fijosPendientes', () => {
  const alquiler = { id: 'f1', tipo: 'gasto', descripcion: 'Alquiler', importe: 500, categoria: 'Vivienda', dia: 31, desde: '2026-01', omitidos: [] };

  test('crea un movimiento por mes hasta el mes indicado', () => {
    const nuevos = fijosPendientes([alquiler], [], '2026-03', contador());
    assert.deepEqual(nuevos.map((m) => m.fecha), ['2026-01-31', '2026-02-28', '2026-03-31']);
    assert.ok(nuevos.every((m) => m.fijoId === 'f1' && m.importe === 500));
  });

  test('no repite los meses que ya están ni los omitidos', () => {
    const yaEsta = { ...mov('2026-01-31', 500), fijoId: 'f1' };
    const nuevos = fijosPendientes([{ ...alquiler, omitidos: ['2026-02'] }], [yaEsta], '2026-03', contador());
    assert.deepEqual(nuevos.map((m) => m.fecha), ['2026-03-31']);
  });
});

describe('prevision', () => {
  const marzo = [
    mov('2026-03-01', 500, 'gasto', { fijoId: 'f1' }), // fijo: no se extrapola
    mov('2026-03-05', 100),
    mov('2026-03-08', 50),
    mov('2026-03-20', 30), // apuntado con fecha futura: se suma tal cual
    mov('2026-03-01', 1500, 'ingreso'),
  ];

  test('extrapola solo el gasto variable hecho hasta hoy', () => {
    const r = prevision(marzo, '2026-03', new Date(2026, 2, 10));
    // 150 € en 10 días = 15 €/día → 465 € en 31 días, + 500 de fijo + 30 futuros
    assert.equal(r.gastoPrevisto, 995);
    assert.equal(r.quedaria, 505);
    assert.equal(r.diasRestantes, 21);
  });

  test('con meses anteriores, usa lo que se suele gastar de hoy a fin de mes', () => {
    const conHistoria = [
      ...marzo,
      // Febrero: alquiler a principio de mes (no se multiplica) y 200 € después del día 10
      mov('2026-02-01', 600), mov('2026-02-15', 120), mov('2026-02-25', 80),
      // Enero: 100 € después del día 10
      mov('2026-01-02', 600), mov('2026-01-20', 100),
    ];
    const r = prevision(conHistoria, '2026-03', new Date(2026, 2, 10));
    // 500 fijo + 150 hasta hoy + media(200, 100) = 150 (más que los 30 € futuros)
    assert.equal(r.gastoPrevisto, 800);
    assert.equal(r.segunHistoria, true);
  });

  test('no hay previsión para otros meses ni los primeros días', () => {
    assert.equal(prevision(marzo, '2026-02', new Date(2026, 2, 10)), null);
    assert.equal(prevision(marzo, '2026-03', new Date(2026, 2, 2)), null);
  });

  test('avisa con quedaria negativo si se va a gastar más de lo ingresado', () => {
    const r = prevision([mov('2026-03-02', 300), mov('2026-03-01', 1000, 'ingreso')], '2026-03', new Date(2026, 2, 3));
    assert.equal(r.gastoPrevisto, 3100);
    assert.ok(r.quedaria < 0);
  });
});

describe('sugerenciasConcepto', () => {
  const movs = [
    { ...mov('2026-01-05', 10), descripcion: 'Mercadona', categoria: 'Alimentación' },
    { ...mov('2026-02-05', 12), descripcion: 'mercadona ', categoria: 'Otros gastos' },
    { ...mov('2026-03-05', 20), descripcion: 'Cine', categoria: 'Ocio' },
    { ...mov('2026-03-06', 1000, 'ingreso'), descripcion: 'Nómina', categoria: 'Nómina' },
  ];

  test('ordena por uso, junta mayúsculas y se queda la última categoría', () => {
    const s = sugerenciasConcepto(movs, 'gasto');
    assert.deepEqual(s.map((x) => [x.descripcion, x.veces, x.categoria]), [
      ['mercadona', 2, 'Otros gastos'],
      ['Cine', 1, 'Ocio'],
    ]);
  });

  test('solo sugiere conceptos del mismo tipo', () => {
    assert.deepEqual(sugerenciasConcepto(movs, 'ingreso').map((x) => x.descripcion), ['Nómina']);
  });

  test('buscarSugerencia encuentra la coincidencia exacta sin mirar mayúsculas', () => {
    const s = sugerenciasConcepto(movs, 'gasto');
    assert.equal(buscarSugerencia(s, '  CINE ').categoria, 'Ocio');
    assert.equal(buscarSugerencia(s, 'Cin'), null);
    assert.equal(buscarSugerencia(s, ''), null);
  });
});

describe('aCSV', () => {
  test('usa «;», coma decimal, gastos en negativo y BOM para Excel', () => {
    const csv = aCSV([
      { ...mov('2026-03-02', 12.5), descripcion: 'Cena; con "amigos"', categoria: 'Ocio' },
      { ...mov('2026-03-01', 1000, 'ingreso'), descripcion: 'Nómina', categoria: 'Nómina' },
    ]);
    assert.ok(csv.startsWith('﻿Fecha;Tipo;Concepto;Categoría;Importe\r\n'));
    const filas = csv.trim().split('\r\n').slice(1);
    assert.deepEqual(filas, [
      '2026-03-01;Ingreso;Nómina;Nómina;1000,00',
      '2026-03-02;Gasto;"Cena; con ""amigos""";Ocio;-12,50',
    ]);
  });
});

describe('resumenAño', () => {
  const movs = [
    mov('2026-01-10', 100), mov('2026-01-15', 2000, 'ingreso'),
    mov('2026-02-10', 300), mov('2026-02-11', 50),
    mov('2025-12-10', 999), mov('2025-12-01', 500, 'ingreso'),
  ];

  test('calcula totales, medias y meses extremos del año', () => {
    const r = resumenAño(movs, 2026);
    assert.equal(r.ingresos, 2000);
    assert.equal(r.gastos, 450);
    assert.equal(r.ahorro, 1550);
    assert.equal(r.porcentajeAhorro, 78);
    assert.equal(r.mesesConDatos, 2);
    assert.equal(r.gastoMedio, 225);
    assert.deepEqual(r.mesMasGasto, ['2026-02', 350]);
    assert.deepEqual(r.mesMenosGasto, ['2026-01', 100]);
    assert.equal(r.mayorGasto.importe, 300);
  });

  test('el ahorro acumulado mira todos los años', () => {
    assert.equal(resumenAño(movs, 2026).ahorroAcumulado, 2500 - 1449);
  });

  test('devuelve null si el año no tiene nada', () => {
    assert.equal(resumenAño(movs, 2020), null);
  });
});

describe('objetivos', () => {
  test('ahorrado suma las aportaciones, también las negativas (sacar)', () => {
    const o = { aportaciones: [{ importe: 300 }, { importe: -50 }, { importe: 0.1 }, { importe: 0.2 }] };
    assert.equal(ahorrado(o), 250.3);
  });

  test('cuotaMensual reparte lo que falta entre los meses que quedan, contando el actual', () => {
    assert.deepEqual(cuotaMensual(1200, '2027-05-31', new Date(2026, 11, 12)), { meses: 6, alMes: 200 });
    assert.deepEqual(cuotaMensual(100, '2026-12-31', new Date(2026, 11, 12)), { meses: 1, alMes: 100 });
  });

  test('sobranteDelMes descuenta lo ya apartado desde ese mes', () => {
    const movs = [mov('2026-11-01', 1000, 'ingreso'), mov('2026-11-05', 700)];
    const objetivos = [
      { aportaciones: [{ fecha: '2026-12-01', importe: 100, origen: '2026-11' }, { fecha: '2026-12-01', importe: 999 }] },
    ];
    assert.deepEqual(sobranteDelMes(movs, objetivos, '2026-11'), { balance: 300, yaApartado: 100, disponible: 200 });
  });
});

describe('copia de seguridad', () => {
  const vacio = { movimientos: [], presupuestos: {}, fijos: [], categorias: [], objetivos: [] };
  const datos = {
    movimientos: [mov('2026-03-01', 10)],
    presupuestos: { Ocio: 80 },
    fijos: [{ id: 'f1', tipo: 'gasto', descripcion: 'Netflix', importe: 13, categoria: 'Ocio', dia: 5, desde: '2026-01', omitidos: [] }],
    categorias: [{ tipo: 'gasto', nombre: 'Mascotas', color: '#862e9c' }],
    objetivos: [{ id: 'o1', nombre: 'Viaje', meta: 1000, fechaLimite: '', aportaciones: [] }],
  };

  test('una copia se puede volver a cargar entera', () => {
    const copia = JSON.parse(JSON.stringify(crearCopia(datos)));
    const r = combinarCopia(vacio, copia, contador());
    assert.deepEqual(r.cuentas, { movimientos: 1, fijos: 1, objetivos: 1, categorias: 1, presupuestos: 1 });
    assert.deepEqual(r.presupuestos, { Ocio: 80 });
  });

  test('cargar la misma copia dos veces no duplica nada', () => {
    const copia = crearCopia(datos);
    const una = combinarCopia(vacio, copia, contador());
    const dos = combinarCopia(una, copia, contador());
    assert.equal(dos.movimientos.length, 1);
    assert.equal(dos.fijos.length, 1);
    assert.equal(dos.categorias.length, 1);
    assert.equal(dos.cuentas.movimientos, 0);
  });

  test('acepta el formato antiguo (solo un array de movimientos)', () => {
    const r = combinarCopia(vacio, [mov('2026-03-01', 10), { roto: true }], contador());
    assert.equal(r.movimientos.length, 1);
    assert.deepEqual(r.cuentas, { movimientos: 1 });
  });

  test('rechaza archivos que no son una copia', () => {
    assert.throws(() => combinarCopia(vacio, { hola: 1 }, contador()));
    assert.throws(() => combinarCopia(vacio, null, contador()));
  });
});
