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
  assert.deepEqual(doAno(1959), [';Santos;Grêmio;Vasco']);
  assert.deepEqual(doAno(1960), ['Palmeiras;;Fluminense;']);
  assert.deepEqual(doAno(1967), ['Palmeiras;;Grêmio;Cruzeiro', 'Palmeiras;;;'], 'Taça Brasil e depois o Robertão, só o campeão');
  assert.deepEqual(doAno(1968), ['Botafogo;;Cruzeiro;', 'Santos;;;']);
});

test('Bahia não é acompanhado: fica fora do Brasileirão', () => {
  const b = ler('brasileirao');
  assert.ok(!b.linhas.some((l) => Object.values(l).some((v) => v.includes('Bahia'))));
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

test('Fluminense: queda em 1996 (da planilha), queda em 1997, queda para a Série C em 1998 e Série C em 1999', () => {
  const b = ler('brasileirao');
  assert.ok(clubes(linhaDoAno(b, 1996), 'rebaixados_serie_b').includes('Fluminense'));
  assert.ok(clubes(linhaDoAno(b, 1997), 'rebaixados_serie_b').includes('Fluminense'));
  assert.ok(!clubes(linhaDoAno(b, 1997), 'fora_da_serie_a').includes('Fluminense'), 'em 1997 jogou a Série A');
  assert.ok(clubes(linhaDoAno(b, 1998), 'rebaixados_serie_c').includes('Fluminense'));
  assert.ok(clubes(linhaDoAno(b, 1999), 'fora_da_serie_a').includes('Fluminense'));
  assert.ok(!['rebaixados_serie_b', 'rebaixados_serie_c', 'fora_da_serie_a'].some((c) => clubes(linhaDoAno(b, 2000), c).includes('Fluminense')), '2000: de volta à elite');
});

test('dois rebaixados na mesma célula', () => {
  const l = linhaDoAno(ler('brasileirao'), 2020);
  const r = clubes(l, 'rebaixados_serie_b');
  assert.ok(r.includes('Botafogo') && r.includes('Vasco'));
});

test('todos os nomes existem em clubes.csv', () => {
  const nomes = new Set(ler('clubes').linhas.map((l) => l.nome));
  assert.equal(nomes.size, 13);
  for (const arq of ['brasileirao', 'libertadores', 'copa_do_brasil', 'sul_americana', 'mundial', 'estaduais']) {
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
  for (const arq of ['clubes', 'brasileirao', 'libertadores', 'copa_do_brasil', 'sul_americana', 'mundial', 'estaduais']) {
    const bytes = readFileSync(new URL(`../dados/${arq}.csv`, import.meta.url));
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${arq}.csv sem BOM`);
  }
});

test('clubes.csv real tem o estado de cada clube (§10c)', () => {
  const esperado = { 'Atlético-MG': 'MG', Athletico: 'PR', Botafogo: 'RJ', Corinthians: 'SP', Cruzeiro: 'MG', Flamengo: 'RJ', Fluminense: 'RJ',
    'Grêmio': 'RS', Internacional: 'RS', Palmeiras: 'SP', 'São Paulo': 'SP', Santos: 'SP', Vasco: 'RJ' };
  const { cabecalho, linhas } = ler('clubes');
  assert.equal(cabecalho.at(-1), 'estado');
  assert.deepEqual(Object.fromEntries(linhas.map((l) => [l.nome, l.estado])), esperado);
});

// Torcida: Datafolha de julho de 2026 (percentual do time de preferência) × população do Censo 2022 (203,1 milhões),
// arredondada para milhões inteiros.
test('torcida em clubes.csv vem do Datafolha de julho de 2026', () => {
  const PERCENTUAL = { FLA: 22, COR: 14, PAL: 7, SAO: 6, CRU: 4, VAS: 3, GRE: 3, CAM: 2, INT: 2, SAN: 2, FLU: 2, BOT: 1, CAP: 1 };
  const { linhas } = ler('clubes');
  assert.equal(linhas.length, 13);
  for (const l of linhas) {
    const esperado = Math.round((PERCENTUAL[l.sigla] / 100) * 203.1);
    assert.equal(Number(l.torcida_milhoes), esperado, `${l.nome}: ${l.torcida_milhoes} mi`);
  }
});

// Estaduais por ano (2026-12): conferidos com as tabelas de títulos por clube da Wikipédia em português, até 2025.
test('estaduais.csv: títulos por clube até 2025, com o bloco de antes de 1959', () => {
  const { cabecalho, linhas } = ler('estaduais');
  assert.deepEqual(cabecalho, ['ano', 'campeoes']);
  const total = {};
  const antes = {};
  for (const l of linhas) {
    assert.ok(Number(l.ano) <= 2025, `sem títulos depois de 2025 (${l.ano})`);
    for (const c of celulaParaClubes(l.campeoes)) {
      total[c] = (total[c] ?? 0) + 1;
      if (Number(l.ano) < 1959) antes[c] = (antes[c] ?? 0) + 1;
    }
  }
  assert.deepEqual(total, { 'Atlético-MG': 50, Internacional: 46, 'Grêmio': 43, Flamengo: 39, Cruzeiro: 38, Fluminense: 33,
    Corinthians: 31, Athletico: 28, Palmeiras: 26, Vasco: 24, 'São Paulo': 22, Santos: 22, Botafogo: 21 });
  assert.deepEqual(antes, { 'Atlético-MG': 20, Internacional: 15, 'Grêmio': 10, Flamengo: 13, Cruzeiro: 8, Fluminense: 16,
    Corinthians: 15, Athletico: 10, Palmeiras: 12, Vasco: 12, 'São Paulo': 8, Santos: 4, Botafogo: 10 });
  // Flamengo 1979: dois Cariocas, na segunda linha do ano; Mineiro de 1956 dividido entre Atlético-MG e Cruzeiro.
  assert.deepEqual(linhas.filter((l) => l.ano === '1979').map((l) => l.campeoes), ['Atlético-MG/Corinthians/Flamengo/Grêmio', 'Flamengo']);
  assert.ok(['Atlético-MG', 'Cruzeiro'].every((c) => celulaParaClubes(linhas.find((l) => l.ano === '1956').campeoes).includes(c)));
  // Athletico: os Paranaenses de 2023 e 2024.
  assert.ok(['2023', '2024'].every((a) => celulaParaClubes(linhas.find((l) => l.ano === a).campeoes).includes('Athletico')));
});
