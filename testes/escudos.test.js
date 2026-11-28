import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlEscudo, htmlSelo, LOGOS_DISPONIVEIS } from '../js/escudos.js';

const clube = (extra) => ({ nome: 'Teste', sigla: 'TES', cor1: '#0033A0', cor2: '#FFFFFF', escudo: '', ...extra });

test('clube com escudo usa a imagem local', () => {
  const h = htmlEscudo(clube({ nome: 'Flamengo', sigla: 'FLA', escudo: 'fla.svg' }));
  assert.match(h, /<img/);
  assert.match(h, /src="img\/escudos\/fla\.svg"/);
  assert.match(h, /alt=""/);
  assert.doesNotMatch(h, /<svg/);
});

test('clube sem escudo gera o escudo provisório com sigla e cores', () => {
  const h = htmlEscudo(clube());
  assert.match(h, /<svg/);
  assert.match(h, />TES</);
  assert.match(h, /#0033A0/);
  assert.match(h, /fill="#FFFFFF">TES</, 'texto branco sobre cor escura');
  assert.doesNotMatch(h, /<img/);
});

test('escudo provisório com cor1 branca tem texto escuro', () => {
  const h = htmlEscudo(clube({ sigla: 'SAO', cor1: '#FFFFFF', cor2: '#D7141A' }));
  assert.match(h, /fill="#D7141A">SAO</);
});

test('tamanho do escudo', () => {
  assert.match(htmlEscudo(clube()), /width="30"/);
  assert.match(htmlEscudo(clube(), 26), /width="26"/);
  assert.match(htmlEscudo(clube({ escudo: 'x.svg' }), 26), /width="26"/);
});

test('sigla e nome de arquivo são escapados', () => {
  const h = htmlEscudo(clube({ sigla: '<b>' }));
  assert.doesNotMatch(h, /<b>/);
  assert.match(htmlEscudo(clube({ escudo: 'a"b.svg' })), /a&quot;b\.svg/);
});

test('selo de competição com a cor do protótipo', () => {
  const h = htmlSelo('lib');
  assert.match(h, /LIB/);
  assert.match(h, /#B08A1E/);
  const cores = { br: '#1F7A3E', cb: '#1D4E9E', sul: '#2A7FA8', mun: '#7A1E2C', est: '#5E6670', tor: '#8A4FB0' };
  for (const [k, cor] of Object.entries(cores)) {
    assert.ok(htmlSelo(k).includes(cor), k);
    assert.ok(htmlSelo(k).includes(k.toUpperCase()), k);
  }
});

test('sem logos disponíveis, o selo não usa imagem', () => {
  assert.deepEqual(LOGOS_DISPONIVEIS, []);
  assert.doesNotMatch(htmlSelo('br'), /<img/);
});

test('selo usa o logo só quando ele está listado', () => {
  LOGOS_DISPONIVEIS.push('lib');
  try {
    assert.match(htmlSelo('lib'), /<img[^>]+src="img\/competicoes\/lib\.svg"/);
    assert.doesNotMatch(htmlSelo('cb'), /<img/);
  } finally {
    LOGOS_DISPONIVEIS.length = 0;
  }
});
