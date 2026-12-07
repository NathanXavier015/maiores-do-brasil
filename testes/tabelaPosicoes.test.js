import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { faixaDaPosicao, htmlTabelaPosicoes } from '../js/ui/tabelaPosicoes.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const tudo = calcularLinhaDoTempo(base, configPadrao(base));
const medio = calcularLinhaDoTempo(base, configPadrao(base), 'todas', { de: 2003, ate: 2019 });
const html = (linha, extra = {}) => htmlTabelaPosicoes({ linha, destaques: ['Santos'], base, anoMarcado: null, ...extra });
const contar = (texto, re) => (texto.match(re) || []).length;

test('faixas de cor por posição', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13].map(faixaDaPosicao),
    ['ouro', 'prata', 'bronze', 'f1', 'f1', 'f2', 'f2', 'f3', 'f3', 'f0', 'f0']);
});

test('13 linhas na ordem do último ano, uma célula por ano', () => {
  const h = html(tudo);
  const linhas = [...h.matchAll(/<tr data-clube="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(linhas, tudo.porAno.at(-1).map((l) => l.clube));
  assert.equal(contar(h, /<th [^>]*data-ano="/g), 67);
  assert.equal(contar(h, /<td [^>]*data-ano="/g), 67 * 13);
  assert.ok(!h.includes('NaN') && !h.includes('undefined'));
});

test('célula com a posição, a cor da faixa e a dica', () => {
  const h = html(tudo);
  const i = tudo.anos.indexOf(1965);
  const l = tudo.porAno[i].find((x) => x.clube === 'Santos');
  assert.equal(l.posicao, 1);
  assert.match(h, /<td class="tp-c tp-ouro" data-ano="1965" data-dica="Santos — 1º em 1965 \([\d.,]+ pts\)">1<span class="vh">º, [\d.,]+ pts<\/span><\/td>/, 'pontos em texto para leitor de tela');
});

test('muitos anos: tabela compacta, rótulo a cada 5 anos', () => {
  const h = html(tudo);
  assert.match(h, /<table class="tp tp-compacta"/);
  assert.match(h, /data-ano="1965"[^>]*><span class="tp-rot"><span>1965<\/span><\/span>/);
  assert.match(h, /data-ano="1966"[^>]*><span class="vh">1966<\/span>/);
  const m = html(medio);
  assert.match(m, /<table class="tp"/);
  assert.equal(contar(m, /<th [^>]*data-ano="/g), 17);
  assert.match(m, /data-ano="2004"[^>]*><span class="tp-rot"><span>2004<\/span><\/span>/, 'poucos anos: todos rotulados');
});

test('destaque e ano marcado', () => {
  const h = html(medio, { anoMarcado: 2010 });
  assert.match(h, /<tr data-clube="Santos" class="tp-destaque"/);
  assert.match(h, /<button type="button" class="tp-clube" data-tp-clube="Santos" aria-pressed="true"/);
  assert.match(h, /<button type="button" class="tp-clube" data-tp-clube="Vasco" aria-pressed="false"/);
  assert.equal(contar(h, /<td class="[^"]*tp-marcado/g), 13);
  assert.equal(contar(h, /<th [^>]*class="[^"]*tp-marcado/g), 1);
});

test('nomes vindos do CSV são escapados', () => {
  const clubes = new Map(base.clubes);
  clubes.set('Santos', { ...clubes.get('Santos'), sigla: '<b>', cor1: '"><x' });
  const h = htmlTabelaPosicoes({ linha: medio, destaques: ['Santos'], base: { ...base, clubes }, anoMarcado: null });
  assert.ok(!h.includes('<b>') && !h.includes('"><x'));
});
