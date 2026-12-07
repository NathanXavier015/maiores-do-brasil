import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { detalharAno } from '../js/linhaDetalhe.js';
import { htmlDetalhe, valoresExibidos } from '../js/ui/linhaDetalhe.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const cfg = configPadrao(base);
const CLUBES = [...base.clubes.keys()];
const soma = (lista, campo) => lista.reduce((s, x) => s + x[campo], 0);

// A decomposição fecha exatamente: conquistas do ano + reajuste do peso = variação do total.
function conferir(d, rotulo) {
  assert.equal(d.variacao, d.depois.total - d.antes.total, `${rotulo}: variação`);
  assert.equal(d.conquistas.total, soma(d.conquistas.itens, 'pontos'), `${rotulo}: conquistas`);
  assert.equal(d.reajuste.total, soma(d.reajuste.grupos, 'pontos'), `${rotulo}: reajuste`);
  for (const g of d.reajuste.grupos) {
    assert.equal(g.pontos, soma(g.itens, 'diferenca'), `${rotulo}: grupo ${g.ano}`);
    assert.notEqual(g.pesoAntes, g.pesoDepois, `${rotulo}: grupo ${g.ano} muda de peso`);
    for (const i of g.itens) assert.equal(i.diferenca, i.pontosDepois - i.pontosAntes);
  }
  assert.equal(d.conquistas.total + d.reajuste.total, d.variacao, `${rotulo}: soma fecha`);
  for (const e of d.conquistas.itens) {
    assert.equal(e.ano, d.ano);
    assert.equal(e.pontos, e.base * e.peso * e.mult, `${rotulo}: ${e.rotulo}`);
  }
}

test('a decomposição fecha para todos os clubes em vários anos (inclui viradas de bloco)', () => {
  for (const ano of [1959, 1960, 1961, 1962, 1967, 1968, 1971, 1981, 1986, 1991, 1994, 2003, 2013, 2025]) {
    for (const clube of CLUBES) conferir(detalharAno(base, cfg, 'todas', {}, clube, ano), `${clube} ${ano}`);
  }
});

test('antes e depois batem com a linha do tempo', () => {
  const linha = calcularLinhaDoTempo(base, cfg);
  for (const ano of [1962, 1986, 2025]) {
    const i = linha.anos.indexOf(ano);
    for (const clube of ['Atlético-MG', 'Santos', 'Cruzeiro']) {
      const d = detalharAno(base, cfg, 'todas', {}, clube, ano);
      const eu = (r) => r.find((l) => l.clube === clube);
      assert.deepEqual(d.depois, { posicao: eu(linha.porAno[i]).posicao, total: eu(linha.porAno[i]).total });
      assert.deepEqual(d.antes, { posicao: eu(linha.porAno[i - 1]).posicao, total: eu(linha.porAno[i - 1]).total });
    }
  }
});

test('Atlético-MG 1971: campeão do Brasileirão vale 12 × peso 3 = 36 na época', () => {
  const d = detalharAno(base, cfg, 'todas', {}, 'Atlético-MG', 1971);
  const titulo = d.conquistas.itens.find((e) => e.comp === 'br' && e.tipo === 'campeao');
  assert.deepEqual({ base: titulo.base, peso: titulo.peso, mult: titulo.mult, pontos: titulo.pontos }, { base: 12, peso: 3, mult: 1, pontos: 36 });
  assert.equal(titulo.rotulo, 'Campeão Brasileiro');
  // Em 1971 os resultados de 1961 passam do bloco 0 para o 1 (peso 3 nos dois): nada é reajustado.
  assert.deepEqual(d.reajuste.grupos, []);
  assert.equal(d.reajuste.total, 0);
  assert.equal(d.variacao, 36);
  assert.ok(d.depois.posicao < d.antes.posicao, 'o Atlético-MG sobe');
  assert.ok(d.passou.length > 0, 'e passa alguém');
});

test('Palmeiras 1967: dois títulos do Brasileirão, Taça Brasil e Robertão, cada um com o seu nome', () => {
  const d = detalharAno(base, cfg, 'todas', {}, 'Palmeiras', 1967);
  const titulos = d.conquistas.itens.filter((e) => e.comp === 'br' && e.tipo === 'campeao');
  assert.deepEqual(titulos.map((e) => [e.rotulo, e.pontos, e.mult]),
    [['Campeão Brasileiro (Taça Brasil)', 36, 1], ['Campeão Brasileiro (Robertão)', 36, 1]]);
  const gremio = detalharAno(base, cfg, 'todas', {}, 'Grêmio', 1967).conquistas.itens.map((e) => e.rotulo);
  assert.deepEqual(gremio, ['3º lugar no Brasileirão (Taça Brasil)', 'Campeão Gaúcho'], 'o estadual do ano também é conquista');
  const outro = detalharAno(base, cfg, 'todas', {}, 'Palmeiras', 1969).conquistas.itens.map((e) => e.rotulo);
  assert.deepEqual(outro, ['Campeão Brasileiro'], 'nos outros anos, sem o nome do torneio');
});

test('Atlético-MG 1991: o título de 1971 passa para o bloco de peso 2 (−12)', () => {
  const d = detalharAno(base, cfg, 'todas', {}, 'Atlético-MG', 1991);
  assert.equal(d.reajuste.grupos.length, 1);
  const [g] = d.reajuste.grupos;
  assert.deepEqual({ ano: g.ano, idade: g.idade, pesoAntes: g.pesoAntes, pesoDepois: g.pesoDepois, pontos: g.pontos },
    { ano: 1971, idade: 20, pesoAntes: 3, pesoDepois: 2, pontos: -12 });
  assert.deepEqual(g.itens.map((i) => [i.rotulo, i.pontosAntes, i.pontosDepois]), [['Campeão Brasileiro', 36, 24]]);
  // 3º lugar em 1991 (4 pts, sem peso no alcance "títulos e rebaixamentos") e o Mineiro de 1991 (1 pt, sem peso nem sequência).
  assert.deepEqual(d.conquistas.itens.map((e) => [e.rotulo, e.pontos]), [['3º lugar no Brasileirão', 4], ['Campeão Mineiro', 1]]);
  assert.equal(d.variacao, 4 + 1 - 12);
});

test('Cruzeiro 1986: o título de 1966 muda de bloco (fronteira 3 → 2)', () => {
  const d = detalharAno(base, cfg, 'todas', {}, 'Cruzeiro', 1986);
  const g = d.reajuste.grupos.find((x) => x.ano === 1966);
  assert.ok(g, 'grupo de 1966');
  assert.equal(g.pesoAntes, 3);
  assert.equal(g.pesoDepois, 2);
  assert.ok(g.itens.some((i) => i.comp === 'br' && i.tipo === 'campeao' && i.diferenca === -12));
});

test('rebaixamento e temporada fora entram negativos com peso e sequência', () => {
  // Athletico 1994: 2ª temporada fora da Série A: −12 × peso 3 × 2 = −72 na época.
  const d = detalharAno(base, cfg, 'todas', {}, 'Athletico', 1994);
  const fora = d.conquistas.itens.find((e) => e.tipo === 'fora');
  assert.deepEqual({ base: fora.base, peso: fora.peso, mult: fora.mult, passo: fora.passo, pontos: fora.pontos },
    { base: -12, peso: 3, mult: 2, passo: 2, pontos: -72 });
  assert.equal(fora.rotulo, 'Temporada fora da Série A');
  assert.ok(d.conquistas.total < 0);
});

test('sem bônus de sequência, a temporada fora vale a queda × peso, sem multiplicador', () => {
  const sem = configPadrao(base);
  sem.sequencia.ligado = false;
  const fora = detalharAno(base, sem, 'todas', {}, 'Athletico', 1994).conquistas.itens.find((e) => e.tipo === 'fora');
  assert.deepEqual({ base: fora.base, peso: fora.peso, mult: fora.mult, pontos: fora.pontos }, { base: -12, peso: 3, mult: 1, pontos: -36 });
});

test('peso desligado: sem reajuste em nenhum ano', () => {
  const sem = configPadrao(base);
  sem.pesoHistorico.ligado = false;
  for (const ano of [1981, 1986, 1991, 2025]) {
    for (const clube of CLUBES) {
      const d = detalharAno(base, sem, 'todas', {}, clube, ano);
      assert.deepEqual(d.reajuste.grupos, []);
      conferir(d, `${clube} ${ano} sem peso`);
    }
  }
});

test('alcance "tudo": vices também são reajustados', () => {
  const tudo = configPadrao(base);
  tudo.pesoHistorico.alcance = 'tudo';
  // Santos foi vice em 1966; em 1986 esse resultado passa do peso 3 para o 2.
  const d = detalharAno(base, tudo, 'todas', {}, 'Santos', 1986);
  const g = d.reajuste.grupos.find((x) => x.ano === 1966);
  assert.ok(g.itens.some((i) => i.tipo === 'vice' && i.diferenca === -6));
  conferir(d, 'Santos 1986 tudo');
});

test('só dentro do período: o ano anterior ao início não conta nada e o reajuste ignora o que veio antes', () => {
  const op = { de: 2003, desde: 2003, incluirEstaduais: false, incluirTorcida: false };
  const inicio = detalharAno(base, cfg, 'todas', op, 'Cruzeiro', 2003);
  assert.equal(inicio.antes.total, 0, 'começa do zero');
  assert.equal(inicio.reajuste.total, 0);
  assert.equal(inicio.conquistas.total, inicio.depois.total);
  assert.equal(inicio.primeiroDoPeriodo, true);
  conferir(inicio, 'Cruzeiro 2003 desde 2003');
  // 2023: os títulos de 2003 (Brasileirão e Copa do Brasil) passam do peso 3 para o 2; os de 1993 ficam de fora.
  const d = detalharAno(base, cfg, 'todas', op, 'Cruzeiro', 2023);
  assert.deepEqual(d.reajuste.grupos.map((g) => g.ano), [2003]);
  assert.equal(d.reajuste.grupos[0].pontos, -12 - 6);
  for (const ano of [2003, 2004, 2013, 2014, 2023, 2025]) {
    for (const clube of CLUBES) conferir(detalharAno(base, cfg, 'todas', op, clube, ano), `${clube} ${ano} desde 2003`);
  }
  // Com extras ligados também fecha (eles entram nos dois totais).
  for (const clube of CLUBES) conferir(detalharAno(base, cfg, 'todas', { de: 2003, desde: 2003 }, clube, 2003), `${clube} 2003 com extras`);
});

test('extras aparecem só no primeiro ano mostrado e quando ligados', () => {
  const primeiro = detalharAno(base, cfg, 'todas', {}, 'Atlético-MG', 1959);
  assert.equal(primeiro.primeiroDoPeriodo, true);
  // Dos estaduais, só o bloco sem ano (os 20 de antes de 1959); os outros entram no ano da conquista.
  assert.deepEqual(primeiro.extras, { estaduais: 20, torcida: primeiro.extras.torcida });
  assert.ok(primeiro.extras.torcida > 0);
  assert.equal(primeiro.antes.total, primeiro.extras.estaduais + primeiro.extras.torcida, '1958: só os extras');
  assert.equal(detalharAno(base, cfg, 'todas', {}, 'Atlético-MG', 1960).extras, null, 'depois do primeiro ano, não');
  const sem = detalharAno(base, cfg, 'todas', { incluirEstaduais: false, incluirTorcida: false }, 'Atlético-MG', 1959);
  assert.equal(sem.extras, null, 'desligados, não');
  const so = detalharAno(base, cfg, 'todas', { incluirTorcida: false }, 'Atlético-MG', 1959);
  assert.deepEqual(so.extras, { estaduais: 20, torcida: null });
  const lib = detalharAno(base, cfg, 'lib', {}, 'Atlético-MG', 1959);
  assert.equal(lib.extras, null, 'filtro de uma competição: extras não entram');
});

test('quem passou e quem ultrapassou', () => {
  for (const ano of [1962, 1971, 1992, 2003]) {
    for (const clube of CLUBES) {
      const d = detalharAno(base, cfg, 'todas', {}, clube, ano);
      const antes = new Map(d.ranking.antes.map((l) => [l.clube, l.total]));
      const depois = new Map(d.ranking.depois.map((l) => [l.clube, l.total]));
      // Quem estava à frente ou empatado e ficou atrás (passou); o contrário (passaram).
      for (const c of d.passou) assert.ok(antes.get(c) >= d.antes.total && depois.get(c) < d.depois.total, `${clube} passou ${c} em ${ano}`);
      for (const c of d.passaram) assert.ok(antes.get(c) <= d.antes.total && depois.get(c) > d.depois.total, `${c} passou ${clube} em ${ano}`);
      assert.ok(!d.passou.includes(clube) && !d.passaram.includes(clube));
    }
  }
  const sp = detalharAno(base, cfg, 'todas', {}, 'São Paulo', 1992);
  assert.equal(sp.antes.posicao, 6);
  assert.equal(sp.depois.posicao, 3);
  assert.equal(sp.passou.length, 3);
});

test('a decomposição fecha com outra competição e com a fórmula alterada', () => {
  const alterada = configPadrao(base);
  alterada.pesoHistorico.pesos = [5, 4, 3, 2, 1, 1, 1];
  alterada.sequencia.titulos = [3, 5, 7];
  for (const [c, comp] of [[cfg, 'lib'], [cfg, 'br'], [alterada, 'todas']]) {
    for (const ano of [1966, 1976, 1986, 1999, 2008]) {
      for (const clube of CLUBES) conferir(detalharAno(base, c, comp, {}, clube, ano), `${clube} ${ano} ${comp}`);
    }
  }
});

test('ano fora do período ou clube desconhecido: null', () => {
  assert.equal(detalharAno(base, cfg, 'todas', { de: 2003, ate: 2019 }, 'Atlético-MG', 2020), null);
  assert.equal(detalharAno(base, cfg, 'todas', {}, 'Atlético-MG', 1950), null);
  assert.equal(detalharAno(base, cfg, 'todas', {}, 'Ninguém', 2000), null);
});

// Empates no ano anterior: todos empatados (início de "Só dentro do período") ou uma posição dividida.
const texto = (d) => htmlDetalhe(d, base).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
test('todos empatados no ano anterior: sem "subiu/caiu" e sem listas', () => {
  const op = { de: 2001, desde: 2001, incluirEstaduais: false, incluirTorcida: false };
  for (const clube of CLUBES) {
    const d = detalharAno(base, cfg, 'todas', op, clube, 2001);
    assert.equal(d.todosEmpatadosAntes, true);
    assert.deepEqual([d.passou, d.passaram], [[], []], clube);
    const t = texto(d);
    assert.match(t, new RegExp(`Todos começaram empatados; terminou o ano em ${d.depois.posicao}º\\.`), clube);
    assert.doesNotMatch(t, /Caiu|Subiu|Manteve|passou|ultrapassado/, clube);
  }
  // 1959 (1º ano da base) sem extras: antes de 1959 todos têm 0.
  const semExtras = { incluirEstaduais: false, incluirTorcida: false };
  assert.match(texto(detalharAno(base, cfg, 'todas', semExtras, 'Santos', 1959)), /Todos começaram empatados; terminou o ano em 1º\./);
});

test('posição dividida no ano anterior: "Estava empatado em Pº"', () => {
  let vistos = 0;
  for (let ano = 1960; ano <= 2025; ano++) {
    for (const clube of CLUBES) {
      const d = detalharAno(base, cfg, 'todas', { incluirEstaduais: false, incluirTorcida: false }, clube, ano);
      if (d.todosEmpatadosAntes || !d.empatadosAntes.length) continue;
      vistos++;
      const t = texto(d);
      assert.match(t, new RegExp(`Estava empatado em ${d.antes.posicao}º com `), `${clube} ${ano}`);
      assert.doesNotMatch(t, /Caiu \d|Subiu \d/, `${clube} ${ano}`);
    }
  }
  assert.ok(vistos > 0, 'há casos de posição dividida');
});

// Na tela, as partes arredondadas somam o total arredondado (fórmulas com números quebrados).
test('valores exibidos fecham a conta mesmo com fórmula fracionária', () => {
  const frac = configPadrao(base);
  frac.pesoHistorico.pesos = [1.37, 1.21, 1.05, 1, 1, 1, 1];
  frac.pontos.br.campeao = 12.35;
  const r = (x) => Math.round(x * 10);
  // Caso que não fechava arredondando cada parte sozinha: 8,2 + (−4,0) ≠ 4,3.
  const cor = detalharAno(base, frac, 'todas', { incluirEstaduais: false }, 'Corinthians', 2009);
  assert.notEqual(r(cor.conquistas.total) + r(cor.reajuste.total), r(cor.variacao));
  const somaD = (lista) => lista.reduce((s, x) => s + Math.round(x * 10), 0);
  for (const clube of CLUBES) {
    for (let ano = 1959; ano <= 2025; ano++) {
      for (const op of [{}, { de: 2001, desde: 2001 }]) {
        const d = detalharAno(base, frac, 'todas', op, clube, ano);
        if (!d) continue;
        const v = valoresExibidos(d);
        const rot = `${clube} ${ano}`;
        assert.equal(Math.round(v.variacao * 10), Math.round(v.depois * 10) - Math.round(v.antes * 10), `${rot}: variação = depois − antes`);
        assert.equal(Math.round(v.conquistas * 10) + Math.round(v.reajuste * 10), Math.round(v.variacao * 10), `${rot}: partes`);
        assert.equal(somaD(v.itens), Math.round(v.conquistas * 10), `${rot}: itens`);
        assert.equal(somaD(v.grupos.map((g) => g.pontos)), Math.round(v.reajuste * 10), `${rot}: grupos`);
        for (const g of v.grupos) assert.equal(somaD(g.itens), Math.round(g.pontos * 10), `${rot}: subitens`);
        for (const x of [v.antes, v.depois, v.variacao, v.conquistas, v.reajuste, ...v.itens]) {
          assert.equal(Math.round(x * 10) / 10, x, `${rot}: uma casa decimal`);
        }
      }
    }
  }
  const t = texto(cor);
  const v = valoresExibidos(cor);
  assert.equal(Math.round(v.conquistas * 10) + Math.round(v.reajuste * 10), Math.round(v.variacao * 10));
  assert.match(t, /Variação \+4,3 pts/);
});
