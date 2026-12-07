import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { diferencasFormula, resumoChaves, enderecoDoSite, contextoDaVisao, linhasDoResumo, resumoDoAmigo } from '../js/imagem/resumo.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const padrao = configPadrao(base);
const comMudanca = (mudar) => {
  const c = structuredClone(padrao);
  mudar(c);
  return c;
};

test('fórmula padrão não tem diferenças', () => {
  assert.deepEqual(diferencasFormula(padrao, padrao, base), []);
});

test('pontos alterados: valor novo e o padrão', () => {
  const c = comMudanca((c) => { c.pontos.br.campeao = 20; });
  assert.deepEqual(diferencasFormula(c, padrao, base), ['Campeão Brasileiro: 20 pts (padrão 12)']);
});

test('valores negativos e decimais em formato brasileiro', () => {
  const c = comMudanca((c) => { c.pontos.br.queda_b = -20; c.pontos.lib.semifinal = 2.5; });
  assert.deepEqual(diferencasFormula(c, padrao, base), [
    'Rebaixamento para a Série B: −20 pts (padrão −12)',
    'Semifinal da Libertadores: 2,5 pts (padrão 5)',
  ]);
});

test('ordem por impacto: competição desligada, pontos, peso, sequência, estaduais, torcida', () => {
  const c = comMudanca((c) => {
    c.torcida.ligado = false;
    c.estaduais.pontosPorTitulo = 3;
    c.sequencia.titulos = [3, 4, 5, 6];
    c.pesoHistorico.ligado = false;
    c.pontos.lib.campeao = 25;
    c.competicoes.mun = false;
  });
  assert.deepEqual(diferencasFormula(c, padrao, base), [
    'Mundial não conta',
    'Campeão da Libertadores: 25 pts (padrão 15)',
    'Peso da época desligado',
    'Bi, tri, tetra e penta: ×3, ×4, ×5, ×6 (padrão ×2, ×3, ×4, ×5)',
    'Título estadual: 3 pts (padrão 1)',
    'Torcida não conta',
  ]);
});

test('competição desligada não lista os pontos dela', () => {
  const c = comMudanca((c) => { c.competicoes.br = false; c.pontos.br.campeao = 30; });
  assert.deepEqual(diferencasFormula(c, padrao, base), ['Brasileirão não conta']);
});

test('peso histórico: alcance e pesos por época', () => {
  const um = comMudanca((c) => { c.pesoHistorico.alcance = 'tudo'; c.pesoHistorico.pesos[0] = 5; });
  assert.deepEqual(diferencasFormula(um, padrao, base), [
    'Peso da época em todas as colocações',
    'Peso de 2016–2025: 5 (padrão 3)',
  ]);
  const varios = comMudanca((c) => { c.pesoHistorico.pesos = [1, 1, 1, 1, 1, 1, 1]; });
  assert.deepEqual(diferencasFormula(varios, padrao, base), ['Peso da época alterado em 4 períodos']);
});

test('sequência: desligada, só títulos, multiplicadores de queda', () => {
  const desligada = comMudanca((c) => { c.sequencia.ligado = false; c.sequencia.titulos = [9, 9, 9]; });
  assert.deepEqual(diferencasFormula(desligada, padrao, base), ['Bônus por sequência desligado']);
  const titulos = comMudanca((c) => { c.sequencia.alcance = 'titulos'; c.sequencia.quedas = [1, 1, 1, 1]; });
  assert.deepEqual(diferencasFormula(titulos, padrao, base), ['Bônus por sequência só nos títulos']);
  const quedas = comMudanca((c) => { c.sequencia.quedas = [1, 1, 1, 1]; });
  assert.deepEqual(diferencasFormula(quedas, padrao, base), ['Temporadas seguidas fora da Série A: ×1, ×1, ×1, ×1 (padrão ×2, ×3, ×4, ×5)']);
});

test('estaduais e torcida desligados', () => {
  const c = comMudanca((c) => {
    c.estaduais.ligado = false;
    c.estaduais.pontosPorTitulo = 5;
    c.torcida.ligado = false;
  });
  assert.deepEqual(diferencasFormula(c, padrao, base), ['Estaduais não contam', 'Torcida não conta']);
});

test('1 ponto no singular', () => {
  const c = comMudanca((c) => { c.pontos.mun.campeao = 1; });
  assert.deepEqual(diferencasFormula(c, padrao, base), ['Campeão Mundial: 1 pt (padrão 20)']);
});

test('resumoChaves', () => {
  assert.deepEqual(resumoChaves(padrao), { peso: true, sequencia: true, estaduais: true, torcida: true });
  const c = comMudanca((c) => { c.pesoHistorico.ligado = false; c.torcida.ligado = false; });
  assert.deepEqual(resumoChaves(c), { peso: false, sequencia: true, estaduais: true, torcida: false });
});

test('enderecoDoSite: sem protocolo, index.html, fragmento nem barra final', () => {
  assert.equal(enderecoDoSite('https://nathanxavier015.github.io/maiores-do-brasil/#f=abc'), 'nathanxavier015.github.io/maiores-do-brasil');
  assert.equal(enderecoDoSite('https://nathanxavier015.github.io/maiores-do-brasil/index.html#f=abc'), 'nathanxavier015.github.io/maiores-do-brasil');
  assert.equal(enderecoDoSite('http://localhost:8000/index.html'), 'localhost:8000');
  assert.equal(enderecoDoSite('não é link'), '');
});

test('contextoDaVisao: vazio na visão padrão; competição e período nas outras', () => {
  assert.equal(contextoDaVisao({ competicao: 'todas', modo: 'tudo', periodo: 0 }, base), '');
  assert.equal(contextoDaVisao({ competicao: 'lib', modo: 'blocos', periodo: 0 }, base), 'Libertadores · 2016–2025');
  assert.equal(contextoDaVisao({ competicao: 'br', modo: 'tudo', periodo: 0 }, base), 'Brasileirão · toda a história');
  assert.equal(contextoDaVisao({ competicao: 'todas', modo: 'decadas', periodo: 1971 }, base), 'Todas as competições · 1971–1980');
});

test('linhasDoResumo: até 3 linhas; com mais, as 2 primeiras e "+N outras alterações"', () => {
  assert.deepEqual(linhasDoResumo([]), []);
  assert.deepEqual(linhasDoResumo(['a', 'b', 'c']), ['a', 'b', 'c']);
  assert.deepEqual(linhasDoResumo(['a', 'b', 'c', 'd']), ['a', 'b', '+2 outras alterações']);
  assert.deepEqual(linhasDoResumo(['a', 'b', 'c', 'd', 'e', 'f']), ['a', 'b', '+4 outras alterações']);
  assert.deepEqual(linhasDoResumo(['a', 'b', 'c'], 2), ['a', '+2 outras alterações']);
});

test('resumoDoAmigo: até 3 diferenças e "+N" para o resto, no singular quando é uma só', () => {
  assert.deepEqual(resumoDoAmigo([]), { linhas: [], mais: '' });
  assert.deepEqual(resumoDoAmigo(['a', 'b', 'c']), { linhas: ['a', 'b', 'c'], mais: '' });
  assert.deepEqual(resumoDoAmigo(['a', 'b', 'c', 'd']), { linhas: ['a', 'b', 'c'], mais: '+1 outra alteração' });
  assert.deepEqual(resumoDoAmigo(['a', 'b', 'c', 'd', 'e']), { linhas: ['a', 'b', 'c'], mais: '+2 outras alterações' });
});

test('resumoDoAmigo com a fórmula de verdade: Brasileirão 20 pts e peso da época desligado', () => {
  const padrao = configPadrao(base);
  const cfg = structuredClone(padrao);
  cfg.pontos.br.campeao = 20;
  cfg.pesoHistorico.ligado = false;
  assert.deepEqual(resumoDoAmigo(diferencasFormula(cfg, padrao, base)).linhas,
    ['Campeão Brasileiro: 20 pts (padrão 12)', 'Peso da época desligado']);
});

test('peso da época por competição no resumo da imagem', () => {
  const so = comMudanca((c) => { c.pesoHistorico.modo = 'competicao'; });
  assert.deepEqual(diferencasFormula(so, padrao, base), ['Peso da época por competição']);
  const um = comMudanca((c) => { c.pesoHistorico.modo = 'competicao'; c.pesoHistorico.pesosPorComp.lib[0] = 5; });
  assert.deepEqual(diferencasFormula(um, padrao, base), ['Peso da época por competição; Libertadores, 2016–2025: 5 (padrão 3)']);
  const varios = comMudanca((c) => { c.pesoHistorico.modo = 'competicao'; c.pesoHistorico.pesosPorComp.est = [2, 2, 1, 1, 1, 1, 1]; });
  assert.deepEqual(diferencasFormula(varios, padrao, base), ['Peso da época por competição, alterado em 2 períodos']);
});
