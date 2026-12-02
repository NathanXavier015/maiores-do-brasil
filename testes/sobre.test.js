import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { resumoSobre, textoMundiais } from '../js/sobre.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('../dados/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);

test('resumo da página "Sobre os dados": período, clubes e Mundiais tirados da base', () => {
  const r = resumoSobre(base);
  assert.equal(r.primeiroAno, 1959);
  assert.equal(r.ultimoAno, 2025);
  assert.equal(r.clubes.length, 14);
  assert.equal(r.clubes[0], 'Athletico');
  assert.ok(r.clubes.includes('São Paulo'));
  assert.deepEqual(r.mundiais[0], { clube: 'Santos', anos: [1962, 1963] });
  assert.equal(textoMundiais(r.mundiais),
    'Santos (1962 e 1963), Flamengo (1981), Grêmio (1983), São Paulo (1992, 1993 e 2005), Corinthians (2000 e 2012) e Internacional (2006)');
});

// A tabela de torcida da página é escrita à mão: tem de bater com clubes.csv.
test('tabela "Torcida usada no site" de sobre.html bate com clubes.csv', () => {
  const html = readFileSync(new URL('../sobre.html', import.meta.url), 'utf8');
  const linhas = [...html.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>(\d+)%<\/td><td>(\d+)<\/td><\/tr>/g)];
  assert.equal(linhas.length, 14, 'uma linha por clube');
  for (const [, nome, pct, mi] of linhas) {
    assert.equal(Number(mi), base.clubes.get(nome).torcida, `${nome}: milhões`);
    assert.equal(Number(mi), Math.round((Number(pct) / 100) * 203.1), `${nome}: ${pct}% de 203,1 mi`);
  }
});

// As notas de relevância listadas na página (escritas à mão) têm de bater com clubes.csv.
test('notas de relevância de sobre.html batem com clubes.csv', () => {
  const html = readFileSync(new URL('../sobre.html', import.meta.url), 'utf8');
  const itens = [...html.matchAll(/<li data-relevancia="(\d)"><b>[^<]+<\/b> ([^<]+)<\/li>/g)];
  assert.equal(itens.length, 3, 'notas 3, 2 e 1');
  const nomes = itens.flatMap(([, nota, lista]) => lista.replace(/\.$/, '').split(/, | e /).map((n) => [n, Number(nota)]));
  assert.equal(nomes.length, base.clubes.size);
  for (const [nome, nota] of nomes) assert.equal(base.clubes.get(nome)?.relevancia, nota, nome);
});
