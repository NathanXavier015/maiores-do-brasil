import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { renderTabela, notaDasColunas } from '../js/ui/tabela.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const TODAS = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const numero = (t) => Number(t.replace(/\./g, '').replace(',', '.').replace('−', '-'));

function tabela(cfg, visao = TODAS) {
  const el = {};
  const linhas = calcularRanking(base, cfg, visao);
  renderTabela(el, linhas, linhas, { base, cfg, visao, abertoClube: null, meuTime: null }, () => {});
  return { html: el.innerHTML, linhas };
}

test('nota do celular: siglas e o que entra em "Outros" (a legenda abaixo diz para tocar no clube)', () => {
  assert.equal(notaDasColunas(['br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor']),
    'BR: Brasileirão · LIB: Libertadores · Outros: Copa do Brasil, Sul-Americana, Mundial, estaduais e torcida.');
  assert.equal(notaDasColunas(['br', 'cb']), 'BR: Brasileirão · Outros: Copa do Brasil.');
  assert.equal(notaDasColunas([]), '');
});

test('cabeçalho com a sigla em texto (celular) e a coluna "Outros"', () => {
  const { html } = tabela(configPadrao(base));
  assert.match(html, /<span class="col-sigla" aria-hidden="true">BR<\/span>/);
  assert.match(html, /<span class="col-sigla" aria-hidden="true">LIB<\/span>/);
  assert.match(html, /<th class="so-s"[^>]*>Outros<\/th>/);
  assert.match(html, /<p class="nota-colunas">BR: Brasileirão/);
});

test('no celular a conta fecha: BR + LIB + Outros = Total, em cada linha', () => {
  const cfg = configPadrao(base);
  // Decimais que, arredondados coluna a coluna, deixariam a soma 0,1 longe do total (ex.: Flamengo).
  cfg.estaduais.pontosPorTitulo = 0.15;
  cfg.pontos.br.campeao = 12.05;
  cfg.pontos.lib.campeao = 15.05;
  const { html, linhas } = tabela(cfg);
  const filas = html.split('<tr class="row').slice(1);
  assert.equal(filas.length, linhas.length);
  for (const f of filas) {
    const visiveis = [...f.matchAll(/<td(?: class="([^"]*)")?>([^<]*)<\/td>/g)]
      .filter(([, c = '']) => !c.includes('hide-s') && !c.includes('pos'))
      .map(([, c = '', v]) => ({ c, v: numero(v) }));
    const total = visiveis.find((x) => x.c.includes('tot')).v;
    const soma = visiveis.filter((x) => !x.c.includes('tot')).reduce((s, x) => s + x.v, 0);
    assert.equal(Math.round(soma * 10), Math.round(total * 10), `${soma} = ${total}`);
  }
});

test('sem colunas secundárias, sem "Outros"; numa competição só, sem nota', () => {
  const cfg = configPadrao(base);
  Object.assign(cfg.competicoes, { cb: false, sul: false, mun: false });
  cfg.estaduais.ligado = false;
  cfg.torcida.ligado = false;
  assert.doesNotMatch(tabela(cfg).html, /Outros/);
  assert.doesNotMatch(tabela(configPadrao(base), { competicao: 'lib', modo: 'tudo', periodo: 0 }).html, /nota-colunas/);
});
