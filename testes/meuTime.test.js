import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { analisarTime } from '../js/meuTime/analise.js';
import { renderMeuTime, fraseMomento, daComp, descricaoFormula } from '../js/ui/meuTime.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const cfg = configPadrao(base);
const linha = calcularLinhaDoTempo(base, cfg);
const CLUBES = [...base.clubes.keys()];
const cache = new Map();
const analise = (clube) => {
  if (!cache.has(clube)) cache.set(clube, analisarTime(base, cfg, clube, { linha }));
  return cache.get(clube);
};

test('posição atual, de cima e de baixo', () => {
  const sp = analise('São Paulo');
  assert.equal(sp.atual.posicao, 1);
  assert.equal(sp.atual.total, 773);
  assert.equal(sp.atual.acima, null);
  assert.equal(sp.atual.abaixo.clube, 'Palmeiras');
  assert.equal(sp.atual.abaixo.vantagem, 66);
  assert.equal(sp.atual.equivalentes, null);

  const fla = analise('Flamengo');
  assert.equal(fla.atual.posicao, 3);
  assert.equal(fla.atual.acima.clube, 'Palmeiras');
  assert.equal(fla.atual.acima.distancia, 8);
  assert.equal(fla.atual.abaixo.clube, 'Corinthians');
  // Libertadores hoje: 15 × peso 3 = 45 pts; 8 / 45 arredondado para cima = 1.
  assert.deepEqual(fla.atual.equivalentes, { titulosLibertadores: 1 });

  const cap = analise('Athletico');
  assert.equal(cap.atual.posicao, 13);
  assert.equal(cap.atual.abaixo, null);
  assert.equal(cap.atual.acima.clube, 'Vasco');
  assert.equal(cap.atual.acima.distancia, 36);
});

test('equivalentes somem sem Libertadores', () => {
  const semLib = configPadrao(base);
  semLib.competicoes.lib = false;
  assert.equal(analisarTime(base, semLib, 'Flamengo').atual.equivalentes, null);
});

test('recordes no ranking', () => {
  const santos = analise('Santos');
  assert.equal(santos.recordes.melhor.posicao, 1);
  assert.ok(santos.recordes.melhor.anos.includes(1965));
  assert.ok(santos.recordes.anosEm1 >= 1);
  assert.ok(santos.recordes.anosTop3 >= santos.recordes.anosEm1);
  const seq = santos.recordes.maiorSequenciaTop3;
  assert.equal(seq.anos, seq.ate - seq.de + 1);

  const cap = analise('Athletico');
  assert.equal(cap.recordes.anosTop3, 0);
  assert.equal(cap.recordes.maiorSequenciaTop3, null);
  assert.equal(cap.recordes.primeiraVezTop3, null);
  assert.ok(cap.recordes.pior.posicao >= cap.recordes.melhor.posicao);
});

test('série de posições ano a ano (mini-gráfico)', () => {
  const galo = analise('Atlético-MG');
  assert.equal(galo.serie.length, base.ultimoAno - base.primeiroAno + 1);
  assert.deepEqual(galo.serie[0], { ano: base.primeiroAno, posicao: linha.porAno[0].find((l) => l.clube === 'Atlético-MG').posicao });
  assert.equal(galo.serie.at(-1).posicao, galo.atual.posicao, 'último ano = posição atual');
  assert.equal(Math.min(...galo.serie.map((s) => s.posicao)), galo.recordes.melhor.posicao);
  assert.equal(Math.max(...galo.serie.map((s) => s.posicao)), galo.recordes.pior.posicao);
});

test('momentos decisivos', () => {
  const sp = analise('São Paulo');
  assert.ok(sp.momentos.length > 0 && sp.momentos.length <= 5);
  assert.ok(sp.momentos.some((m) => m.conquistas.some((c) => c.includes('Campeão')) && m.para < m.de));
  for (const clube of CLUBES) {
    const a = analise(clube);
    assert.ok(a.momentos.length <= 5);
    for (const m of a.momentos) {
      // Só anos em que o clube conquistou algo.
      assert.ok(m.conquistas.length > 0, `${clube} ${m.ano}`);
      assert.notEqual(m.alvo, clube);
    }
  }
});

// Os momentos decisivos são as conquistas que valeram mais pontos na época; posições e distância só descrevem o
// que elas mudaram. Assim um 4º lugar no Brasileirão não passa à frente de um título de Libertadores, e a lista não
// muda quando dados de outros clubes deslocam as posições (como a Taça Brasil de 1959/60 fez com o Atlético-MG).
test('momentos decisivos: as conquistas que mais valeram, não as que mais mexeram na posição', () => {
  const galo = analise('Atlético-MG').momentos;
  assert.deepEqual(galo.map((m) => m.ano), [2021, 2013, 1971, 1997, 1992]);
  assert.ok(!galo.some((m) => m.conquistas.every((c) => /lugar/.test(c))), 'sem 3º ou 4º lugar sozinho');
  for (const clube of CLUBES) {
    const pts = analise(clube).momentos.map((m) => m.pontosNaEpoca);
    assert.deepEqual(pts, [...pts].sort((x, y) => y - x), `${clube}: em ordem de pontos na época`);
  }
});

// Decisão do autor: momento decisivo é título ou vice. Um 3º/4º lugar ou uma semifinal nunca vira momento, nem
// aparece no título de um momento (o torcedor não quer ver "4º lugar no Brasileirão" entre os grandes momentos).
test('momentos decisivos só com títulos e vices, em todos os clubes e fórmulas', () => {
  const soMenores = configPadrao(base); // fórmula em que 3º/4º e semifinal valem muito mais que título
  for (const comp of Object.keys(soMenores.pontos)) {
    for (const tipo of Object.keys(soMenores.pontos[comp])) {
      soMenores.pontos[comp][tipo] = ['campeao', 'vice'].includes(tipo) ? 1 : 50;
    }
  }
  for (const c of [cfg, soMenores]) {
    for (const clube of CLUBES) {
      const momentos = analisarTime(base, c, clube).momentos;
      assert.equal(momentos.length, 5, `${clube}: todos os clubes têm ao menos 5 anos com título ou vice`);
      for (const m of momentos) {
        assert.ok(m.conquistas.length > 0, `${clube} ${m.ano}`);
        for (const t of m.conquistas) assert.match(t, /^((Bi|Tri|Tetra|Penta|Hexa|Hepta)?[Cc]ampeão|Vice[ -])/, `${clube} ${m.ano}: ${t}`);
      }
    }
  }
  // Título no mesmo ano de um 4º lugar: o momento fala só do título.
  const sp1993 = analise('São Paulo').momentos.find((m) => m.ano === 1993);
  assert.deepEqual(sp1993.conquistas, ['Bicampeão da Libertadores', 'Bicampeão Mundial']);
  // Título que não mudou a posição também é momento (Athletico 2001: seguiu em 13º).
  assert.ok(analise('Athletico').momentos.some((m) => m.ano === 2001));
});

test('empate em 1º no primeiro ano não é subida', () => {
  // Sem estaduais e torcida, antes de 1959 todos estão empatados em 1º com 0 ponto.
  const semExtras = configPadrao(base);
  semExtras.estaduais.ligado = false;
  semExtras.torcida.ligado = false;
  // Base só com 1959, para o ano aparecer entre os momentos (com todos os anos, os títulos do Santos valem mais).
  const so1959 = montarBase(Object.fromEntries(Object.entries(textos).map(([k, t]) => [k,
    t.split('\n').filter((l, i) => i === 0 || !/^\d{4};/.test(l) || Number(l.slice(0, 4)) <= 1959).join('\n')])));
  const m1959 = analisarTime(so1959, semExtras, 'Santos').momentos.find((m) => m.ano === 1959);
  assert.equal(m1959.de, 1);
  assert.equal(m1959.para, 1);
  assert.equal(m1959.distanciaAntes, 0);
  assert.ok(m1959.distanciaDepois < 0);
  // Quem não pontuou em 1959 não tem momento nesse ano.
  assert.equal(analisarTime(so1959, semExtras, 'Internacional').momentos.some((m) => m.ano === 1959), false);
});

test('momentos difíceis', () => {
  const cru = analise('Cruzeiro');
  assert.ok(cru.dificeis.length > 0 && cru.dificeis.length <= 3);
  for (const clube of CLUBES) {
    for (const d of analise(clube).dificeis) assert.ok(d.para > d.de || d.pontosNaEpoca < 0, `${clube} ${d.ano}`);
  }
  assert.ok(cru.dificeis.some((d) => d.motivos.some((m) => m.includes('Série B'))));
});

test('galeria de títulos', () => {
  const sp = analise('São Paulo');
  for (const ano of [2006, 2007, 2008]) assert.ok(sp.galeria.br.titulos.includes(ano));
  assert.ok(sp.galeria.br.sequencias.some((s) => s.de === 2006 && s.ate === 2008));
  assert.equal(sp.galeria.estaduais.titulos, 22);
  assert.equal(sp.galeria.torcida.milhoes, 12);
});

test('composição e décadas', () => {
  for (const clube of CLUBES) {
    const a = analise(clube);
    const positivos = a.composicao.filter((c) => c.pontos > 0);
    if (positivos.length) assert.ok(Math.abs(a.composicao.reduce((s, c) => s + c.fracao, 0) - 1) < 1e-9, clube);
    assert.deepEqual(a.composicao.map((c) => c.comp), ['br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor']);
    // Composição soma o total; décadas somam o total sem os extras.
    const total = a.composicao.reduce((s, c) => s + c.pontos, 0);
    assert.equal(total, a.atual.total);
    // Sem ano: a torcida e os estaduais de antes de 1959 (os outros estaduais entram na década da conquista).
    const extras = a.composicao.find((c) => c.comp === 'tor').pontos + base.clubes.get(clube).estaduaisAntes;
    assert.equal(a.porDecada.reduce((s, d) => s + d.pontos, 0), total - extras);
  }
  assert.equal(analise('São Paulo').porDecada[0].decada, 1951, 'a base começa em 1959: década 1951–1960');
});

test('era de ouro', () => {
  const sp = analise('São Paulo');
  assert.equal(sp.eraDeOuro.ate - sp.eraDeOuro.de, 9);
  assert.ok(sp.eraDeOuro.pontos > 0);
  for (const t of sp.eraDeOuro.titulos) assert.ok(t.ano >= sp.eraDeOuro.de && t.ano <= sp.eraDeOuro.ate);
});

test('era de ouro conta todos os anos com o mesmo peso (sem viés para as décadas recentes)', () => {
  const santos = analise('Santos');
  assert.equal(santos.eraDeOuro.de, 1959);
  assert.equal(santos.eraDeOuro.ate, 1968);
  // Pontos sem peso histórico (demais regras da fórmula iguais): os da janela com peso 1.
  const semPeso = configPadrao(base);
  semPeso.pesoHistorico.ligado = false;
  const evs = calcularRanking(base, semPeso, { competicao: 'todas', modo: 'tudo', periodo: 0 })
    .find((l) => l.clube === 'Santos').eventos.filter((e) => e.ano >= 1959 && e.ano <= 1968);
  assert.equal(santos.eraDeOuro.pontos, evs.reduce((s, e) => s + e.pontos, 0));
  const chaves = (lista) => lista.map((t) => `${t.ano} ${t.comp}`).sort();
  assert.deepEqual(chaves(santos.eraDeOuro.titulos), chaves(evs.filter((e) => e.tipo === 'campeao' && e.comp !== 'est')), 'estaduais somam, mas não entram na lista');
  assert.ok(santos.eraDeOuro.titulos.length > 0);
  // Com o peso histórico, São Paulo e Botafogo cairiam em janelas recentes (2003 e 2015); sem ele, os anos de glória.
  assert.deepEqual([analise('São Paulo').eraDeOuro.de, analise('São Paulo').eraDeOuro.pontos], [1985, 166], 'com 5 Paulistas na janela');
  assert.equal(analise('Botafogo').eraDeOuro.de, 1962);
  // A sua fórmula continua valendo no resto (sequências etc.): sem pontos de Brasileirão, a janela muda de valor.
  const semBr = configPadrao(base);
  semBr.competicoes.br = false;
  assert.notEqual(analisarTime(base, semBr, 'Santos').eraDeOuro.pontos, santos.eraDeOuro.pontos);
});

test('rivais', () => {
  const galo = analise('Atlético-MG');
  assert.equal(galo.rivais.estado.uf, 'MG');
  assert.deepEqual(galo.rivais.estado.ranking.map((l) => l.clube).sort(), ['Atlético-MG', 'Cruzeiro']);
  assert.equal(analise('Athletico').rivais.estado, null);
  const d = galo.rivais.direto;
  assert.ok(d.trocas > 0);
  assert.ok(d.anosAFrente + d.anosAtras <= linha.anos.length);
  assert.notEqual(d.clube, 'Atlético-MG');
});

test('outras fórmulas', () => {
  for (const clube of CLUBES) {
    const a = analise(clube);
    assert.equal(a.formulas.length, 7);
    assert.equal(a.formulas[0].nome, 'Sua fórmula');
    assert.equal(a.formulas[0].posicao, a.atual.posicao);
    assert.equal(a.top3EmFormulas, a.formulas.filter((f) => f.posicao <= 3).length);
  }
  const nomes = analise('Atlético-MG').formulas.map((f) => f.nome);
  assert.deepEqual(nomes, ['Sua fórmula', 'Fórmula do autor (padrão)', 'Sem peso da época', 'Sem estaduais e torcida', 'Só títulos', 'Só nacionais', 'Só internacionais']);
  // A fórmula do usuário não é alterada pelas variações.
  assert.deepEqual(cfg, configPadrao(base));
});

test('variação usa a fórmula do usuário', () => {
  const minha = configPadrao(base);
  minha.pontos.lib.campeao = 200;
  const a = analisarTime(base, minha, 'Santos');
  const r = calcularRanking(base, minha, { competicao: 'todas', modo: 'tudo', periodo: 0 });
  assert.equal(a.atual.posicao, r.find((l) => l.clube === 'Santos').posicao);
  assert.equal(a.formulas[1].posicao, calcularRanking(base, configPadrao(base), { competicao: 'todas', modo: 'tudo', periodo: 0 }).find((l) => l.clube === 'Santos').posicao);
});

test('nenhum NaN nem undefined para os 13 clubes', () => {
  const varrer = (x, caminho) => {
    if (typeof x === 'number') assert.ok(Number.isFinite(x), caminho);
    else assert.notEqual(x, undefined, caminho);
    if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) varrer(v, `${caminho}.${k}`);
  };
  for (const clube of CLUBES) varrer(analise(clube), clube);
});

const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const posicaoEm = (c, clube) => calcularRanking(base, c, TUDO).find((l) => l.clube === clube).posicao;

// Decisão do autor (sobrepõe a regra anterior): momentos decisivos e difíceis mostram os pontos "na época",
// com o peso da linha do tempo (blocos contados a partir do próprio ano), não os da fórmula de hoje.
test('momentos decisivos e difíceis em pontos na época (como na linha do tempo)', () => {
  for (const clube of CLUBES) {
    const doAno = (ano) => linha.porAno[linha.anos.indexOf(ano)].find((l) => l.clube === clube)
      .eventos.filter((e) => e.ano === ano).reduce((s, e) => s + e.pontos, 0);
    const a = analise(clube);
    for (const m of a.momentos) {
      assert.equal(m.pontosNaEpoca, doAno(m.ano), `${clube} ${m.ano}`);
      assert.equal('pontosConquistados' in m, false, 'campo antigo saiu');
    }
    for (const d of a.dificeis) {
      assert.equal(d.pontosNaEpoca, doAno(d.ano), `${clube} ${d.ano}`);
      assert.equal('pontos' in d, false, 'campo antigo saiu');
    }
  }
  // Atlético-MG 1971: campeão do Brasileirão vale 12 × peso 3 = 36 na época (hoje, com peso 1, seriam 12).
  const galo1971 = analise('Atlético-MG').momentos.find((m) => m.ano === 1971);
  assert.ok(galo1971, 'Brasileirão de 1971 é momento decisivo do Atlético-MG');
  assert.equal(galo1971.pontosNaEpoca, 36);
  // Athletico 1994 (2ª temporada fora): −12 × peso 3 × 2 = −72 na época (−48 na fórmula de hoje).
  const d1994 = analise('Athletico').dificeis.find((d) => d.ano === 1994);
  assert.equal(d1994.pontosNaEpoca, -72);
});

test('a página rotula os momentos como "pts na época" e o resto como pontos de hoje', () => {
  const html = paginaCom(cfg, 'Atlético-MG');
  assert.match(html, /\+36 pts na época/, 'Atlético-MG 1971: +36 pts na época');
  const momentos = html.slice(html.indexOf('data-secao="momentos"'), html.indexOf('data-secao="galeria"'));
  assert.doesNotMatch(momentos.replace(/pts na época/g, ''), /\d pts</, 'todo número de pontos dos momentos diz "na época"');
  assert.match(momentos, /peso da época/i, 'a seção explica o peso da época');
  const era = html.slice(html.indexOf('data-secao="era"'), html.indexOf('data-secao="rivais"'));
  assert.match(era, /contando todos os anos com o mesmo peso/, 'era de ouro sem peso histórico');
  assert.doesNotMatch(html.slice(html.indexOf('data-secao="galeria"')), /na época/, 'galeria, composição e era não falam em época');
});

test('linha do tempo desatualizada é recalculada', () => {
  const outra = configPadrao(base);
  outra.pontos.br.campeao = 50;
  const velha = calcularLinhaDoTempo(base, outra);
  for (const clube of ['Atlético-MG', 'São Paulo']) {
    assert.deepEqual(analisarTime(base, cfg, clube, { linha: velha }), analisarTime(base, cfg, clube));
  }
});

test('equivalentes sem erro de arredondamento', () => {
  const c = configPadrao(base);
  c.pontos.lib.campeao = 0.6;
  c.pesoHistorico.pesos[0] = 3;
  // 7,2 pts até o Vasco ÷ (0,6 × 3) dá 4,000000000000002 em ponto flutuante, que precisa ser 4.
  assert.equal(analisarTime(base, c, 'Athletico').atual.equivalentes.titulosLibertadores, 4);
});

test('valores fixos: São Paulo 1992 e variações de fórmula', () => {
  const m1992 = analise('São Paulo').momentos.find((m) => m.ano === 1992);
  assert.equal(m1992.de, 6);
  assert.equal(m1992.para, 3);
  assert.deepEqual(m1992.conquistas, ['Campeão da Libertadores', 'Campeão Mundial']);

  const soTitulos = configPadrao(base);
  Object.assign(soTitulos.pontos.br, { vice: 0, terceiro: 0, quarto: 0 });
  for (const k of ['lib', 'cb', 'sul']) Object.assign(soTitulos.pontos[k], { vice: 0, semifinal: 0 });
  const nacionais = configPadrao(base);
  Object.assign(nacionais.competicoes, { lib: false, sul: false, mun: false });
  const internacionais = configPadrao(base);
  Object.assign(internacionais.competicoes, { br: false, cb: false });
  internacionais.estaduais.ligado = false;
  for (const clube of CLUBES) {
    const por = Object.fromEntries(analise(clube).formulas.map((f) => [f.nome, f.posicao]));
    assert.equal(por['Só títulos'], posicaoEm(soTitulos, clube), clube);
    assert.equal(por['Só nacionais'], posicaoEm(nacionais, clube), clube);
    assert.equal(por['Só internacionais'], posicaoEm(internacionais, clube), clube);
  }
});

// Só Mundial e sem extras: vários clubes empatam (3º Internacional/Santos, 5º Flamengo/Grêmio, 7º os sem Mundial).
function cfgComEmpates() {
  const c = configPadrao(base);
  for (const k of ['br', 'lib', 'cb', 'sul']) c.competicoes[k] = false;
  c.estaduais.ligado = false;
  c.torcida.ligado = false;
  return c;
}
const paginaCom = (c, clube) => {
  const el = { innerHTML: '' };
  renderMeuTime(el, analisarTime(base, c, clube), base, { cfg: c });
  return el.innerHTML;
};

test('empates: acima e abaixo carregam a posição do ranking', () => {
  const c = cfgComEmpates();
  const galo = analisarTime(base, c, 'Atlético-MG').atual;
  assert.equal(galo.posicao, 7);
  assert.equal(galo.acima.posicao, 5);
  assert.equal(galo.abaixo, null);
  const gremio = analisarTime(base, c, 'Grêmio').atual;
  assert.equal(gremio.posicao, 5);
  assert.equal(gremio.abaixo.posicao, 7);
  const inter = analisarTime(base, c, 'Internacional').atual;
  assert.equal(inter.abaixo.clube, 'Flamengo');
  assert.equal(inter.abaixo.posicao, 5);
});

test('cabeçalho com empates imprime as posições reais', () => {
  const c = cfgComEmpates();
  assert.match(paginaCom(c, 'Atlético-MG'), /para passar o Grêmio \(5º\)/);
  assert.match(paginaCom(c, 'Grêmio'), /do Athletico \(7º\)/);
  assert.match(paginaCom(c, 'Internacional'), /do Flamengo \(5º\)/);
});

test('frase do momento ao sair de um empate na liderança', () => {
  const m = { de: 1, para: 1, distanciaAntes: 0, distanciaDepois: -36, alvo: 'Athletico' };
  const f = fraseMomento(m);
  assert.match(f, /assumiu a liderança sozinho/i);
  assert.match(f, /abriu 36 pts de vantagem sobre o Athletico/);
  assert.doesNotMatch(f, /ampliou|de 0 para|Seguiu em 1º/);
});

test('frase do momento: quem já liderava sozinho amplia a vantagem', () => {
  const f = fraseMomento({ de: 1, para: 1, distanciaAntes: -10, distanciaDepois: -40, alvo: 'Santos' });
  assert.match(f, /Seguiu em 1º e ampliou a vantagem sobre o Santos, o 2º na época, de 10 para 40 pts/);
});

test('com empates no primeiro ano, nenhum momento diz "de 0 para"', () => {
  const c = cfgComEmpates();
  for (const clube of CLUBES) assert.doesNotMatch(paginaCom(c, clube), /de 0 para/);
});

test('contração do nome da competição (do/da/dos)', () => {
  assert.equal(daComp('br'), 'do Brasileirão');
  assert.equal(daComp('lib'), 'da Libertadores');
  assert.equal(daComp('cb'), 'da Copa do Brasil');
  assert.equal(daComp('sul'), 'da Sul-Americana');
  assert.equal(daComp('mun'), 'do Mundial');
  assert.equal(daComp('est'), 'dos estaduais');
  assert.equal(daComp('tor'), 'da torcida');
});

test('frase de composição usa a contração certa', () => {
  const html = paginaCom(cfgComEmpates(), 'Grêmio');
  assert.match(html, /dos pontos que o Grêmio soma vêm do Mundial\./);
  assert.doesNotMatch(html, /vêm de [A-Z]/);
  assert.doesNotMatch(paginaCom(cfg, 'Atlético-MG'), /vêm de [A-Z]/);
});

test('descrição das variantes cita a torcida quando ela está ligada', () => {
  const ligada = configPadrao(base);
  assert.match(descricaoFormula('Só nacionais', ligada), /torcida/);
  assert.match(descricaoFormula('Só internacionais', ligada), /torcida/);
  assert.match(descricaoFormula('Só nacionais', ligada), /estaduais/);
  assert.doesNotMatch(descricaoFormula('Só internacionais', ligada), /estaduais/);
  const sem = configPadrao(base);
  sem.torcida.ligado = false;
  assert.doesNotMatch(descricaoFormula('Só nacionais', sem), /torcida/);
  assert.doesNotMatch(descricaoFormula('Só internacionais', sem), /torcida/);
  assert.match(paginaCom(ligada, 'Atlético-MG'), /Só internacionais<\/b><small>[^<]*torcida/);
});

test('seta da posição: lida como "de Xº para Yº"', () => {
  const html = paginaCom(cfg, 'Atlético-MG');
  assert.match(html, /<span class="mt-seta" aria-hidden="true">→<\/span><span class="mt-sr">para<\/span>/);
  assert.doesNotMatch(html, /mt-seta" aria-label/);
});

test('vendo a fórmula de um amigo, a página não diz "sua fórmula" em lugar nenhum', () => {
  const c = configPadrao(base);
  for (const clube of ['Cruzeiro', 'São Paulo', 'Athletico']) {
    const el = { innerHTML: '' };
    renderMeuTime(el, analisarTime(base, c, clube), base, { cfg: c, deAmigo: true });
    assert.doesNotMatch(el.innerHTML, /sua fórmula/i, clube);
    assert.match(el.innerHTML, /<b>Fórmula do amigo<\/b>/, clube);
    assert.match(paginaCom(c, clube), /<b>Sua fórmula<\/b>/, 'sem o link, continua "Sua fórmula"');
  }
});

test('galeria: dois títulos no mesmo ano (Taça Brasil e Robertão de 1967) aparecem como um ano com "2 títulos"', () => {
  const pal = analise('Palmeiras');
  assert.equal(pal.galeria.br.titulos.length, 12);
  assert.equal(pal.galeria.br.titulos.filter((a) => a === 1967).length, 2);
  const h = paginaCom(cfg, 'Palmeiras');
  assert.match(h, /<span class="mt-num">12<\/span> títulos/);
  assert.match(h, /<span>Títulos<\/span><span>1960, 1967 \(2 títulos\), 1969, 1972/);
  // Os dois títulos de 1967 não formam um "bi": 1972–1973 e 1993–1994 e 2022–2023 sim.
  assert.deepEqual(pal.galeria.br.sequencias.map((s) => `${s.de}–${s.ate}`), ['1972–1973', '1993–1994', '2022–2023']);
});

// Cada card de momento lista tudo o que pontuou no ano (também 3º/4º e semifinal), e a soma fecha com o total.
test('cards dos momentos mostram todas as pontuações do ano', () => {
  for (const clube of CLUBES) {
    const a = analise(clube);
    for (const m of [...a.momentos, ...a.dificeis]) {
      const soma = m.pontuacoes.reduce((s, x) => s + x.pontos, 0);
      assert.ok(Math.abs(soma - m.pontosNaEpoca) < 1e-9, `${clube} ${m.ano}`);
      assert.ok(m.pontuacoes.every((x) => x.pontos !== 0 && typeof x.rotulo === 'string'), `${clube} ${m.ano}`);
    }
  }
  const g1997 = analise('Atlético-MG').momentos.find((m) => m.ano === 1997);
  assert.deepEqual(g1997.conquistas, ['Campeão da Sul-Americana'], 'o título do card continua só com título e vice');
  assert.deepEqual(g1997.pontuacoes.map((x) => [x.rotulo, x.pontos]), [['Campeão da Sul-Americana', 18], ['4º lugar no Brasileirão', 4]]);
  const h = paginaCom(cfg, 'Atlético-MG');
  assert.match(h, /<ul class="mt-mom-pontos"[^>]*><li><span>Campeão da Sul-Americana<\/span><b>\+18<\/b><\/li><li><span>4º lugar no Brasileirão<\/span><b>\+4<\/b><\/li><\/ul>/);
});

// Títulos em anos seguidos aparecem como bi, tri, tetra… no título do card (dois títulos no mesmo ano não são bi).
test('momentos decisivos: bicampeão, tricampeão… em anos seguidos', () => {
  const sp = analise('São Paulo').momentos;
  assert.deepEqual(sp.find((m) => m.ano === 1992).conquistas, ['Campeão da Libertadores', 'Campeão Mundial']);
  const s63 = analisarTime(base, cfg, 'Santos').momentos.find((m) => m.ano === 1963);
  assert.deepEqual(s63.conquistas, ['Tricampeão Brasileiro', 'Bicampeão da Libertadores', 'Bicampeão Mundial']);
  const s65 = analisarTime(base, cfg, 'Santos').momentos.find((m) => m.ano === 1965);
  assert.deepEqual(s65.conquistas, ['Pentacampeão Brasileiro']);
  const pal = analisarTime(base, cfg, 'Palmeiras').momentos.find((m) => m.ano === 1967);
  assert.deepEqual(pal.conquistas, ['Campeão Brasileiro (Taça Brasil)', 'Campeão Brasileiro (Robertão)']);
  // Libertadores, Sul-Americana e Copa do Brasil mantêm o "da": "Campeão da Copa do Brasil".
  assert.deepEqual(analise('Atlético-MG').momentos.find((m) => m.ano === 2021).conquistas, ['Campeão Brasileiro', 'Campeão da Copa do Brasil']);
  // A lista de pontos do card continua com o nome simples.
  assert.ok(s63.pontuacoes.some((x) => x.rotulo === 'Campeão Brasileiro'));
});

test('vice do Brasileirão aparece como "Vice-campeão Brasileiro"', () => {
  const vice = analise('Botafogo').momentos.find((m) => m.conquistas.includes('Vice-campeão Brasileiro'));
  assert.ok(vice, 'um vice brasileiro entre os momentos do Botafogo');
  assert.deepEqual(vice.conquistas, ['Vice-campeão Brasileiro']);
  assert.ok(analise('Athletico').momentos.some((m) => m.conquistas.includes('Vice da Libertadores')), 'nas copas, continua "Vice da"');
});
