import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocoDe, rotuloBloco, numeroDeBlocos, decadaDe, rotuloDecada, listarDecadas } from '../js/periodos.js';

test('blocos com base até 2025', () => {
  assert.equal(blocoDe(2025, 2025), 0);
  assert.equal(blocoDe(2016, 2025), 0);
  assert.equal(blocoDe(2015, 2025), 1);
  assert.equal(blocoDe(1961, 2025), 6);
  assert.equal(rotuloBloco(0, 2025), '2016–2025');
  assert.equal(numeroDeBlocos(1961, 2025), 7);
});

test('temporada nova anda os blocos', () => {
  assert.equal(rotuloBloco(0, 2026), '2017–2026');
  assert.equal(blocoDe(2016, 2026), 1);
});

test('décadas reais', () => {
  assert.equal(decadaDe(2021), 2021);
  assert.equal(decadaDe(2030), 2021);
  assert.equal(decadaDe(1961), 1961);
  assert.equal(decadaDe(1970), 1961);
  assert.equal(rotuloDecada(2021), '2021–2030');
  const l = listarDecadas(1961, 2025);
  assert.equal(l[0], 2021);
  assert.equal(l.at(-1), 1961);
  assert.equal(l.length, 7);
});
