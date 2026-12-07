import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { svgGraficoLinhas, afastarRotulos, geometria } from '../js/ui/graficoLinhas.js';
import { estiloCores, corDoTexto } from '../js/ui/cores.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const tudo = calcularLinhaDoTempo(base, configPadrao(base));
const curto = calcularLinhaDoTempo(base, configPadrao(base), 'todas', { de: 2003, ate: 2015 });
const medio = calcularLinhaDoTempo(base, configPadrao(base), 'todas', { de: 2003, ate: 2019 });
const svg = (extra = {}) => svgGraficoLinhas({ linha: tudo, destaques: ['São Paulo', 'Atlético-MG'], base, anoMarcado: null, largura: 900, ...extra });
const contar = (texto, re) => (texto.match(re) || []).length;
const caminhos = (s) => [...s.matchAll(/<path [^>]*d="([^"]+)"[^>]*data-clube="([^"]+)"/g)].map((m) => ({ d: m[1], clube: m[2] }));

test('um caminho reto por clube, destacados por cima', () => {
  const s = svg();
  const cs = caminhos(s);
  assert.equal(cs.length, 13);
  for (const c of cs) {
    assert.match(c.d, /^M[\d.]+,[\d.]+( L[\d.]+,[\d.]+)+$/, `só segmentos retos (${c.clube})`);
    assert.ok(!/[CQSAcqsa]/.test(c.d), 'sem curvas');
  }
  assert.equal(contar(s, /class="gl-linha destaque"/g), 2);
  const ordem = cs.map((c) => c.clube);
  assert.deepEqual(ordem.slice(-2).sort(), ['Atlético-MG', 'São Paulo'], 'destacados desenhados por último');
  assert.ok(!s.includes('NaN'));
});

test('rótulos com escudo e nome nas duas pontas dos destacados', () => {
  const s = svg();
  assert.equal(contar(s, /class="gl-rot gl-ini destaque"/g), 2);
  assert.equal(contar(s, /class="gl-rot gl-fim destaque"/g), 2);
  assert.match(s, /class="gl-rot gl-ini destaque"[^]*?>São Paulo<\/text>/);
  assert.equal(contar(s, /class="gl-rot gl-fim"/g), 11, 'os demais têm só nome discreto no fim');
});

test('1º no topo e altura de pelo menos 40 px por posição', () => {
  const s = svg({ destaques: [] });
  const fim = (clube) => Number(caminhos(s).find((c) => c.clube === clube).d.split(/[ ,]/).at(-1));
  const ultimo = tudo.porAno.at(-1);
  assert.ok(fim(ultimo[0].clube) < fim(ultimo.at(-1).clube));
  assert.ok(fim(ultimo[1].clube) - fim(ultimo[0].clube) >= 40);
});

test('pontos em cada ano até 25 anos, com número dentro até 15', () => {
  assert.equal(contar(svg(), /class="gl-ponto"/g), 0, '65 anos: sem pontos');
  const m = svgGraficoLinhas({ linha: medio, destaques: ['São Paulo'], base, anoMarcado: null, largura: 900 });
  assert.equal(contar(m, /class="gl-ponto"/g), 17);
  assert.equal(contar(m, /class="gl-num"/g), 0, '17 anos: sem número');
  const c = svgGraficoLinhas({ linha: curto, destaques: ['São Paulo', 'Santos'], base, anoMarcado: null, largura: 900 });
  assert.equal(contar(c, /class="gl-ponto"/g), 26);
  assert.equal(contar(c, /class="gl-num"/g), 26);
});

test('eixo de anos e ano marcado', () => {
  const s = svg();
  for (const a of ['1970', '1980', '2025']) assert.match(s, new RegExp(`class="gl-ano"[^>]*>${a}</text>`), `ano ${a}`);
  assert.equal(contar(s, /class="gl-marca"/g), 0);
  const m = svg({ anoMarcado: 1990 });
  assert.equal(contar(m, /class="gl-marca"/g), 1);
  assert.match(m, /class="gl-marca-ano"[^>]*>1990</);
});

test('nomes e cores vindos do CSV são escapados', () => {
  const clubes = new Map(base.clubes);
  clubes.set('São Paulo', { ...clubes.get('São Paulo'), cor1: '"><script>', escudo: '' });
  const s = svgGraficoLinhas({ linha: tudo, destaques: ['São Paulo'], base: { ...base, clubes }, anoMarcado: 2000, largura: 900 });
  assert.ok(!s.includes('<script>'));
});

test('geometria: índice do ano sob o ponteiro', () => {
  const g = geometria(900, 65);
  assert.equal(g.indice(g.x(0)), 0);
  assert.equal(g.indice(g.x(64) + 30), 64);
  assert.equal(g.indice(g.x(10) + g.passo * 0.4), 10);
  const um = geometria(900, 1);
  assert.equal(um.indice(123), 0, 'um ano só');
  assert.equal(um.x(0), (um.x0 + um.x1) / 2, 'no meio');
});

test('afastarRotulos separa rótulos empatados em volta do lugar original', () => {
  assert.deepEqual(afastarRotulos([100, 200], 20), [100, 200]);
  assert.deepEqual(afastarRotulos([100, 100], 20), [90, 110]);
  assert.deepEqual(afastarRotulos([100, 100, 100], 20), [80, 100, 120]);
  assert.deepEqual(afastarRotulos([200, 100, 100], 20), [200, 90, 110], 'mantém a ordem de entrada');
  assert.deepEqual(afastarRotulos([100, 100, 115], 20), [85, 105, 125]);
});

test('cores: texto legível sobre a cor do clube', () => {
  assert.equal(corDoTexto('#FFFFFF'), '#111612');
  assert.equal(corDoTexto('#111111'), '#FFFFFF');
  assert.equal(corDoTexto('xx'), '#FFFFFF');
  assert.match(estiloCores(base.clubes.get('Santos')), /--c1:#FFFFFF;--c2-claro:#111111/);
});
