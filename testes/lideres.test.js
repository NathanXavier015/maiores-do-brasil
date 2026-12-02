import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { htmlLideres, textoSegmento } from '../js/ui/lideres.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('../dados/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const contar = (texto, re) => (texto.match(re) || []).length;

test('texto de cada trecho', () => {
  assert.equal(textoSegmento({ clubes: ['Santos'], de: 1962, ate: 2002 }), 'Santos liderou de 1962 a 2002');
  assert.equal(textoSegmento({ clubes: ['Santos'], de: 1962, ate: 1962 }), 'Santos liderou em 1962');
  assert.equal(textoSegmento({ clubes: ['A', 'B'], de: 1961, ate: 1963 }), 'Empate em 1º (A e B) de 1961 a 1963');
  assert.equal(textoSegmento({ clubes: ['A', 'B', 'C'], de: 1961, ate: 1961 }), 'Empate em 1º (A, B e C) em 1961');
});

test('faixa com um trecho por liderança, proporcional aos anos, e fatos', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base), 'todas', { de: 2013, desde: 2013 });
  const h = htmlLideres({ linha: lt, base, largura: 800 });
  assert.equal(contar(h, /<li class="ld-seg[^"]*"/g), 3);
  assert.match(h, /data-dica="Flamengo liderou de 2013 a 2017"/);
  assert.match(h, /style="flex-grow:5;/);
  assert.match(h, /data-dica="Cruzeiro liderou em 2018"/);
  assert.equal(contar(h, /<li class="ld-fato">/g), 3);
  assert.match(h, /Flamengo liderou 2019–2025/);
  assert.ok(!h.includes('NaN'));
});

test('trecho estreito esconde o nome e o período', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const h = htmlLideres({ linha: lt, base, largura: 360 });
  const flamengo = /<li class="ld-seg[^"]*"[^>]*data-dica="Flamengo liderou de 1959 a 1961"[^>]*>(.*?)<\/li>/.exec(h)[1];
  assert.ok(!flamengo.includes('ld-sigla'), 'três anos em 360 px: sem sigla');
  assert.match(h, /data-dica="Santos liderou de 1962 a 2003"[^>]*>.*?ld-sigla.*?1962–2003/);
});
