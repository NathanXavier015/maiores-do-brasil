import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { calcularLinhaDoTempo, serieDoClube } from '../js/linhaDoTempo.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const resumo = (r) => r.map((l) => [l.clube, l.posicao, l.total]);

test('último ano igual ao ranking atual', () => {
  const alterada = configPadrao(base);
  alterada.pontos.br.campeao = 20;
  alterada.sequencia.ligado = false;
  const casos = [[configPadrao(base), 'todas'], [alterada, 'todas'], [configPadrao(base), 'lib']];
  for (const [cfg, competicao] of casos) {
    const lt = calcularLinhaDoTempo(base, cfg, competicao);
    const atual = calcularRanking(base, cfg, { competicao, modo: 'tudo', periodo: 0 });
    assert.deepEqual(resumo(lt.porAno.at(-1)), resumo(atual));
  }
});

test('anos completos', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  assert.equal(lt.anos[0], 1959);
  assert.equal(lt.anos.at(-1), 2025);
  assert.equal(lt.anos.length, 67, 'um ano só por temporada, mesmo com duas linhas em 1967 e 1968');
  assert.equal(lt.porAno.length, 67);
  for (const r of lt.porAno) assert.equal(r.length, 13);
});

test('peso contado a partir do ano', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const evento = (ano) => lt.porAno[lt.anos.indexOf(ano)]
    .find((l) => l.clube === 'Santos').eventos.find((e) => e.comp === 'br' && e.ano === 1961 && e.tipo === 'campeao');
  assert.equal(evento(1965).peso, 3);
  assert.equal(evento(2025).peso, 1);
});

test('Santos lidera em 1965', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const l = lt.porAno[lt.anos.indexOf(1965)].find((x) => x.clube === 'Santos');
  assert.equal(l.posicao, 1);
});

test('empates no início', () => {
  const cfg = configPadrao(base);
  cfg.estaduais.ligado = false;
  cfg.torcida.ligado = false;
  const r = calcularLinhaDoTempo(base, cfg).porAno[0];
  const sem = r.filter((l) => l.eventos.length === 0);
  assert.ok(sem.length > 0);
  for (const l of sem) {
    assert.equal(l.total, 0);
    assert.equal(l.posicao, sem[0].posicao);
  }
});

test('competição sem eventos ainda', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base), 'cb');
  for (const l of lt.porAno[lt.anos.indexOf(1975)]) {
    assert.equal(l.total, 0);
    assert.equal(l.posicao, 1);
  }
});

test('serieDoClube', () => {
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const serie = serieDoClube(lt, 'Santos');
  assert.equal(serie.length, 67);
  serie.forEach((s, i) => {
    const l = lt.porAno[i].find((x) => x.clube === 'Santos');
    assert.deepEqual(s, { ano: lt.anos[i], posicao: l.posicao, total: l.total });
  });
});

// Opções da linha do tempo v2: período (de/até), contagem só dentro do período (desde) e extras sem ano.
// Os estaduais com ano estão em eventos e em porComp.est: contados só uma vez.
const soma = (l) => l.eventos.filter((e) => e.comp !== 'est').reduce((a, e) => a + e.pontos, 0) + l.porComp.est + l.porComp.tor;

test('opções vazias = assinatura antiga', () => {
  const cfg = configPadrao(base);
  assert.deepEqual(resumo(calcularLinhaDoTempo(base, cfg, 'todas', {}).porAno.at(-1)), resumo(calcularLinhaDoTempo(base, cfg).porAno.at(-1)));
});

test('último ano com período completo e extras = ranking atual', () => {
  const cfg = configPadrao(base);
  const lt = calcularLinhaDoTempo(base, cfg, 'todas', {
    de: base.primeiroAno, ate: base.ultimoAno, desde: base.primeiroAno, incluirEstaduais: true, incluirTorcida: true,
  });
  assert.deepEqual(resumo(lt.porAno.at(-1)), resumo(calcularRanking(base, cfg, { competicao: 'todas', modo: 'tudo', periodo: 0 })));
});

test('período de/até corta os anos sem mudar a contagem acumulada', () => {
  const cfg = configPadrao(base);
  const tudo = calcularLinhaDoTempo(base, cfg);
  const lt = calcularLinhaDoTempo(base, cfg, 'todas', { de: 2003, ate: 2019 });
  assert.deepEqual(lt.anos, Array.from({ length: 17 }, (_, i) => 2003 + i));
  assert.equal(lt.porAno.length, 17);
  lt.anos.forEach((ano, i) => assert.deepEqual(resumo(lt.porAno[i]), resumo(tudo.porAno[tudo.anos.indexOf(ano)]), `ano ${ano}`));
});

test('de > até é trocado e o intervalo fica dentro da base', () => {
  const cfg = configPadrao(base);
  assert.deepEqual(calcularLinhaDoTempo(base, cfg, 'todas', { de: 2019, ate: 2003 }).anos.length, 17);
  const fora = calcularLinhaDoTempo(base, cfg, 'todas', { de: 1900, ate: 2100 });
  assert.equal(fora.anos[0], base.primeiroAno);
  assert.equal(fora.anos.at(-1), base.ultimoAno);
});

test('só dentro do período exclui eventos anteriores', () => {
  const cfg = configPadrao(base);
  const lt = calcularLinhaDoTempo(base, cfg, 'todas', { de: 2003, ate: 2019, desde: 2003 });
  for (const r of lt.porAno) {
    for (const l of r) {
      assert.ok(l.eventos.every((e) => e.ano >= 2003), `${l.clube} sem eventos antes de 2003`);
      assert.equal(l.total, soma(l));
    }
  }
  const santos = (x) => x.porAno[0].find((l) => l.clube === 'Santos');
  const acumulado = calcularLinhaDoTempo(base, cfg, 'todas', { de: 2003, ate: 2019 });
  assert.ok(santos(lt).total < santos(acumulado).total, 'Santos perde os títulos dos anos 60');
  // Peso ainda contado a partir de cada ano N (opção B): o título de 2003 vale peso 3 em 2003 e 2 em 2025.
  const ate2025 = calcularLinhaDoTempo(base, cfg, 'todas', { de: 2003, desde: 2003 });
  const peso = (i) => ate2025.porAno.at(i).find((l) => l.clube === 'Cruzeiro').eventos.find((e) => e.ano === 2003 && e.comp === 'br').peso;
  assert.equal(peso(0), 3);
  assert.equal(peso(-1), 2);
});

test('só dentro do período a partir do primeiro ano = acumulado', () => {
  const cfg = configPadrao(base);
  const a = calcularLinhaDoTempo(base, cfg, 'todas', { desde: base.primeiroAno });
  const b = calcularLinhaDoTempo(base, cfg);
  a.porAno.forEach((r, i) => assert.deepEqual(resumo(r), resumo(b.porAno[i])));
});

test('estaduais e torcida ligados ou desligados só na linha do tempo', () => {
  const cfg = configPadrao(base);
  const sem = calcularLinhaDoTempo(base, cfg, 'todas', { incluirEstaduais: false, incluirTorcida: false });
  for (const r of sem.porAno) for (const l of r) assert.equal(l.porComp.est + l.porComp.tor, 0);
  assert.equal(cfg.estaduais.ligado, true, 'a fórmula não é alterada');
  const desligada = configPadrao(base);
  desligada.estaduais.ligado = false;
  const com = calcularLinhaDoTempo(base, desligada, 'todas', { incluirEstaduais: true });
  const galo = com.porAno[0].find((l) => l.clube === 'Atlético-MG');
  assert.equal(galo.porComp.est, 20, 'estaduais entram mesmo com a fórmula desligada (1959: os 20 de antes de 1959)');
  // Ano a ano: crescem com cada título até os 50 de 2025 (nunca diminuem).
  const serie = com.porAno.map((r) => r.find((l) => l.clube === 'Atlético-MG').porComp.est);
  assert.equal(serie.at(-1), 50);
  assert.ok(serie.every((v, i) => i === 0 || v >= serie[i - 1]));
  assert.equal(serie[com.anos.indexOf(1962)] - serie[com.anos.indexOf(1961)], 1, 'Mineiro de 1962');
});

test('só dentro do período: sequência de títulos recomeça no início do período', () => {
  const cfg = configPadrao(base);
  const titulo2014 = (desde) => {
    const lt = calcularLinhaDoTempo(base, cfg, 'todas', { de: desde, desde });
    return lt.porAno[lt.anos.indexOf(2014)].find((l) => l.clube === 'Cruzeiro')
      .eventos.find((e) => e.comp === 'br' && e.ano === 2014 && e.tipo === 'campeao');
  };
  assert.deepEqual({ passo: titulo2014(2014).passo, mult: titulo2014(2014).mult }, { passo: 1, mult: 1 }, 'desde 2014: 1º título');
  assert.deepEqual({ passo: titulo2014(2013).passo, mult: titulo2014(2013).mult }, { passo: 2, mult: cfg.sequencia.titulos[0] }, 'desde 2013: bi');
  // Acumulado (sem desde): continua bi.
  const lt = calcularLinhaDoTempo(base, cfg, 'todas', { de: 2014 });
  assert.equal(lt.porAno[0].find((l) => l.clube === 'Cruzeiro').eventos.find((e) => e.comp === 'br' && e.ano === 2014 && e.tipo === 'campeao').passo, 2);
});

test('só dentro do período: sequência de quedas mantém a história real', () => {
  const cfg = configPadrao(base);
  const fora = (opcoes) => calcularLinhaDoTempo(base, cfg, 'todas', opcoes).porAno.at(-1)
    .find((l) => l.clube === 'Cruzeiro').eventos.filter((e) => e.ano === 2020 && (e.tipo === 'fora' || e.tipo === 'queda_c'));
  assert.deepEqual(fora({ de: 2020, desde: 2020 }), fora({ de: 2020 }), 'quedas iguais com ou sem desde');
});
