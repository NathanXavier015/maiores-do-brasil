import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { htmlEscudo, htmlSelo, LOGOS_DISPONIVEIS, LOGOS_LEVES, ESCUDOS_LEVES, srcEscudo } from '../js/escudos.js';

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

test('selo de competição sem logo usa a cor do protótipo', () => {
  const cores = { est: '#5E6670', tor: '#8A4FB0' };
  for (const [k, cor] of Object.entries(cores)) {
    assert.ok(htmlSelo(k).includes(cor), k);
    assert.ok(htmlSelo(k).includes(k.toUpperCase()), k);
  }
});

test('LOGOS_DISPONIVEIS mapeia competição para o arquivo do logo', () => {
  assert.deepEqual(LOGOS_DISPONIVEIS, { br: 'br.png', lib: 'lib.svg', cb: 'cb.png', sul: 'sul.png', mun: 'mun.png' });
});

test('selo da página usa a versão leve do logo (64 px de altura), com o nome da competição', () => {
  assert.match(htmlSelo('br'), /<img[^>]+src="img\/competicoes\/p\/br\.webp"/);
  assert.match(htmlSelo('lib'), /<img[^>]+src="img\/competicoes\/p\/lib\.webp"/);
  assert.match(htmlSelo('cb'), /<img[^>]+src="img\/competicoes\/p\/cb\.webp"/);
  assert.match(htmlSelo('sul'), /<img[^>]+src="img\/competicoes\/p\/sul\.webp"/);
  assert.match(htmlSelo('br'), /alt="BR"/);
});

test('versões leves existem, são pequenas, e os originais continuam (imagens de compartilhar)', () => {
  for (const k of Object.keys(LOGOS_DISPONIVEIS)) {
    assert.ok(existsSync(`img/competicoes/${LOGOS_DISPONIVEIS[k]}`), `original ${k}`);
    const leve = `img/competicoes/${LOGOS_LEVES[k]}`;
    assert.ok(existsSync(leve), leve);
    assert.ok(statSync(leve).size < 8 * 1024, `${leve} com menos de 8 KB`);
  }
  for (const [orig, leve] of Object.entries(ESCUDOS_LEVES)) {
    assert.ok(existsSync(`img/escudos/${orig}`), orig);
    assert.ok(statSync(`img/escudos/${leve}`).size < 16 * 1024, `${leve} com menos de 16 KB`);
  }
});

test('escudo pequeno (até 40 px) usa a versão leve; grande ou sem versão leve, o original', () => {
  assert.equal(srcEscudo('cor.png', 30), 'img/escudos/p/cor.webp');
  assert.equal(srcEscudo('cor.png', 40), 'img/escudos/p/cor.webp');
  assert.equal(srcEscudo('cor.png', 64), 'img/escudos/cor.png');
  assert.equal(srcEscudo('fla.svg', 30), 'img/escudos/fla.svg');
  // O SVG do Bahia tem 68 KB (28 KB com gzip): também ganha versão leve.
  assert.equal(srcEscudo('bah.svg', 30), 'img/escudos/p/bah.webp');
  assert.equal(srcEscudo('bah.svg', 64), 'img/escudos/bah.svg');
  assert.match(htmlEscudo(clube({ escudo: 'san.png' })), /src="img\/escudos\/p\/san\.webp"/);
});

test('competição sem logo mantém o chip colorido', () => {
  for (const k of ['est', 'tor']) {
    assert.doesNotMatch(htmlSelo(k), /<img/, k);
    assert.match(htmlSelo(k), /class="chip"/, k);
  }
});

test('selo cai para o chip se o logo mapeado for removido', () => {
  const guardado = LOGOS_DISPONIVEIS.lib;
  delete LOGOS_DISPONIVEIS.lib;
  try {
    assert.match(htmlSelo('lib'), /class="chip"/);
  } finally {
    LOGOS_DISPONIVEIS.lib = guardado;
  }
});
