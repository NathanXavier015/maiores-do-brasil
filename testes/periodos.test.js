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
  assert.deepEqual(p.map((x) => x.rotulo), ['Toda a história', 'Este século', 'Últimos 10 anos', 'Esta década']);
  // O século XXI começa em 2001; a década segue a convenção do site (decadaDe: 2021–2030).
  assert.deepEqual(p.map((x) => [x.de, x.ate]), [[1961, 2025], [2001, 2025], [2016, 2025], [2021, 2025]]);
  assert.deepEqual(p.map((x) => x.id), ['tudo', 'seculo', '10', 'decada']);
});

test('atalhos acompanham o último ano da base', () => {
  const p = Object.fromEntries(presetsDoPeriodo(1961, 2031).map((x) => [x.id, [x.de, x.ate]]));
  assert.deepEqual(p.decada, [2031, 2031], 'primeiro ano de uma década nova');
  assert.deepEqual(p.seculo, [2001, 2031]);
  const antiga = Object.fromEntries(presetsDoPeriodo(1961, 1995).map((x) => [x.id, [x.de, x.ate]]));
  assert.deepEqual(antiga.seculo, [1995, 1995], 'base antes de 2001: preso dentro da base');
  assert.deepEqual(antiga.decada, [1991, 1995]);
});
