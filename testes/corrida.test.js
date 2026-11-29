import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barrasDoAno } from '../js/ui/corrida.js';

const l = (clube, posicao, total) => ({ clube, posicao, total });

test('largura proporcional ao maior total do ano, na ordem das posições', () => {
  const barras = barrasDoAno([l('A', 1, 200), l('B', 2, 100), l('C', 3, 50)]);
  assert.deepEqual(barras.map((b) => b.clube), ['A', 'B', 'C']);
  assert.deepEqual(barras.map((b) => b.fracao), [1, 0.5, 0.25]);
  assert.ok(barras.every((b) => !b.negativo));
});

test('total negativo: barra mínima e marcado como negativo', () => {
  const barras = barrasDoAno([l('A', 1, 100), l('B', 2, 0), l('C', 3, -40)]);
  assert.deepEqual(barras.map((b) => b.fracao), [1, 0, 0]);
  assert.deepEqual(barras.map((b) => b.negativo), [false, false, true]);
});

test('ano com todos em zero (ou abaixo) não divide por zero', () => {
  const barras = barrasDoAno([l('A', 1, 0), l('B', 1, 0), l('C', 3, -5)]);
  assert.deepEqual(barras.map((b) => b.fracao), [0, 0, 0]);
  assert.deepEqual(barras.map((b) => b.posicao), [1, 1, 3], 'empatados compartilham a posição');
});
