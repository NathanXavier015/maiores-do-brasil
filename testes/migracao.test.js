import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, celulaParaClubes } from '../js/csv.js';

const ler = (nome) =>
  parseCSV(readFileSync(new URL(`../dados/${nome}.csv`, import.meta.url), 'utf8'));
const linhaDoAno = (csv, ano) => csv.linhas.find((l) => l.ano === String(ano));
const clubes = (linha, coluna) => celulaParaClubes(linha[coluna]);

test('brasileirão de 1959 (1ª Taça Brasil) a 2025, com duas linhas em 1967 e 1968 (Taça Brasil e Robertão)', () => {
  const { linhas } = ler('brasileirao');
  assert.equal(linhas.length, 69);
  assert.equal(new Set(linhas.map((l) => l.ano)).size, 67);
  assert.equal(linhas[0].ano, '1959');
  const doAno = (ano) => linhas.filter((l) => l.ano === String(ano)).map((l) => [l.campeao, l.vice, l.terceiro, l.quarto].join(';'));
  assert.deepEqual(doAno(1959), ['Bahia;Santos;Grêmio;Vasco']);
  assert.deepEqual(doAno(1960), ['Palmeiras;;Fluminense;']);
  assert.deepEqual(doAno(1967), ['Palmeiras;;Grêmio;Cruzeiro', 'Palmeiras;;;'], 'Taça Brasil e depois o Robertão, só o campeão');
  assert.deepEqual(doAno(1968), ['Botafogo;;Cruzeiro;', 'Santos;;;']);
});

test('Bahia no Brasileirão', () => {
  const b = ler('brasileirao');
  const anos = (coluna) => b.linhas.filter((l) => clubes(l, coluna).includes('Bahia')).map((l) => Number(l.ano));
  assert.deepEqual(anos('campeao'), [1959, 1988]);
  assert.deepEqual(anos('vice'), [1961, 1963]);
  assert.deepEqual(anos('terceiro'), []);
  assert.deepEqual(anos('quarto'), [1990]);
  assert.deepEqual(anos('rebaixados_serie_b'), [1997, 2003, 2014, 2021]);
  assert.deepEqual(anos('rebaixados_serie_c'), [2005]);
  assert.deepEqual(anos('fora_da_serie_a'), [1998, 1999, 2004, 2006, 2007, 2008, 2009, 2015]);
});

test('Cruzeiro 2019–2021', () => {
  const b = ler('brasileirao');
  assert.ok(clubes(linhaDoAno(b, 2019), 'rebaixados_serie_b').includes('Cruzeiro'));
  assert.ok(clubes(linhaDoAno(b, 2020), 'fora_da_serie_a').includes('Cruzeiro'));
  assert.ok(clubes(linhaDoAno(b, 2021), 'fora_da_serie_a').includes('Cruzeiro'));
  const l2022 = linhaDoAno(b, 2022);
  for (const col of ['rebaixados_serie_b', 'rebaixados_serie_c', 'fora_da_serie_a']) {
    assert.ok(!clubes(l2022, col).includes('Cruzeiro'));
  }
});

test('Fluminense como na planilha', () => {
  const b = ler('brasileirao');
  assert.ok(clubes(linhaDoAno(b, 1996), 'rebaixados_serie_b').includes('Fluminense'));
  assert.ok(clubes(linhaDoAno(b, 1997), 'fora_da_serie_a').includes('Fluminense'));
});

test('dois rebaixados na mesma célula', () => {
  const l = linhaDoAno(ler('brasileirao'), 2020);
  const r = clubes(l, 'rebaixados_serie_b');
  assert.ok(r.includes('Botafogo') && r.includes('Vasco'));
});

test('todos os nomes existem em clubes.csv', () => {
  const nomes = new Set(ler('clubes').linhas.map((l) => l.nome));
  assert.equal(nomes.size, 14);
  for (const arq of ['brasileirao', 'libertadores', 'copa_do_brasil', 'sul_americana', 'mundial']) {
    const { cabecalho, linhas } = ler(arq);
    for (const l of linhas) {
      for (const col of cabecalho.filter((c) => c !== 'ano')) {
        for (const n of clubes(l, col)) {
          assert.notEqual(n, 'Gremio');
          assert.ok(nomes.has(n), `${arq} ${l.ano} ${col}: "${n}" ausente em clubes.csv`);
        }
      }
    }
  }
});

test('copas', () => {
  const lib = linhaDoAno(ler('libertadores'), 2025);
  assert.equal(lib.campeao, 'Flamengo');
  assert.equal(lib.vice, 'Palmeiras');
  assert.equal(linhaDoAno(ler('mundial'), 1963).campeao, 'Santos');
  assert.equal(ler('copa_do_brasil').linhas[0].ano, '1989');
});

test('CSVs com BOM UTF-8, para o Excel abrir os acentos certos', () => {
  for (const arq of ['clubes', 'brasileirao', 'libertadores', 'copa_do_brasil', 'sul_americana', 'mundial']) {
    const bytes = readFileSync(new URL(`../dados/${arq}.csv`, import.meta.url));
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${arq}.csv sem BOM`);
  }
});

test('clubes.csv real tem o estado de cada clube (§10c)', () => {
  const esperado = { 'Atlético-MG': 'MG', Athletico: 'PR', Bahia: 'BA', Botafogo: 'RJ', Corinthians: 'SP', Cruzeiro: 'MG', Flamengo: 'RJ', Fluminense: 'RJ',
    'Grêmio': 'RS', Internacional: 'RS', Palmeiras: 'SP', 'São Paulo': 'SP', Santos: 'SP', Vasco: 'RJ' };
  const { cabecalho, linhas } = ler('clubes');
  assert.equal(cabecalho.at(-1), 'estado');
  assert.deepEqual(Object.fromEntries(linhas.map((l) => [l.nome, l.estado])), esperado);
});

// Torcida: Datafolha de julho de 2026 (percentual do time de preferência) × população do Censo 2022 (203,1 milhões),
// arredondada para milhões inteiros.
test('torcida em clubes.csv vem do Datafolha de julho de 2026', () => {
  const PERCENTUAL = { FLA: 22, COR: 14, PAL: 7, SAO: 6, CRU: 4, VAS: 3, GRE: 3, CAM: 2, INT: 2, SAN: 2, FLU: 2, BOT: 1, CAP: 1, BAH: 1 };
  const { linhas } = ler('clubes');
  assert.equal(linhas.length, 14);
  for (const l of linhas) {
    const esperado = Math.round((PERCENTUAL[l.sigla] / 100) * 203.1);
    assert.equal(Number(l.torcida_milhoes), esperado, `${l.nome}: ${l.torcida_milhoes} mi`);
  }
});
