import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { VERSAO_LINK, lerHash, montarHash, codificarVisao, decodificarVisao } from '../js/link.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const PADRAO = { competicao: 'todas', modo: 'tudo', periodo: 0 };

test('sem hash ou hash desconhecido: nada a restaurar', () => {
  for (const h of ['', '#', '#como-funciona', '#formula', '#f', '#xyz=1']) {
    assert.deepEqual(lerHash(h), { formula: null, visao: null, aba: null, versao: 0 }, h);
  }
});

test('hash simples da aba (#ranking, #linha-do-tempo, #meu-time)', () => {
  assert.equal(lerHash('#ranking').aba, 'ranking');
  assert.equal(lerHash('#linha-do-tempo').aba, 'linha');
  assert.equal(lerHash('#meu-time').aba, 'meu-time');
  assert.equal(lerHash('#linha-do-tempo').formula, null);
});

test('link antigo (só #f=) continua abrindo, como versão 1', () => {
  assert.deepEqual(lerHash('#f=eyJ2IjoxLCJkIjp7fX0'), { formula: 'eyJ2IjoxLCJkIjp7fX0', visao: null, aba: null, versao: 1 });
  assert.deepEqual(lerHash('#f='), { formula: '', visao: null, aba: null, versao: 1 });
});

test('link novo: fórmula, visão e aba', () => {
  const h = lerHash('#f=abc_-1&v=2&visao=lib.decadas.2011&aba=linha-do-tempo');
  assert.deepEqual(h, { formula: 'abc_-1', visao: 'lib.decadas.2011', aba: 'linha', versao: 2 });
});

test('#f=…&aba=… sem versão também abre; aba desconhecida e parâmetros novos são ignorados', () => {
  assert.equal(lerHash('#f=abc&aba=meu-time').aba, 'meu-time');
  assert.equal(lerHash('#f=abc&aba=linha').aba, 'linha', 'nome curto da aba também vale');
  const futuro = lerHash('#f=abc&v=9&aba=outra&cor=azul');
  assert.equal(futuro.formula, 'abc');
  assert.equal(futuro.aba, null);
  assert.equal(futuro.versao, 9);
});

test('montarHash: aba sozinha vira #nome; ranking fica sem hash', () => {
  assert.equal(montarHash({ aba: 'ranking' }), '');
  assert.equal(montarHash({ aba: 'linha' }), '#linha-do-tempo');
  assert.equal(montarHash({ aba: 'meu-time' }), '#meu-time');
  assert.equal(montarHash({}), '');
});

test('montarHash: fórmula com visão e aba, só o que não é padrão, com a versão', () => {
  assert.equal(montarHash({ formula: 'abc', visao: PADRAO, aba: 'ranking' }), '#f=abc', 'visão e aba padrão: igual ao link antigo');
  assert.equal(montarHash({ formula: 'abc', visao: { competicao: 'lib', modo: 'decadas', periodo: 2011 }, aba: 'ranking' }),
    `#f=abc&v=${VERSAO_LINK}&visao=lib.decadas.2011`);
  assert.equal(montarHash({ formula: 'abc', visao: PADRAO, aba: 'linha' }), `#f=abc&v=${VERSAO_LINK}&aba=linha-do-tempo`);
});

test('ida e volta: o que montarHash escreve, lerHash e decodificarVisao leem igual', () => {
  const visoes = [
    { competicao: 'lib', modo: 'tudo', periodo: 0 },
    { competicao: 'todas', modo: 'blocos', periodo: 3 },
    { competicao: 'br', modo: 'decadas', periodo: 1991 },
    { competicao: 'tor', modo: 'tudo', periodo: 0 },
  ];
  for (const visao of visoes) {
    for (const aba of ['ranking', 'linha', 'meu-time']) {
      const h = lerHash(montarHash({ formula: 'XYZ', visao, aba }));
      assert.equal(h.formula, 'XYZ');
      assert.equal(h.aba, aba === 'ranking' ? null : aba);
      assert.deepEqual(decodificarVisao(h.visao, base), visao);
    }
  }
});

test('codificarVisao: padrão vira null; período só quando há período', () => {
  assert.equal(codificarVisao(PADRAO), null);
  assert.equal(codificarVisao({ competicao: 'mun', modo: 'tudo', periodo: 0 }), 'mun.tudo');
  assert.equal(codificarVisao({ competicao: 'todas', modo: 'blocos', periodo: 0 }), 'todas.blocos.0');
});

test('decodificarVisao recusa o que não existe nesta base (cai na visão padrão)', () => {
  for (const t of [null, '', 'xyz.tudo', 'lib.semana', 'lib.blocos', 'lib.blocos.99', 'lib.blocos.-1', 'lib.blocos.1.5',
    'lib.decadas.2010', 'lib.decadas.1941', 'tor.blocos.0', 'tor.decadas.2021', 'lib.tudo.3', 'lib']) {
    assert.equal(decodificarVisao(t, base), null, String(t));
  }
  assert.deepEqual(decodificarVisao('lib.decadas.2021', base), { competicao: 'lib', modo: 'decadas', periodo: 2021 });
  assert.deepEqual(decodificarVisao('br.decadas.1951', base), { competicao: 'br', modo: 'decadas', periodo: 1951 }, 'a base começa em 1959');
  assert.deepEqual(decodificarVisao('cb.blocos.6', base), { competicao: 'cb', modo: 'blocos', periodo: 6 });
  assert.deepEqual(decodificarVisao('est.blocos.0', base), { competicao: 'est', modo: 'blocos', periodo: 0 }, 'estaduais têm ano: valem nos períodos');
  // Um ano: a classificação ao fim dele (a torcida vale, por ser acumulada); fora da base, cai na visão padrão.
  assert.deepEqual(decodificarVisao('todas.ano.1985', base), { competicao: 'todas', modo: 'ano', periodo: 1985 });
  assert.deepEqual(decodificarVisao('tor.ano.2000', base), { competicao: 'tor', modo: 'ano', periodo: 2000 });
  for (const t of ['todas.ano.1950', 'todas.ano.2026', 'todas.ano', 'todas.ano.x']) assert.equal(decodificarVisao(t, base), null, t);
});
