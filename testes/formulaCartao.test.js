import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { dadosDoCartaoFormula, exemploDaFormula } from '../js/imagem/formula.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const padrao = configPadrao(base);
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const comMudanca = (mudar) => {
  const c = structuredClone(padrao);
  mudar(c);
  return c;
};
const dados = (cfg, nomeCfg = 'Minha') => dadosDoCartaoFormula({ linhas: calcularRanking(base, cfg, TUDO), base, cfg, padrao, nomeCfg });
const itens = (d) => d.parametros.flatMap((g) => g.linhas.flatMap((l) => [l, ...l.itens]));
const linha = (d, rotulo) => d.parametros.flatMap((g) => g.linhas).find((l) => l.rotulo === rotulo);

test('fórmula padrão: nada marcado como alterado, todas as peças da conta', () => {
  const d = dados(padrao, 'Fórmula do autor (padrão)');
  assert.equal(d.nome, 'Fórmula do autor (padrão)');
  assert.equal(d.temAlteracao, false);
  assert.deepEqual(itens(d).filter((i) => i.alterado), []);
  assert.deepEqual(d.conta.fatores.map((f) => f.id), ['pontos', 'peso', 'sequencia']);
  assert.deepEqual(d.conta.fatores.map((f) => f.texto), ['Pontos da colocação', 'Peso da época', 'Bônus por sequência']);
  assert.deepEqual(d.conta.extras.map((f) => [f.id, f.detalhe]), [['estaduais', 'títulos × 1 pt'], ['torcida', '1 pt por milhão']]);
  assert.deepEqual(d.conta.notas, []);
});

test('parâmetros: pontos por competição e posição, peso por bloco, sequência, estaduais e torcida', () => {
  const d = dados(padrao);
  const br = linha(d, 'Brasileirão');
  assert.deepEqual(br.itens.map((i) => `${i.rotulo} ${i.valor}`), ['1º 12', '2º 6', '3º 4', '4º 4', 'Rebaix. B −12', 'Rebaix. C −24']);
  assert.deepEqual(linha(d, 'Libertadores').itens.map((i) => `${i.rotulo} ${i.valor}`), ['Campeão 15', 'Vice 10', 'Semi 5']);
  assert.deepEqual(linha(d, 'Mundial').itens.map((i) => `${i.rotulo} ${i.valor}`), ['Campeão 20']);
  assert.deepEqual(linha(d, 'Peso da época').itens.map((i) => `${i.rotulo} ${i.valor}`),
    ['2016–2025 ×3', '2006–2015 ×3', '1996–2005 ×2', '1986–1995 ×2', '1976–1985 ×1', '1966–1975 ×1', '1956–1965 ×1']);
  assert.deepEqual(linha(d, 'Títulos seguidos').itens.map((i) => `${i.rotulo} ${i.valor}`), ['bi ×2', 'tri ×3', 'tetra ×4', 'penta+ ×5']);
  assert.deepEqual(linha(d, 'Fora da Série A').itens.map((i) => `${i.rotulo} ${i.valor}`), ['2ª ×2', '3ª ×3', '4ª ×4', '5ª+ ×5']);
  assert.deepEqual(linha(d, 'Estaduais').itens.map((i) => `${i.rotulo} ${i.valor}`), ['por título 1 pt']);
  assert.equal(linha(d, 'Torcida').nota, '1 pt por milhão');
});

test('fórmula alterada: marcas, fatores que somem e notas em linguagem simples', () => {
  const cfg = comMudanca((c) => {
    c.pesoHistorico.ligado = false;
    c.pontos.br.campeao = 20;
    c.sequencia.ligado = false;
    c.competicoes.sul = false;
    c.torcida.ligado = false;
  });
  const d = dados(cfg);
  assert.equal(d.temAlteracao, true);
  assert.deepEqual(d.conta.fatores.map((f) => f.id), ['pontos']);
  assert.ok(d.conta.notas.includes('Todos os anos valem igual'));
  assert.ok(d.conta.notas.some((n) => /seguidos/.test(n)));
  const br = linha(d, 'Brasileirão');
  assert.deepEqual(br.itens.filter((i) => i.alterado).map((i) => `${i.rotulo} ${i.valor}`), ['1º 20']);
  assert.equal(br.itens.find((i) => i.rotulo === '2º').alterado, false);
  const sul = linha(d, 'Sul-Americana');
  assert.equal(sul.nota, 'não conta');
  assert.equal(sul.alterado, true);
  assert.deepEqual(sul.itens, []);
  const peso = linha(d, 'Peso da época');
  assert.match(peso.nota, /desligado/);
  assert.equal(peso.alterado, true);
  assert.deepEqual(peso.itens, []);
  const seq = linha(d, 'Bônus por sequência');
  assert.match(seq.nota, /desligado/);
  assert.equal(seq.alterado, true);
  assert.equal(linha(d, 'Títulos seguidos'), undefined);
  const tor = linha(d, 'Torcida');
  assert.deepEqual([tor.nota, tor.alterado, tor.itens], ['não conta', true, []]);
});

test('extras desligados somem da conta; competição sem pontos alterados não é marcada', () => {
  const cfg = comMudanca((c) => { c.estaduais.ligado = false; c.torcida.ligado = false; c.estaduais.pontosPorTitulo = 3; });
  const d = dados(cfg);
  assert.deepEqual(d.conta.extras, []);
  assert.equal(linha(d, 'Estaduais').nota, 'não conta');
  assert.equal(linha(d, 'Estaduais').alterado, true);
  assert.equal(linha(d, 'Torcida').nota, 'não conta');
  assert.equal(linha(d, 'Brasileirão').alterado, false);
  const e3 = dados(comMudanca((c) => { c.estaduais.pontosPorTitulo = 3; }));
  assert.deepEqual(e3.conta.extras[0].detalhe, 'títulos × 3 pts');
  assert.equal(linha(e3, 'Estaduais').itens[0].alterado, true);
});

test('sequência só nos títulos: anos fora sem multiplicador', () => {
  const d = dados(comMudanca((c) => { c.sequencia.alcance = 'titulos'; }));
  assert.deepEqual(d.conta.fatores.map((f) => f.id), ['pontos', 'peso', 'sequencia']);
  const fora = linha(d, 'Fora da Série A');
  assert.deepEqual(fora.itens, []);
  assert.match(fora.nota, /sem multiplicador/);
  assert.equal(fora.alterado, true);
});

test('exemplo: o resultado que mais valeu para o líder do ranking', () => {
  const linhas = calcularRanking(base, padrao, TUDO);
  const lider = linhas[0];
  const topo = Math.max(...lider.eventos.map((e) => e.pontos));
  const ex = exemploDaFormula(linhas);
  assert.equal(ex.clube, lider.clube);
  assert.equal(ex.pontos, topo);
  const ev = lider.eventos.find((e) => e.ano === ex.ano && e.comp === ex.comp && e.tipo === ex.tipo);
  assert.equal(ev.pontos, topo);
  // Com a fórmula padrão: São Paulo, tri brasileiro de 2008 (12 × peso 3 × tri ×3).
  assert.equal(ex.clube, 'São Paulo');
  assert.equal(ex.resultado, 'Campeão Brasileiro 2008');
  assert.equal(ex.conta, '12 pts × peso 3 × tri ×3 = 108 pts');
});

test('exemplo sem peso nem sequência mostra só os pontos; sem resultados, nada', () => {
  const cfg = comMudanca((c) => { c.pesoHistorico.ligado = false; c.sequencia.ligado = false; c.pontos.br.campeao = 20; });
  const ex = exemploDaFormula(calcularRanking(base, cfg, TUDO));
  assert.match(ex.conta, /^\d+ pts$/, 'um fator só: sem conta');
  // Só os estaduais contando: o exemplo é um estadual (sem peso nem sequência); nada contando, nenhum exemplo.
  const soEst = comMudanca((c) => { for (const k of Object.keys(c.competicoes)) c.competicoes[k] = false; });
  assert.deepEqual([exemploDaFormula(calcularRanking(base, soEst, TUDO)).comp, exemploDaFormula(calcularRanking(base, soEst, TUDO)).conta], ['est', '1 pt']);
  const vazio = comMudanca((c) => { for (const k of Object.keys(c.competicoes)) c.competicoes[k] = false; c.estaduais.ligado = false; });
  assert.equal(exemploDaFormula(calcularRanking(base, vazio, TUDO)), null);
  assert.equal(dados(vazio).exemplo, null);
});

test('exemplo com time do coração: o resultado que mais valeu para ele, com a posição', () => {
  const linhas = calcularRanking(base, padrao, TUDO);
  const galo = linhas.find((l) => l.clube === 'Atlético-MG');
  const topo = Math.max(...galo.eventos.filter((e) => e.comp !== 'est').map((e) => e.pontos));
  const ex = exemploDaFormula(linhas, 'Atlético-MG');
  assert.equal(ex.clube, 'Atlético-MG');
  assert.equal(ex.posicao, galo.posicao);
  assert.equal(ex.pontos, topo);
  assert.equal(ex.doMeuTime, true);
  assert.ok(galo.eventos.some((e) => e.ano === ex.ano && e.comp === ex.comp && e.tipo === ex.tipo && e.pontos === topo));
  assert.equal(dadosDoCartaoFormula({ linhas, base, cfg: padrao, padrao, nomeCfg: 'x', meuTime: 'Atlético-MG' }).exemplo.clube, 'Atlético-MG');
  // Sem time do coração, o líder (posição 1).
  const lider = exemploDaFormula(linhas);
  assert.deepEqual([lider.clube, lider.posicao, lider.doMeuTime], [linhas[0].clube, 1, false]);
});

test('time do coração sem resultado positivo na visão (ou desconhecido): volta para o líder', () => {
  // Só o Mundial conta: há clubes sem título mundial.
  const so = comMudanca((c) => { for (const k of ['br', 'lib', 'cb', 'sul']) c.competicoes[k] = false; });
  const linhas = calcularRanking(base, so, TUDO);
  const semPositivo = linhas.find((l) => !l.eventos.some((e) => e.pontos > 0 && e.comp !== 'est'));
  assert.ok(semPositivo, 'há um clube sem resultado positivo');
  const ex = exemploDaFormula(linhas, semPositivo.clube);
  assert.equal(ex.clube, exemploDaFormula(linhas).clube, 'o exemplo do líder');
  assert.notEqual(ex.clube, semPositivo.clube);
  assert.equal(ex.doMeuTime, false);
  assert.equal(exemploDaFormula(linhas, 'Clube Inexistente').clube, exemploDaFormula(linhas).clube);
});

test('ficha do peso e da sequência dizem o alcance', () => {
  const d = dados(padrao);
  const ficha = (id) => d.conta.fatores.find((f) => f.id === id).detalhe;
  assert.match(ficha('peso'), /títulos e rebaix\./);
  assert.match(ficha('sequencia'), /rebaixamentos/);
  const tudo = dados(comMudanca((c) => { c.pesoHistorico.alcance = 'tudo'; c.sequencia.alcance = 'titulos'; }));
  assert.doesNotMatch(tudo.conta.fatores.find((f) => f.id === 'peso').detalhe, /títulos e rebaix/);
  assert.doesNotMatch(tudo.conta.fatores.find((f) => f.id === 'sequencia').detalhe, /rebaixamentos/);
});

test('recorte por período ou competição: o total não soma estaduais e torcida', () => {
  const comVisao = (visao) => dadosDoCartaoFormula({ linhas: calcularRanking(base, padrao, visao), base, cfg: padrao, padrao, nomeCfg: 'x', visao });
  assert.equal(comVisao(TUDO).conta.extras.length, 2);
  assert.equal(comVisao(TUDO).conta.extrasForaDoRecorte, false);
  for (const visao of [{ competicao: 'todas', modo: 'blocos', periodo: 0 }, { competicao: 'lib', modo: 'tudo', periodo: 0 }]) {
    const d = comVisao(visao);
    assert.deepEqual(d.conta.extras, [], JSON.stringify(visao));
    assert.equal(d.conta.extrasForaDoRecorte, true);
  }
});
