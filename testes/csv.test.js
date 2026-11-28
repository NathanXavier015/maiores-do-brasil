import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, celulaParaClubes } from '../js/csv.js';

const esperado = {
  cabecalho: ['ano', 'campeao'],
  linhas: [{ ano: '2025', campeao: 'Flamengo' }],
};

test('separador ponto e vírgula', () => {
  assert.deepEqual(parseCSV('ano;campeao\n2025;Flamengo\n'), esperado);
});

test('BOM, CRLF e linhas vazias', () => {
  assert.deepEqual(parseCSV('﻿ano;campeao\r\n2025;Flamengo\r\n\r\n'), esperado);
});

test('separador vírgula detectado', () => {
  assert.deepEqual(parseCSV('ano,campeao\n2025,Flamengo'), esperado);
});

test('aspas com separador dentro', () => {
  const r = parseCSV('ano;obs\n2025;"a; b"');
  assert.equal(r.linhas[0].obs, 'a; b');
});

test('espaços aparados', () => {
  assert.deepEqual(parseCSV('ano ; campeao\n 2025 ; Flamengo '), esperado);
});

test('celulaParaClubes', () => {
  assert.deepEqual(celulaParaClubes('Palmeiras/Botafogo'), ['Palmeiras', 'Botafogo']);
  assert.deepEqual(celulaParaClubes(' - '), []);
  assert.deepEqual(celulaParaClubes(''), []);
  assert.deepEqual(celulaParaClubes('Botafogo / Vasco'), ['Botafogo', 'Vasco']);
});
