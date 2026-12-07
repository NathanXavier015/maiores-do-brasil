import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { htmlLideres, textoSegmento } from '../js/ui/lideres.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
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
  assert.equal(contar(h, /<li class="ld-seg[^"]*"/g), 7);
  assert.match(h, /data-dica="Flamengo liderou em 2013"/);
  assert.match(h, /data-dica="Cruzeiro liderou de 2014 a 2018"[^>]*style="flex-grow:5;|style="flex-grow:5;[^>]*data-dica="Cruzeiro liderou de 2014 a 2018"/);
  assert.equal(contar(h, /<li class="ld-fato">/g), 3);
  assert.match(h, /Cruzeiro liderou 2014–2018/);
  assert.ok(!h.includes('NaN'));
});

test('trecho estreito esconde o nome e o período', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const h = htmlLideres({ linha: lt, base, largura: 360 });
  const flamengo = /<li class="ld-seg[^"]*"[^>]*data-dica="Flamengo liderou em 1959"[^>]*>(.*?)<\/li>/.exec(h)[1];
  assert.ok(!flamengo.includes('ld-sigla'), 'um ano em 360 px: sem sigla');
  assert.match(h, /data-dica="Santos liderou de 1962 a 2004"[^>]*>.*?ld-sigla.*?1962–2004/);
});
