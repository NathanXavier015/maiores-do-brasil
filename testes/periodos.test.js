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

import { normalizarIntervalo, presetsDoPeriodo } from '../js/periodos.js';

test('intervalo: troca se invertido e prende na base', () => {
  assert.deepEqual(normalizarIntervalo(2019, 2003, 1961, 2025), { de: 2003, ate: 2019 });
  assert.deepEqual(normalizarIntervalo(1900, 2100, 1961, 2025), { de: 1961, ate: 2025 });
  assert.deepEqual(normalizarIntervalo(undefined, undefined, 1961, 2025), { de: 1961, ate: 2025 });
  assert.deepEqual(normalizarIntervalo(2010, 2010, 1961, 2025), { de: 2010, ate: 2010 });
});

test('atalhos de período', () => {
  const p = presetsDoPeriodo(1961, 2025);
  assert.deepEqual(p.map((x) => x.rotulo), ['Toda a história', 'Últimos 10 anos', 'Desde 2013', '2003–2019']);
  assert.deepEqual(p.map((x) => [x.de, x.ate]), [[1961, 2025], [2016, 2025], [2013, 2025], [2003, 2019]]);
  assert.deepEqual(new Set(p.map((x) => x.id)).size, 4);
});
