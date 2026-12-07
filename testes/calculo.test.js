import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { gerarEventos, calcularRanking } from '../js/calculo.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const ev = (cfg, filtro) => gerarEventos(base, cfg).filter(filtro);
const linha = (r, clube) => r.find((l) => l.clube === clube);

test('totais padrão (golden)', () => {
  // Torcida do Datafolha de julho de 2026 (antes, estimativas do autor de 2019–20: São Paulo 812, Flamengo 780, Palmeiras 695…).
  // Com a Taça Brasil de 1959/60 e o Robertão de 1967/68 (antes: Palmeiras 697, Santos 495, Grêmio 336, Fluminense 197,
  // Vasco 14). O título do Bahia em 1959 não conta: o Bahia não é acompanhado.
  // Sem a relevância internacional (2026-12), a torcida vale 1 ponto por milhão (antes: São Paulo 797, Flamengo 789,
  // Palmeiras 721, Corinthians 599, Santos 525).
  const esperado = { 'São Paulo': 773, Palmeiras: 707, Flamengo: 699, Corinthians: 543, Santos: 517, Internacional: 355, Grêmio: 334, 'Atlético-MG': 309, Cruzeiro: 241, Fluminense: 153, Botafogo: 107, Vasco: 18, Athletico: -18 };
  const r = calcularRanking(base, configPadrao(base), TUDO);
  assert.deepEqual(Object.fromEntries(r.map((l) => [l.clube, l.total])), esperado);
  assert.deepEqual(r.map((l) => l.clube), Object.keys(esperado));
  assert.deepEqual(r.map((l) => l.posicao), r.map((_, i) => i + 1));
});

test('Brasileirão unificado: 12 do Palmeiras e 8 do Santos; 1967 e 1968 com dois campeões', () => {
  const titulos = (clube) => ev(configPadrao(base), (x) => x.clube === clube && x.comp === 'br' && x.tipo === 'campeao');
  assert.deepEqual(titulos('Palmeiras').map((x) => x.ano), [1960, 1967, 1967, 1969, 1972, 1973, 1993, 1994, 2016, 2018, 2022, 2023]);
  assert.deepEqual(titulos('Santos').map((x) => x.ano), [1961, 1962, 1963, 1964, 1965, 1968, 2002, 2004]);
  // Os dois títulos de 1967 do Palmeiras têm passo 1 (o de 1966 foi do Cruzeiro); 1960 não emenda com o Santos de 1961.
  assert.deepEqual(titulos('Palmeiras').filter((x) => x.ano <= 1969).map((x) => x.passo), [1, 1, 1, 1]);
  assert.equal(titulos('Santos').find((x) => x.ano === 1968).passo, 1);
  assert.equal(base.primeiroAno, 1959);
});

test('tri do São Paulo', () => {
  const e = ev(configPadrao(base), (x) => x.clube === 'São Paulo' && x.comp === 'br' && x.tipo === 'campeao' && x.ano >= 2006);
  const por = Object.fromEntries(e.map((x) => [x.ano, x]));
  assert.equal(por[2006].pontos, 36);
  assert.equal(por[2007].pontos, 72);
  assert.equal(por[2007].passo, 2);
  assert.equal(por[2008].pontos, 108);
  assert.equal(por[2008].passo, 3);
  assert.deepEqual({ base: por[2008].base, peso: por[2008].peso, mult: por[2008].mult }, { base: 12, peso: 3, mult: 3 });
});

test('Cruzeiro na Série B', () => {
  const e = ev(configPadrao(base), (x) => x.clube === 'Cruzeiro' && x.ano >= 2019 && x.comp === 'br' && x.pontos < 0);
  const resumo = e.map((x) => [x.ano, x.tipo, x.pontos, x.passo]);
  assert.deepEqual(resumo, [[2019, 'queda_b', -36, 1], [2020, 'fora', -72, 2], [2021, 'fora', -108, 3]]);
});

test('sequência desligada', () => {
  const cfg = configPadrao(base);
  cfg.sequencia.ligado = false;
  assert.equal(ev(cfg, (x) => x.clube === 'São Paulo' && x.comp === 'br' && x.ano === 2008 && x.tipo === 'campeao')[0].pontos, 36);
  // Cada temporada fora da Série A continua custando a queda para a B × peso, com multiplicador 1.
  const fora = ev(cfg, (x) => x.clube === 'Cruzeiro' && x.ano >= 2019 && x.comp === 'br' && x.pontos < 0)
    .map((x) => [x.ano, x.tipo, x.base, x.peso, x.mult, x.pontos]);
  assert.deepEqual(fora, [[2019, 'queda_b', -12, 3, 1, -36], [2020, 'fora', -12, 3, 1, -36], [2021, 'fora', -12, 3, 1, -36]]);
});

test('sequência só títulos', () => {
  const cfg = configPadrao(base);
  cfg.sequencia.alcance = 'titulos';
  assert.equal(ev(cfg, (x) => x.clube === 'São Paulo' && x.comp === 'br' && x.ano === 2008 && x.tipo === 'campeao')[0].pontos, 108);
  const fora = ev(cfg, (x) => x.clube === 'Cruzeiro' && x.tipo === 'fora' && x.ano >= 2019);
  assert.deepEqual(fora.map((x) => [x.ano, x.mult, x.passo, x.pontos]), [[2020, 1, 2, -36], [2021, 1, 3, -36]]);
});

test('sem bônus de sequência, toda temporada fora da Série A gera evento (base da queda para a B)', () => {
  const ligado = configPadrao(base);
  const desligado = configPadrao(base);
  desligado.sequencia.ligado = false;
  const chave = (e) => `${e.clube}|${e.ano}`;
  const comSeq = ev(ligado, (x) => x.tipo === 'fora').map(chave).sort();
  const semSeq = ev(desligado, (x) => x.tipo === 'fora');
  assert.deepEqual(semSeq.map(chave).sort(), comSeq, 'mesmas temporadas fora');
  for (const e of semSeq) assert.equal(e.pontos, -12 * e.peso);
});

test('peso desligado', () => {
  const cfg = configPadrao(base);
  cfg.pesoHistorico.ligado = false;
  const e = ev(cfg, (x) => x.clube === 'Flamengo' && x.comp === 'lib' && x.ano === 2025);
  assert.equal(e[0].pontos, 15);
  assert.equal(e[0].peso, 1);
});

test('peso em tudo', () => {
  const cfg = configPadrao(base);
  const vice = (c) => ev(c, (x) => x.clube === 'Palmeiras' && x.comp === 'lib' && x.ano === 2025 && x.tipo === 'vice')[0];
  assert.equal(vice(cfg).pontos, 10);
  cfg.pesoHistorico.alcance = 'tudo';
  assert.equal(vice(cfg).pontos, 30);
});

test('competição desligada', () => {
  const cfg = configPadrao(base);
  cfg.competicoes.mun = false;
  const r = calcularRanking(base, cfg, TUDO);
  assert.ok(r.every((l) => l.porComp.mun === 0));
  assert.equal(gerarEventos(base, cfg).filter((x) => x.comp === 'mun').length, 0);
  assert.ok(calcularRanking(base, configPadrao(base), TUDO).some((l) => l.porComp.mun > 0));
});

test('extras nos períodos: torcida fica fora; estaduais só os títulos do período', () => {
  const cfg = configPadrao(base);
  const r = calcularRanking(base, cfg, { competicao: 'todas', modo: 'blocos', periodo: 0 });
  assert.ok(r.every((l) => l.porComp.tor === 0));
  // 2016–2025: o Atlético-MG ganhou o Mineiro em 2017, 2020, 2021, 2022, 2023, 2024 e 2025 (1 pt cada, sem peso).
  assert.equal(linha(r, 'Atlético-MG').porComp.est, 7);
  assert.ok(r.every((l) => l.eventos.filter((e) => e.comp === 'est').every((e) => e.ano >= 2016 && e.peso === 1 && e.mult === 1)));
  const e = calcularRanking(base, cfg, { competicao: 'est', modo: 'tudo', periodo: 0 });
  assert.equal(linha(e, 'Atlético-MG').total, 50);
  assert.equal(linha(e, 'Atlético-MG').porComp.br, 0);
});

test('década real', () => {
  const r = calcularRanking(base, configPadrao(base), { competicao: 'todas', modo: 'decadas', periodo: 2021 });
  const evs = r.flatMap((l) => l.eventos);
  assert.ok(evs.length > 0);
  assert.ok(evs.every((x) => x.ano >= 2021 && x.ano <= 2030));
  const b = calcularRanking(base, configPadrao(base), { competicao: 'todas', modo: 'blocos', periodo: 1 });
  assert.ok(b.flatMap((l) => l.eventos).every((x) => x.ano >= base.ultimoAno - 19 && x.ano <= base.ultimoAno - 10));
});

test('nunca NaN', () => {
  const cfg = configPadrao(base);
  const competicoes = ['todas', 'br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor'];
  const periodos = [['tudo', [0]], ['blocos', [0, 1, 2, 3, 4, 5, 6]], ['decadas', [1961, 1971, 1981, 1991, 2001, 2011, 2021]]];
  for (const competicao of competicoes) {
    for (const [modo, ps] of periodos) {
      for (const periodo of ps) {
        for (const l of calcularRanking(base, cfg, { competicao, modo, periodo })) {
          assert.ok(Number.isFinite(l.total), `${competicao} ${modo} ${periodo} ${l.clube}`);
        }
      }
    }
  }
});

test('sul-americana de 1998 tem duas linhas e ambas geram eventos', () => {
  const linhas = base.sul.filter((l) => l.ano === 1998);
  assert.equal(linhas.length, 2);
  const e = ev(configPadrao(base), (x) => x.comp === 'sul' && x.ano === 1998 && x.tipo === 'campeao');
  assert.equal(e.length, linhas.flatMap((l) => l.campeao).filter((c) => base.clubes.has(c)).length);
});

// ---- fixtures ----
const CLUBES_CSV = (nomes) => 'nome;sigla;estaduais;torcida_milhoes;relevancia_internacional;cor_primaria;cor_secundaria;escudo\n'
  + nomes.map(([n, est, tor, rel]) => `${n};;${est};${tor};${rel};;;`).join('\n') + '\n';
const BR_CAB = 'ano;campeao;vice;terceiro;quarto;rebaixados_serie_b;rebaixados_serie_c;fora_da_serie_a\n';
const COPA_CAB = 'ano;campeao;vice;semifinalistas\n';
function fixture({ clubes, br = [], lib = [] }) {
  return montarBase({
    clubes: CLUBES_CSV(clubes),
    br: BR_CAB + br.join('\n') + '\n',
    lib: COPA_CAB + lib.join('\n') + '\n',
    cb: COPA_CAB,
    sul: COPA_CAB,
    mun: 'ano;campeao\n',
  });
}

test('dois títulos no mesmo ano (Taça Brasil e Robertão): dois eventos, nenhum vira "bi" do outro', () => {
  const b = fixture({ clubes: [['Alfa', 0, 0, 1], ['Beta', 0, 0, 1]],
    br: ['1966;Beta;;;;;;', '1967;Alfa;;;;;;', '1967;Alfa;;;;;;', '1968;Alfa;;;;;;', '1968;Beta;;;;;;'] });
  const cfg = configPadrao(b);
  const titulos = gerarEventos(b, cfg).filter((x) => x.tipo === 'campeao').map((x) => [x.clube, x.ano, x.passo, x.mult]);
  assert.deepEqual(titulos, [['Beta', 1966, 1, 1], ['Alfa', 1967, 1, 1], ['Alfa', 1967, 1, 1], ['Alfa', 1968, 2, 2], ['Beta', 1968, 1, 1]]);
  assert.equal(linha(calcularRanking(b, cfg, TUDO), 'Alfa').contagem.titulos, 3);
});

test('empate divide posição', () => {
  const b = fixture({ clubes: [['Alfa', 0, 0, 1], ['Beta', 0, 0, 1], ['Gama', 0, 0, 1]], br: ['2000;Alfa;Beta;Gama;;;;'] });
  const cfg = configPadrao(b);
  cfg.pesoHistorico.ligado = false;
  cfg.pontos.br.vice = 12;
  const r = calcularRanking(b, cfg, TUDO);
  assert.deepEqual(r.map((l) => [l.clube, l.total, l.posicao]), [['Alfa', 12, 1], ['Beta', 12, 1], ['Gama', 4, 3]]);
});

test('clube novo sem resultados', () => {
  const b = fixture({ clubes: [['Alfa', 2, 5, 1], ['Novo', 0, 4, 3]], br: ['2000;Alfa;;;;;;'] });
  const cfg = configPadrao(b);
  const l = linha(calcularRanking(b, cfg, TUDO), 'Novo');
  assert.equal(l.total, 4);
  assert.equal(l.porComp.tor, 4);
  assert.deepEqual(l.eventos, []);
  cfg.torcida.ligado = false;
  assert.equal(linha(calcularRanking(b, cfg, TUDO), 'Novo').total, 0);
  // A relevância (coluna antiga do CSV, aqui 3) não conta: 1 ponto por milhão.
});

test('queda para a Série C', () => {
  const b = fixture({ clubes: [['Alfa', 0, 0, 1]], br: ['2000;;;;;Alfa;;', '2001;;;;;;Alfa;'] });
  const cfg = configPadrao(b);
  const c = gerarEventos(b, cfg).find((x) => x.tipo === 'queda_c');
  assert.equal(c.passo, 2);
  assert.equal(c.base, cfg.pontos.br.queda_c);
  assert.equal(c.pontos, cfg.pontos.br.queda_c * c.peso * cfg.sequencia.quedas[0]);
  assert.equal(c.pontos, -24 * 3 * 2);
  cfg.sequencia.ligado = false;
  const c2 = gerarEventos(b, cfg).find((x) => x.tipo === 'queda_c');
  assert.equal(c2.mult, 1);
  assert.equal(c2.passo, 2);
});

test('sequência de quedas desligada (ou só títulos): fora e queda para a C valem base × peso, multiplicador 1', () => {
  const b = fixture({ clubes: [['Alfa', 0, 0, 1]], br: ['2000;;;;;Alfa;;', '2001;;;;;;;Alfa', '2002;;;;;;Alfa;', '2003;;;;;;;Alfa'] });
  const resumo = (ajuste) => {
    const cfg = configPadrao(b);
    ajuste(cfg);
    return gerarEventos(b, cfg).map((x) => [x.ano, x.tipo, x.passo, x.mult, x.pontos]);
  };
  const esperado = [[2000, 'queda_b', 1, 1, -36], [2001, 'fora', 2, 1, -36], [2002, 'queda_c', 3, 1, -72], [2003, 'fora', 4, 1, -36]];
  assert.deepEqual(resumo((c) => { c.sequencia.ligado = false; }), esperado);
  assert.deepEqual(resumo((c) => { c.sequencia.alcance = 'titulos'; }), esperado);
  assert.deepEqual(resumo(() => {}).map((x) => x[3]), [1, 2, 3, 4], 'com a sequência de quedas, multiplicadores 2/3/4');
});

test('sequência de títulos quebra quando falta o ano e ignora clubes fora de clubes.csv', () => {
  const b = fixture({
    clubes: [['Alfa', 0, 0, 1]],
    br: ['2000;Alfa;Intruso;;;;;', '2001;Alfa;;;;;;', '2003;Alfa;;;;;;'],
    lib: ['2000;Alfa;;', '2001;Outro;;', '2002;Alfa;;'],
  });
  const cfg = configPadrao(b);
  const br = gerarEventos(b, cfg).filter((x) => x.comp === 'br' && x.tipo === 'campeao').map((x) => [x.ano, x.passo]);
  assert.deepEqual(br, [[2000, 1], [2001, 2], [2003, 1]]);
  assert.ok(gerarEventos(b, cfg).every((x) => x.clube === 'Alfa'));
  const lib = gerarEventos(b, cfg).filter((x) => x.comp === 'lib').map((x) => [x.ano, x.passo]);
  assert.deepEqual(lib, [[2000, 1], [2002, 1]]);
});

test('contagem e ordenação por nome no empate', () => {
  const b = fixture({ clubes: [['Zeta', 0, 0, 1], ['Álamo', 0, 0, 1]], br: ['2000;Zeta;Álamo;;;;;'], lib: ['2000;;;Zeta'] });
  const cfg = configPadrao(b);
  const r = calcularRanking(b, cfg, { competicao: 'todas', modo: 'tudo', periodo: 0 });
  assert.deepEqual(linha(r, 'Zeta').contagem, { titulos: 1, vices: 0, outras: 1 });
  assert.deepEqual(linha(r, 'Álamo').contagem, { titulos: 0, vices: 1, outras: 0 });
  const zero = fixture({ clubes: [['Zeta', 0, 0, 1], ['Álamo', 0, 0, 1]] });
  assert.deepEqual(calcularRanking(zero, configPadrao(zero), TUDO).map((l) => [l.clube, l.posicao]), [['Álamo', 1], ['Zeta', 1]]);
});

test('penta vale mais que tetra: Santos 1961–1965 no Brasileirão', () => {
  const e = ev(configPadrao(base), (x) => x.clube === 'Santos' && x.comp === 'br' && x.tipo === 'campeao' && x.ano >= 1961 && x.ano <= 1965);
  assert.deepEqual(e.map((x) => [x.ano, x.passo, x.mult]), [[1961, 1, 1], [1962, 2, 2], [1963, 3, 3], [1964, 4, 4], [1965, 5, 5]]);
  // Acima do penta, o multiplicador do penta (penta ou mais).
  const c = configPadrao(base);
  c.sequencia.titulos = [2, 3, 4, 9];
  const seis = gerarEventos(base, c).find((x) => x.clube === 'Santos' && x.comp === 'br' && x.ano === 1965 && x.tipo === 'campeao');
  assert.equal(seis.mult, 9);
});

test('estaduais por ano: sem peso nem sequência, bloco sem ano de antes de 1959', () => {
  const cfg = configPadrao(base);
  cfg.estaduais.pontosPorTitulo = 2;
  const est = gerarEventos(base, cfg).filter((e) => e.comp === 'est');
  assert.ok(est.length > 0);
  assert.ok(est.every((e) => e.peso === 1 && e.mult === 1 && e.pontos === 2 && e.ano >= base.primeiroAno && e.ano <= base.ultimoAno));
  // Atlético-MG: 30 títulos de 1959 a 2025 (eventos) + 20 de antes de 1959 (bloco) = 50 títulos × 2 pts.
  const galo = linha(calcularRanking(base, cfg, TUDO), 'Atlético-MG');
  assert.equal(galo.eventos.filter((e) => e.comp === 'est').length, 30);
  assert.equal(galo.porComp.est, 100);
  assert.equal(galo.contagem.titulos, linha(calcularRanking(base, configPadrao(base), TUDO), 'Atlético-MG').contagem.titulos, 'estaduais não contam como títulos');
  // "Só dentro do período" a partir de 2001: só os títulos de 2001 em diante, sem o bloco.
  const desde = linha(calcularRanking(base, cfg, { ...TUDO, desde: 2001 }), 'Atlético-MG');
  assert.equal(desde.porComp.est, 2 * 12, '2007, 2010, 2012, 2013, 2015, 2017 e 2020 a 2025');
  // Estaduais desligados: nada.
  const sem = configPadrao(base);
  sem.estaduais.ligado = false;
  assert.equal(gerarEventos(base, sem).filter((e) => e.comp === 'est').length, 0);
  assert.equal(linha(calcularRanking(base, sem, TUDO), 'Atlético-MG').porComp.est, 0);
});

test('ranking de um ano: a classificação ao fim do ano, igual à linha do tempo naquele ano', async () => {
  const { rankingDaVisao } = await import('../js/calculo.js');
  const { calcularLinhaDoTempo } = await import('../js/linhaDoTempo.js');
  const cfg = configPadrao(base);
  const resumo = (r) => r.map((l) => [l.clube, l.posicao, Math.round(l.total * 10)]);
  // Último ano = a história toda.
  assert.deepEqual(resumo(rankingDaVisao(base, cfg, { competicao: 'todas', modo: 'ano', periodo: base.ultimoAno })), resumo(calcularRanking(base, cfg, TUDO)));
  // Qualquer ano = a coluna daquele ano na linha do tempo (peso da época contado a partir dele).
  const lt = calcularLinhaDoTempo(base, cfg);
  for (const ano of [1959, 1971, 1985, 2003]) {
    assert.deepEqual(resumo(rankingDaVisao(base, cfg, { competicao: 'todas', modo: 'ano', periodo: ano })), resumo(lt.porAno[lt.anos.indexOf(ano)]), String(ano));
  }
  const r1985 = rankingDaVisao(base, cfg, { competicao: 'todas', modo: 'ano', periodo: 1985 });
  assert.ok(r1985.every((l) => l.eventos.every((e) => e.ano <= 1985)), 'nada depois de 1985');
  // Uma competição, ao fim do ano.
  const lib = rankingDaVisao(base, cfg, { competicao: 'lib', modo: 'ano', periodo: 1992 });
  assert.ok(lib.every((l) => l.eventos.every((e) => e.comp === 'lib' && e.ano <= 1992)));
  // Os outros modos continuam iguais a calcularRanking.
  const blocos = { competicao: 'todas', modo: 'blocos', periodo: 1 };
  assert.deepEqual(resumo(rankingDaVisao(base, cfg, blocos)), resumo(calcularRanking(base, cfg, blocos)));
});

test('peso da época por competição: cada competição com os seus pesos; estaduais com peso só nesse modo', () => {
  const geral = configPadrao(base);
  const porComp = configPadrao(base);
  porComp.pesoHistorico.modo = 'competicao';
  // Com os pesos padrão de cada competição (estaduais em 1), nada muda.
  assert.deepEqual(calcularRanking(base, porComp, TUDO).map((l) => [l.clube, l.total]), calcularRanking(base, geral, TUDO).map((l) => [l.clube, l.total]));
  porComp.pesoHistorico.pesosPorComp.lib = [10, 10, 10, 10, 10, 10, 10];
  porComp.pesoHistorico.pesosPorComp.est = [2, 1, 1, 1, 1, 1, 1];
  const ev = gerarEventos(base, porComp);
  assert.ok(ev.filter((e) => e.comp === 'lib' && e.tipo === 'campeao').every((e) => e.peso === 10));
  assert.ok(ev.filter((e) => e.comp === 'br' && e.tipo === 'campeao').some((e) => e.peso === 3), 'o Brasileirão segue os seus pesos');
  const est = ev.filter((e) => e.comp === 'est');
  assert.ok(est.filter((e) => e.ano >= 2016).every((e) => e.peso === 2 && e.pontos === 2), 'estaduais recentes com peso 2');
  assert.ok(est.filter((e) => e.ano < 2016).every((e) => e.peso === 1));
  // O bloco de antes de 1959 vale sempre 1: Atlético-MG = 20 (antes) + 7 recentes × 2 + 23 outros × 1.
  assert.equal(linha(calcularRanking(base, porComp, TUDO), 'Atlético-MG').porComp.est, 20 + 7 * 2 + 23);
  // No modo geral, os pesos por competição não valem e os estaduais ficam sem peso.
  geral.pesoHistorico.pesosPorComp.lib = [10, 10, 10, 10, 10, 10, 10];
  assert.ok(gerarEventos(base, geral).every((e) => e.comp !== 'lib' || e.peso !== 10));
  assert.ok(gerarEventos(base, geral).filter((e) => e.comp === 'est').every((e) => e.peso === 1));
});
