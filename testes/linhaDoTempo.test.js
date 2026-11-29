import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { calcularLinhaDoTempo, serieDoClube } from '../js/linhaDoTempo.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('../dados/' + a, import.meta.url), 'utf8')]));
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
  assert.equal(lt.anos[0], 1961);
  assert.equal(lt.anos.at(-1), 2025);
  assert.equal(lt.anos.length, 65);
  assert.equal(lt.porAno.length, 65);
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
  assert.equal(serie.length, 65);
  serie.forEach((s, i) => {
    const l = lt.porAno[i].find((x) => x.clube === 'Santos');
    assert.deepEqual(s, { ano: lt.anos[i], posicao: l.posicao, total: l.total });
  });
});
