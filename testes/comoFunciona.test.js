import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { exemploComoFunciona } from '../js/comoFunciona.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const linhasDe = (cfg) => calcularRanking(base, cfg, TUDO);

test('fórmula do autor: o título que mais valeu para o líder, em palavras simples e com a conta', () => {
  const t = exemploComoFunciona(linhasDe(configPadrao(base)));
  assert.equal(t, 'Exemplo: o São Paulo foi campeão brasileiro em 2008. Na fórmula do autor, esse título vale 12 pontos, '
    + 'vezes 3 do peso da época e vezes 3 do bônus por sequência (foi o tri): 12 × 3 × 3 = 108 pontos.');
});

test('sem peso da época nem sequência: só os pontos da colocação', () => {
  const cfg = configPadrao(base);
  cfg.pesoHistorico.ligado = false;
  cfg.sequencia.ligado = false;
  const t = exemploComoFunciona(linhasDe(cfg));
  assert.match(t, /^Exemplo: o .+ foi campeão (brasileiro|mundial|d[oa] .+) em \d{4}\. Na fórmula do autor, esse título vale \d+ pontos\.$/);
  assert.doesNotMatch(t, /×/);
});

test('só peso da época: uma multiplicação', () => {
  const cfg = configPadrao(base);
  cfg.sequencia.ligado = false;
  const t = exemploComoFunciona(linhasDe(cfg));
  assert.match(t, /vezes \d+ do peso da época: \d+ × \d+ = \d+ pontos\.$/);
});

test('sem nenhum resultado positivo: null', () => {
  assert.equal(exemploComoFunciona([]), null);
});
