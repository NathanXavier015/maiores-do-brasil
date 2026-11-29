import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { svgGraficoPosicoes } from '../js/ui/graficoPosicoes.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('../dados/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const linha = calcularLinhaDoTempo(base, configPadrao(base));
const svg = (extra = {}) => svgGraficoPosicoes({ linha, destaques: ['São Paulo', 'Galo'], base, anoMarcado: null, largura: 800, ...extra });
const contar = (texto, re) => (texto.match(re) || []).length;

test('um caminho por clube e destacados marcados', () => {
  const s = svg();
  assert.equal(contar(s, /<path [^>]*data-clube="/g), 13);
  assert.equal(contar(s, /<path [^>]*class="lt-clube destaque"[^>]*data-clube="/g), 2);
  assert.match(s, /data-clube="São Paulo"/);
  assert.equal(contar(s, /class="lt-fim"/g), 2, 'escudo no fim da linha de cada destacado');
  assert.ok(!s.includes('NaN'), 'sem NaN');
});

test('largura e eixos', () => {
  const s = svg();
  assert.match(s, /^<svg [^>]*width="800"/);
  for (const r of ['1º', '13º']) assert.match(s, new RegExp(`>${r}</text>`), `rótulo ${r}`);
  for (const a of ['1970', '1980', '2025']) assert.match(s, new RegExp(`class="lt-ano"[^>]*>${a}</text>`), `ano ${a}`);
});

test('1º no topo: o líder do último ano termina acima do 13º', () => {
  const s = svg({ destaques: [] });
  const fimDe = (clube) => {
    const d = new RegExp(`<path [^>]*d="([^"]+)"[^>]*data-clube="${clube}"`).exec(s)[1];
    return Number(d.trim().split(/[ ,]/).at(-1));
  };
  const ultimo = linha.porAno.at(-1);
  assert.ok(fimDe(ultimo[0].clube) < fimDe(ultimo.at(-1).clube));
});

test('ano marcado desenha a linha vertical', () => {
  assert.equal(contar(svg(), /class="lt-marca"/g), 0);
  assert.equal(contar(svg({ anoMarcado: 1990 }), /class="lt-marca"/g), 1);
});

test('nomes e cores vindos do CSV são escapados', () => {
  const clubes = new Map(base.clubes);
  clubes.set('São Paulo', { ...clubes.get('São Paulo'), cor1: '"><script>', escudo: '' });
  const s = svgGraficoPosicoes({ linha, destaques: ['São Paulo'], base: { ...base, clubes }, anoMarcado: 2000, largura: 800 });
  assert.ok(!s.includes('<script>'), 'sem marcação vinda do CSV');
});
