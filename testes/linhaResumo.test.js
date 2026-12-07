import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { segmentosLideres, fatosDoPeriodo } from '../js/linhaResumo.js';

// Linha do tempo sintética: cada ano é uma lista de clubes na ordem; '=' junta empatados com o anterior.
function linhaDe(anos, ordens) {
  const porAno = ordens.map((ordem) => {
    const r = [];
    ordem.forEach((c, i) => {
      const empate = c.startsWith('=');
      const clube = empate ? c.slice(1) : c;
      r.push({ clube, posicao: empate ? r[i - 1].posicao : i + 1, total: 100 - i });
    });
    return r;
  });
  return { anos, porAno };
}

test('segmentos contíguos do 1º colocado', () => {
  const l = linhaDe([2000, 2001, 2002, 2003, 2004], [['A', 'B'], ['A', 'B'], ['B', 'A'], ['A', 'B'], ['A', 'B']]);
  assert.deepEqual(segmentosLideres(l), [
    { clubes: ['A'], de: 2000, ate: 2001, anos: 2 },
    { clubes: ['B'], de: 2002, ate: 2002, anos: 1 },
    { clubes: ['A'], de: 2003, ate: 2004, anos: 2 },
  ]);
});

test('empate em 1º vira um segmento próprio', () => {
  const l = linhaDe([2000, 2001, 2002], [['A', '=B', 'C'], ['A', '=B', 'C'], ['B', 'A', 'C']]);
  assert.deepEqual(segmentosLideres(l), [
    { clubes: ['A', 'B'], de: 2000, ate: 2001, anos: 2 },
    { clubes: ['B'], de: 2002, ate: 2002, anos: 1 },
  ]);
});

test('fatos: liderança mais longa, mais anos em 1º e maior subida', () => {
  const l = linhaDe([2000, 2001, 2002, 2003, 2004, 2005],
    [['A', 'B', 'C'], ['A', 'B', 'C'], ['A', 'C', 'B'], ['B', 'A', 'C'], ['C', 'B', 'A'], ['B', 'C', 'A']]);
  assert.deepEqual(fatosDoPeriodo(l), [
    'A liderou 2000–2002',
    'Maior subida no período: B, de 2º para 1º', // empate em ganho: vale a melhor posição final
    'Maior queda no período: A, de 1º para 3º',
  ]);
});

test('fatos: mais anos em 1º quando não é a mesma liderança contínua', () => {
  const l = linhaDe([2000, 2001, 2002, 2003, 2004, 2005],
    [['B', 'A'], ['B', 'A'], ['A', 'B'], ['B', 'A'], ['A', 'B'], ['B', 'A']]);
  const f = fatosDoPeriodo(l);
  assert.equal(f[0], 'B liderou 2000–2001');
  assert.equal(f[1], 'Mais anos em 1º: B (4 anos)');
  assert.equal(f.length, 2, 'sem subida nem queda: começa e termina igual');
});

test('fatos: um líder só e período de um ano', () => {
  const um = linhaDe([2000, 2001], [['A', 'B'], ['A', 'B']]);
  assert.deepEqual(fatosDoPeriodo(um), ['A liderou o período inteiro (2000–2001)']);
  const ano = linhaDe([2010], [['A', 'B']]);
  assert.deepEqual(fatosDoPeriodo(ano), ['A liderou em 2010']);
  const empate = linhaDe([2010], [['A', '=B']]);
  assert.deepEqual(fatosDoPeriodo(empate), [], 'sem líder único, sem frase de liderança');
});

test('fatos com os dados reais (toda a história, fórmula padrão)', () => {
  const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
  const base = montarBase(textos);
  const lt = calcularLinhaDoTempo(base, configPadrao(base));
  const seg = segmentosLideres(lt);
  assert.equal(seg.at(-1).clubes[0], 'São Paulo');
  assert.equal(seg.at(-1).ate, 2025);
  assert.equal(seg.reduce((a, s) => a + s.anos, 0), 67, 'segmentos cobrem o período');
  const f = fatosDoPeriodo(lt);
  assert.ok(f.length >= 2 && f.length <= 3, f.join(' | '));
  assert.equal(f[0], 'Santos liderou 1962–2004');
  assert.match(f[1], /^Maior subida no período: .+, de \d+º para \d+º$/);
});
