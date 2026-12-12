import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esMovimientoValido, esFijoValido, esObjetivoValido, esCategoriaValida } from '../js/storage.js';

const movimiento = { id: 'a', tipo: 'gasto', descripcion: 'Pan', importe: 1.2, categoria: 'Alimentación', fecha: '2026-03-01' };

test('un movimiento correcto es válido', () => {
  assert.equal(esMovimientoValido(movimiento), true);
});

test('se rechazan movimientos rotos o manipulados', () => {
  assert.equal(esMovimientoValido(null), false);
  assert.equal(esMovimientoValido({ ...movimiento, tipo: 'regalo' }), false);
  assert.equal(esMovimientoValido({ ...movimiento, importe: -5 }), false);
  assert.equal(esMovimientoValido({ ...movimiento, importe: '5' }), false);
  assert.equal(esMovimientoValido({ ...movimiento, fecha: '01/03/2026' }), false);
});

test('fijos: el día tiene que estar entre 1 y 31', () => {
  const fijo = { id: 'f', tipo: 'gasto', descripcion: 'Alquiler', importe: 500, categoria: 'Vivienda', dia: 1, desde: '2026-01', omitidos: [] };
  assert.equal(esFijoValido(fijo), true);
  assert.equal(esFijoValido({ ...fijo, dia: 0 }), false);
  assert.equal(esFijoValido({ ...fijo, dia: 32 }), false);
  assert.equal(esFijoValido({ ...fijo, desde: '2026-1' }), false);
});

test('objetivos: meta positiva, fecha opcional y aportaciones correctas', () => {
  const objetivo = { id: 'o', nombre: 'Viaje', meta: 1000, fechaLimite: '', aportaciones: [{ fecha: '2026-03-01', importe: 50 }] };
  assert.equal(esObjetivoValido(objetivo), true);
  assert.equal(esObjetivoValido({ ...objetivo, fechaLimite: '2027-06-30' }), true);
  assert.equal(esObjetivoValido({ ...objetivo, meta: 0 }), false);
  assert.equal(esObjetivoValido({ ...objetivo, nombre: '   ' }), false);
  assert.equal(esObjetivoValido({ ...objetivo, aportaciones: [{ fecha: '2026-03-01', importe: 50, origen: '2026-02' }] }), true);
  assert.equal(esObjetivoValido({ ...objetivo, aportaciones: [{ fecha: 'ayer', importe: 50 }] }), false);
});

test('categorías: nombre no vacío y color #rrggbb', () => {
  assert.equal(esCategoriaValida({ tipo: 'gasto', nombre: 'Mascotas', color: '#862e9c' }), true);
  assert.equal(esCategoriaValida({ tipo: 'gasto', nombre: '', color: '#862e9c' }), false);
  assert.equal(esCategoriaValida({ tipo: 'gasto', nombre: 'X', color: 'red' }), false);
});
