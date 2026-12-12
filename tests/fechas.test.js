import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveMes, parseFecha, desplazarMes, diasDelMes, nombreMes } from '../js/fechas.js';

test('claveMes devuelve YYYY-MM con el mes en dos cifras', () => {
  assert.equal(claveMes(new Date(2026, 0, 15)), '2026-01');
  assert.equal(claveMes(new Date(2026, 11, 31)), '2026-12');
});

test('parseFecha lee la fecha en hora local, no en UTC', () => {
  const d = parseFecha('2026-03-01');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 2);
  assert.equal(d.getDate(), 1);
});

test('desplazarMes cruza el cambio de año en los dos sentidos', () => {
  assert.equal(desplazarMes('2026-12', 1), '2027-01');
  assert.equal(desplazarMes('2026-01', -1), '2025-12');
  assert.equal(desplazarMes('2026-06', -18), '2024-12');
});

test('diasDelMes tiene en cuenta los años bisiestos', () => {
  assert.equal(diasDelMes('2024-02'), 29);
  assert.equal(diasDelMes('2026-02'), 28);
  assert.equal(diasDelMes('2026-04'), 30);
  assert.equal(diasDelMes('2026-12'), 31);
});

test('nombreMes da el nombre en español, largo o corto', () => {
  assert.equal(nombreMes('2026-12'), 'diciembre');
  assert.equal(nombreMes('2026-12', { month: 'short' }), 'dic');
});
