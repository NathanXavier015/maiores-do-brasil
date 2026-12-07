import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { VERSAO_CONFIG, configPadrao, mesclarConfig, codificarConfig, decodificarConfig, nomeAtualDoClube } from '../js/config.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

test('padrão igual à spec', () => {
  const c = configPadrao(base);
  assert.equal(VERSAO_CONFIG, 1);
  assert.deepEqual(c, {
    versao: 1,
    pontos: {
      br: { campeao: 12, vice: 6, terceiro: 4, quarto: 4, queda_b: -12, queda_c: -24 },
      lib: { campeao: 15, vice: 10, semifinal: 5 },
      cb: { campeao: 6, vice: 3, semifinal: 2 },
      sul: { campeao: 6, vice: 3, semifinal: 2 },
      mun: { campeao: 20 },
    },
    competicoes: { br: true, lib: true, cb: true, sul: true, mun: true },
    pesoHistorico: {
      ligado: true, alcance: 'titulos_quedas', pesos: [3, 3, 2, 2, 1, 1, 1], modo: 'geral',
      pesosPorComp: { br: [3, 3, 2, 2, 1, 1, 1], lib: [3, 3, 2, 2, 1, 1, 1], cb: [3, 3, 2, 2, 1, 1, 1], sul: [3, 3, 2, 2, 1, 1, 1],
        mun: [3, 3, 2, 2, 1, 1, 1], est: [1, 1, 1, 1, 1, 1, 1] },
    },
    sequencia: { ligado: true, alcance: 'titulos_quedas', titulos: [2, 3, 4, 5], quedas: [2, 3, 4, 5] },
    estaduais: { ligado: true, pontosPorTitulo: 1 },
    torcida: { ligado: true },
  });
});

test('mescla parcial', () => {
  const c = mesclarConfig({ pontos: { br: { campeao: 20 } } }, base);
  const p = configPadrao(base);
  p.pontos.br.campeao = 20;
  assert.deepEqual(c, p);
});

test('mescla rejeita lixo', () => {
  const c = mesclarConfig({ pontos: { br: { campeao: 'abc', vice: Infinity, terceiro: NaN } }, pesoHistorico: { pesos: [5] }, estaduais: 7 }, base);
  assert.equal(c.pontos.br.campeao, 12);
  assert.equal(c.pontos.br.vice, 6);
  assert.equal(c.pontos.br.terceiro, 4);
  assert.deepEqual(c.pesoHistorico.pesos, [5, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(c.estaduais, { ligado: true, pontosPorTitulo: 1 });
  assert.equal(mesclarConfig({ pesoHistorico: { alcance: 'xyz' } }, base).pesoHistorico.alcance, 'titulos_quedas');
  assert.deepEqual(mesclarConfig(null, base), configPadrao(base));
});

test('mescla devolve objeto independente', () => {
  const entrada = { sequencia: { titulos: [9, 9, 9] }, pesoHistorico: { pesos: [1, 2, 3, 4, 5, 6, 7] } };
  const c = mesclarConfig(entrada, base);
  c.sequencia.titulos.push(1);
  c.pesoHistorico.pesos[0] = 99;
  c.sequencia.quedas.push(1);
  c.torcida.ligado = false;
  assert.deepEqual(entrada, { sequencia: { titulos: [9, 9, 9] }, pesoHistorico: { pesos: [1, 2, 3, 4, 5, 6, 7] } });
  assert.deepEqual(mesclarConfig(null, base), configPadrao(base));
  assert.equal(configPadrao(base).torcida.ligado, true);
});

test('ida e volta do link', () => {
  const c = configPadrao(base);
  c.pontos.lib.campeao = 30;
  c.competicoes.mun = false;
  c.torcida.ligado = false;
  c.pesoHistorico.pesos[0] = 5;
  const r = decodificarConfig(codificarConfig(c, base), base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.cfg, c);
  assert.deepEqual(decodificarConfig(`  ${codificarConfig(c, base)}\n`, base).cfg, c);
});

test('link padrão é curto', () => {
  const s = codificarConfig(configPadrao(base), base);
  assert.ok(s.length < 30, s);
  assert.deepEqual(decodificarConfig(s, base), { cfg: configPadrao(base), ok: true });
});

test('link quebrado', () => {
  const c = configPadrao(base);
  c.pontos.br.campeao = 99;
  c.estaduais.pontosPorTitulo = 3;
  const s = codificarConfig(c, base);
  for (const t of ['xx$%', s.slice(0, s.length >> 1), '']) {
    const r = decodificarConfig(t, base);
    assert.equal(r.ok, false, t);
    assert.deepEqual(r.cfg, configPadrao(base));
  }
});

test('versão desconhecida', () => {
  const r = decodificarConfig(b64({ v: 99, d: { pontos: { br: { campeao: 1 } } } }), base);
  assert.equal(r.ok, false);
  assert.deepEqual(r.cfg, configPadrao(base));
});

test('chaves desconhecidas em d são ignoradas', () => {
  const r = decodificarConfig(b64({ v: 1, d: { foo: 1, pontos: { br: { campeao: 20, zzz: 1 } } } }), base);
  assert.equal(r.ok, true);
  assert.equal(r.cfg.pontos.br.campeao, 20);
  assert.equal('foo' in r.cfg, false);
});

test('multiplicadores de sequência: 4 números nos títulos (bi…penta+) e nas quedas (2ª…5ª+)', () => {
  const m = (s) => mesclarConfig({ sequencia: s }, base).sequencia;
  assert.deepEqual(m({ titulos: [5, 6, 7, 8], quedas: [8, 9, 10, 11] }), { ligado: true, alcance: 'titulos_quedas', titulos: [5, 6, 7, 8], quedas: [8, 9, 10, 11] });
  assert.deepEqual(m({ quedas: [8, 9, 10] }).quedas, [8, 9, 10, 10], 'quedas de antes: a 4ª ou mais vale também para a 5ª');
  assert.deepEqual(m({ quedas: [2, 3, 4] }).quedas, [2, 3, 4, 5], 'padrão antigo vira o novo');
  // Fórmula salva ou link de antes do penta: o "tetra ou mais" antigo vale também para o penta (mesmo resultado de antes).
  assert.deepEqual(m({ titulos: [5, 6, 7] }).titulos, [5, 6, 7, 7]);
  // O padrão antigo guardado no navegador vira o padrão novo, e a fórmula volta a ser igual à do autor.
  assert.deepEqual(m({ titulos: [2, 3, 4] }).titulos, [2, 3, 4, 5]);
  const antiga = configPadrao(base);
  antiga.sequencia.titulos = [2, 3, 4];
  antiga.sequencia.quedas = [2, 3, 4];
  assert.deepEqual(mesclarConfig(antiga, base), configPadrao(base));
  for (const ruim of [[9], [1, 2], [1, 2, 3, 4, 5], [1, 2, 'x'], [1, 2, NaN, 4], 'abc', null]) {
    assert.deepEqual(m({ titulos: ruim, quedas: ruim }).titulos, [2, 3, 4, 5]);
    assert.deepEqual(m({ titulos: ruim, quedas: ruim }).quedas, [2, 3, 4, 5]);
  }
});

test('nome legado "Galo" vira Atlético-MG (nomeAtualDoClube)', () => {
  assert.equal(nomeAtualDoClube('Galo'), 'Atlético-MG');
  assert.equal(nomeAtualDoClube('Atlético-MG'), 'Atlético-MG');
  assert.equal(nomeAtualDoClube('Flamengo'), 'Flamengo');
  assert.equal(nomeAtualDoClube(null), null);
  assert.equal(nomeAtualDoClube('toString'), 'toString');
});

// A relevância internacional saiu das contas (2026-12): fórmulas guardadas e links antigos com ela continuam valendo,
// e a relevância é ignorada.
test('fórmula guardada ou link antigo com relevância internacional: ignorada', () => {
  const antiga = { torcida: { ligado: true, relevancia: { Flamengo: 9, Galo: 3 } }, pontos: { br: { campeao: 20 } } };
  const c = mesclarConfig(antiga, base);
  assert.deepEqual(c.torcida, { ligado: true });
  assert.equal(c.pontos.br.campeao, 20);
  const r = decodificarConfig(b64({ v: VERSAO_CONFIG, d: antiga }), base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.cfg, c);
});

test('peso da época por competição: modo validado, pesos de cada competição ajustados aos blocos e no link', () => {
  const c = mesclarConfig({ pesoHistorico: { modo: 'competicao', pesosPorComp: { lib: [5], est: [2, 2], xyz: [9] } } }, base);
  assert.equal(c.pesoHistorico.modo, 'competicao');
  assert.deepEqual(c.pesoHistorico.pesosPorComp.lib, [5, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(c.pesoHistorico.pesosPorComp.est, [2, 2, 1, 1, 1, 1, 1]);
  assert.deepEqual(c.pesoHistorico.pesosPorComp.br, [3, 3, 2, 2, 1, 1, 1], 'as outras no padrão');
  assert.equal('xyz' in c.pesoHistorico.pesosPorComp, false);
  assert.equal(mesclarConfig({ pesoHistorico: { modo: 'outro' } }, base).pesoHistorico.modo, 'geral');
  const r = decodificarConfig(codificarConfig(c, base), base);
  assert.deepEqual(r.cfg, c);
});
