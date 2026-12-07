import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase } from '../js/dados.js';
import { configPadrao, mesclarConfig } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';
import { calcularLinhaDoTempo } from '../js/linhaDoTempo.js';
import { detalharAno } from '../js/linhaDetalhe.js';
import { serieDePontos, destaquesDaEvolucao, TIPOS_QUEDA } from '../js/meuTime/evolucao.js';

const textos = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, readFileSync(new URL('./fixtures/base-2025/' + a, import.meta.url), 'utf8')]));
const base = montarBase(textos);
const cfg = configPadrao(base);
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const CLUBES = [...base.clubes.keys()];
const soma = (lista) => lista.reduce((s, e) => s + e.pontos, 0);
// Fórmula mexida: pesos que caem mais rápido, alcance "tudo", Brasileirão valendo mais e sem bônus de sequência.
const mexida = mesclarConfig({
  pesoHistorico: { pesos: [4, 3, 2, 1, 1, 1, 1], alcance: 'tudo' },
  pontos: { br: { campeao: 20, queda_b: -10 } },
  sequencia: { ligado: false },
  estaduais: { ligado: false },
}, base);

function conferirClube(c, clube, linha) {
  const serie = serieDePontos(base, c, clube, { linha });
  assert.equal(serie.length, base.ultimoAno - base.primeiroAno + 1, `${clube}: um ponto por ano`);
  const vazia = { ...base, br: [], lib: [], cb: [], sul: [], mun: [], est: [] };
  let anterior = calcularRanking(vazia, c, TUDO).find((l) => l.clube === clube).total;
  serie.forEach((p, i) => {
    const r = `${clube} ${p.ano}`;
    const naLinha = linha.porAno[i].find((l) => l.clube === clube);
    assert.equal(p.ano, linha.anos[i]);
    assert.equal(p.total, naLinha.total, `${r}: total da linha do tempo`);
    assert.equal(p.posicao, naLinha.posicao, `${r}: posição da linha do tempo`);
    assert.equal(p.antes, anterior, `${r}: antes = total do ano anterior`);
    assert.equal(p.variacao, p.total - p.antes, `${r}: variação`);
    assert.equal(p.conquistas + p.quedas + p.reajuste, p.total - p.antes, `${r}: conquistas + quedas + reajuste fecham`);
    assert.equal(p.conquistas, soma(p.eventos.filter((e) => !TIPOS_QUEDA.has(e.tipo))), `${r}: conquistas`);
    assert.equal(p.quedas, soma(p.eventos.filter((e) => TIPOS_QUEDA.has(e.tipo))), `${r}: quedas`);
    for (const e of p.eventos) assert.equal(e.ano, p.ano);
    anterior = p.total;
  });
  return serie;
}

test('a decomposição fecha para os 13 clubes em todos os anos (fórmula padrão)', () => {
  const linha = calcularLinhaDoTempo(base, cfg);
  for (const clube of CLUBES) conferirClube(cfg, clube, linha);
});

test('a decomposição fecha também com uma fórmula mexida', () => {
  const linha = calcularLinhaDoTempo(base, mexida);
  for (const clube of CLUBES) conferirClube(mexida, clube, linha);
});

test('o último ano é o total da aba Ranking e a última linha da Linha do tempo', () => {
  for (const c of [cfg, mexida]) {
    const ranking = calcularRanking(base, c, TUDO);
    const linha = calcularLinhaDoTempo(base, c);
    for (const clube of CLUBES) {
      const ultimo = serieDePontos(base, c, clube, { linha }).at(-1);
      assert.equal(ultimo.ano, base.ultimoAno);
      assert.equal(ultimo.total, ranking.find((l) => l.clube === clube).total, `${clube}: total do Ranking`);
      assert.equal(ultimo.total, linha.porAno.at(-1).find((l) => l.clube === clube).total);
    }
  }
});

test('bate com o "Detalhe do ano" (detalharAno)', () => {
  const linha = calcularLinhaDoTempo(base, cfg);
  for (const clube of ['Atlético-MG', 'Athletico', 'Cruzeiro', 'São Paulo']) {
    const serie = serieDePontos(base, cfg, clube, { linha });
    for (const ano of [1961, 1971, 1986, 1991, 2005, 2011, 2021, 2025]) {
      const p = serie.find((x) => x.ano === ano);
      const d = detalharAno(base, cfg, 'todas', {}, clube, ano);
      assert.equal(p.conquistas + p.quedas, d.conquistas.total, `${clube} ${ano}: resultados do ano`);
      assert.equal(p.reajuste, d.reajuste.total, `${clube} ${ano}: reajuste`);
      assert.equal(p.antes, d.antes.total);
      assert.equal(p.total, d.depois.total);
    }
  }
});

test('sem a linha (ou com a de outra fórmula), calcula a própria', () => {
  const certa = serieDePontos(base, mexida, 'Atlético-MG');
  const comOutra = serieDePontos(base, mexida, 'Atlético-MG', { linha: calcularLinhaDoTempo(base, cfg) });
  assert.deepEqual(comOutra, certa);
  assert.equal(certa.at(-1).total, calcularRanking(base, mexida, TUDO).find((l) => l.clube === 'Atlético-MG').total);
  assert.throws(() => serieDePontos(base, cfg, 'Clube Inexistente'), /não está na base/);
});

test('Atlético-MG: 1971 vale +36 na época, 2005 tira 36 (rebaixamento), 1991 tem reajuste −12', () => {
  const serie = serieDePontos(base, cfg, 'Atlético-MG');
  const ano = (a) => serie.find((p) => p.ano === a);
  assert.deepEqual([ano(1971).conquistas, ano(1971).quedas, ano(1971).reajuste], [36, 0, 0]);
  assert.deepEqual([ano(2005).conquistas, ano(2005).quedas, ano(2005).reajuste], [0, -36, 0]);
  assert.equal(ano(2005).eventos[0].tipo, 'queda_b');
  assert.deepEqual([ano(1991).conquistas, ano(1991).reajuste, ano(1991).variacao], [5, -12, -7], '3º no Brasileirão e o Mineiro de 1991');
  assert.equal(ano(1961).antes, 24, 'antes de 1961: os 20 estaduais de antes de 1959 e a torcida (4)');
  assert.deepEqual(ano(1971).eventos.map((e) => e.rotulo), ['Campeão Brasileiro']);
});

test('destaques do Atlético-MG: maior ganho, ano mais difícil e o saldo do peso histórico', () => {
  const serie = serieDePontos(base, cfg, 'Atlético-MG');
  const [ganho, dificil, peso] = destaquesDaEvolucao(serie, { pesoLigado: true });
  const maior = Math.max(...serie.map((p) => p.variacao));
  assert.equal(ganho.tipo, 'ganho');
  assert.equal(ganho.ano, 2021);
  assert.equal(ganho.valor, maior);
  assert.equal(ganho.valor, 60);
  assert.equal(ganho.texto, 'Maior ganho: 2021 (+60, Brasileirão + Copa do Brasil + Mineiro)');
  assert.equal(dificil.tipo, 'dificil');
  assert.equal(dificil.ano, 2005);
  assert.equal(dificil.valor, Math.min(...serie.map((p) => p.variacao)));
  assert.equal(dificil.texto, 'Ano mais difícil: 2005 (−36, rebaixamento)');
  const reajustes = serie.reduce((s, p) => s + p.reajuste, 0);
  assert.equal(peso.tipo, 'peso');
  assert.equal(peso.valor, reajustes);
  assert.equal(peso.valor, -24, '1991 −12, 2011 −12, 2012 −6, 2017 −6 e 2025 +12');
  assert.equal(peso.texto, 'O peso da época tirou 24 pts ao longo do período');
});

test('destaques respeitam a janela de anos', () => {
  const serie = serieDePontos(base, cfg, 'Atlético-MG');
  const [ganho, dificil, peso] = destaquesDaEvolucao(serie, { de: 2001, ate: 2020, pesoLigado: true });
  assert.equal(ganho.ano, 2013);
  assert.equal(ganho.texto, 'Maior ganho: 2013 (+46, Libertadores + Mineiro)');
  assert.equal(dificil.ano, 2005);
  assert.equal(peso.valor, -12 - 6 - 6, '2011, 2012 e 2017');
  // Só a década atual: Atlético-MG não perdeu pontos de 2021 a 2025, e o peso devolveu 12 (o rebaixamento de 2005).
  const [, semPerda, devolveu] = destaquesDaEvolucao(serie, { de: 2021, ate: 2025, pesoLigado: true });
  assert.equal(semPerda.tipo, 'dificil');
  assert.equal(semPerda.ano, null);
  assert.equal(semPerda.texto, 'Nenhum ano com perda de pontos no período');
  assert.equal(devolveu.texto, 'O peso da época devolveu 12 pts ao longo do período');
});

test('destaques: rebaixamento para a C, temporada fora, ganho só de reajuste e peso desligado', () => {
  const cap = serieDePontos(base, cfg, 'Athletico');
  const [ganho, dificil] = destaquesDaEvolucao(cap, { pesoLigado: true });
  assert.equal(ganho.texto, 'Maior ganho: 2001 (+37, Brasileirão + Paranaense)');
  assert.equal(dificil.ano, 1994);
  assert.equal(dificil.texto, 'Ano mais difícil: 1994 (−72, temporada fora da Série A)');
  const [soReajuste] = destaquesDaEvolucao(cap, { de: 2014, ate: 2014, pesoLigado: true });
  assert.equal(soReajuste.texto, 'Maior ganho: 2014 (+24, reajuste do peso da época)');
  const sem = configPadrao(base);
  sem.pesoHistorico.ligado = false;
  const [, , peso] = destaquesDaEvolucao(serieDePontos(base, sem, 'Atlético-MG'), { pesoLigado: false });
  assert.equal(peso.valor, 0);
  assert.equal(peso.texto, 'Peso da época desligado: os resultados antigos valem sempre o mesmo');
});

test('destaques: um ano com títulos cita só os títulos; sem título, vices e semifinais com nome curto e "e mais"', () => {
  const p = (ano, variacao, eventos) => ({ ano, variacao, conquistas: variacao, quedas: 0, reajuste: 0, eventos, total: 0, antes: 0, posicao: 1 });
  const ev = (comp, tipo, pontos) => ({ comp, tipo, pontos, ano: 2000 });
  const serie = [p(2000, 30, [ev('lib', 'vice', 10), ev('br', 'terceiro', 8), ev('cb', 'semifinal', 6), ev('sul', 'semifinal', 6)])];
  const [ganho, dificil] = destaquesDaEvolucao(serie, { pesoLigado: true });
  assert.equal(ganho.texto, 'Maior ganho: 2000 (+30, vice da Libertadores + 3º no Brasileirão + semifinal da Copa do Brasil e mais 1)');
  assert.equal(dificil.ano, null);
  const [nada] = destaquesDaEvolucao([p(2000, 0, [])], { pesoLigado: true });
  assert.equal(nada.ano, null);
  assert.equal(nada.texto, 'Nenhum ano com ganho de pontos no período');
});

// ---- Tela (funções puras de js/ui/evolucao.js) ----
import { marcasBonitas, pilhasDoAno, textoVariacao, textoResumo, geometriaEvolucao, svgEvolucao, larguraEvolucao, htmlDica, introEvolucao } from '../js/ui/evolucao.js';
import { estiloCorVisivel } from '../js/ui/cores.js';

test('marcas redondas cobrem o intervalo e passam pelo zero', () => {
  assert.deepEqual(marcasBonitas(0, 310, 4).marcas, [0, 100, 200, 300, 400]);
  assert.deepEqual(marcasBonitas(-111, 33, 4).marcas, [-150, -100, -50, 0, 50]);
  assert.deepEqual(marcasBonitas(0, 812, 4).marcas, [0, 250, 500, 750, 1000]);
  assert.deepEqual(marcasBonitas(0, 0, 4).marcas.slice(0, 2), [0, 0.25]);
  const m = marcasBonitas(-36, 59, 4);
  assert.ok(m.marcas.includes(0) && m.min <= -36 && m.max >= 59);
});

test('pilhas do ano: positivas para cima, negativas para baixo', () => {
  const s = pilhasDoAno({ conquistas: 4, reajuste: -12, quedas: 0 });
  assert.deepEqual(s.subir, [{ parte: 'conquistas', de: 0, ate: 4 }]);
  assert.deepEqual(s.descer, [{ parte: 'reajuste', de: 0, ate: -12 }]);
  const t = pilhasDoAno({ conquistas: 3, reajuste: 12, quedas: -36 });
  assert.deepEqual([t.topo, t.fundo], [15, -36]);
  assert.equal(textoVariacao({ conquistas: 4, reajuste: -12, quedas: 0 }), '+4 / −12');
  assert.equal(textoVariacao({ conquistas: 59, reajuste: 0, quedas: 0 }), '+59');
  assert.equal(textoVariacao({ conquistas: 0, reajuste: 0, quedas: 0 }), 'sem mudança');
});

test('SVG: um grupo por ano da janela, títulos acima da linha e resumo para leitor de tela', () => {
  const serie = serieDePontos(base, cfg, 'Atlético-MG');
  const janela = serie.filter((p) => p.ano >= 2021);
  const g = geometriaEvolucao({ janela, largura: larguraEvolucao(800, janela.length) });
  const svg = svgEvolucao({ janela, g, anoMarcado: 2021 });
  assert.equal(svg.match(/class="evo-ano"/g).length, 5);
  assert.match(svg, /data-ano="2021">.*evo-titulos.*evo-t-br.*evo-t-cb/);
  assert.match(svg, /class="evo-ano-marcado"[^>]*>2021</);
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.equal(larguraEvolucao(300, 65), 12 + 62 + 65 * 9, 'estreito: mais largo que a caixa');
  assert.equal(textoResumo('Atlético-MG', janela, { ano: 2021, valor: 59 }),
    'Pontuação do Atlético-MG de 2021 a 2025: de 273 a 309 pts; maior ganho em 2021, +59. Com o gráfico focado, as setas ← → escolhem o ano e Enter mostra o que mudou.');
  const dica = htmlDica(serie.find((p) => p.ano === 1991), { total: 200 }, 'Cruzeiro', 'Clique para ver o que mudou');
  assert.match(dica, /<b>1991<\/b><span>104 pts<\/span>/);
  assert.match(dica, /\+5 \/ −12 no ano <span>\(saldo −7\)<\/span>/);
  assert.match(dica, /Reajuste do peso da época<\/span><b>−12/);
  assert.match(dica, /Cruzeiro: 200 pts/);
  assert.match(introEvolucao('Atlético-MG', 'Toque'), /^A linha é o total do Atlético-MG .*pontos na época.*Toque num ano para ver o que mudou\.$/);
});

test('cor visível do clube em cada tema', () => {
  const cor = (nome) => estiloCorVisivel(base.clubes.get(nome));
  assert.equal(cor('Atlético-MG'), '--cv-claro:#111111;--cv-escuro:#FFFFFF', 'preto some no escuro: vira o branco');
  assert.equal(cor('São Paulo'), '--cv-claro:#D7141A;--cv-escuro:#FFFFFF', 'branco some no claro: vira o vermelho');
  assert.equal(cor('Cruzeiro'), '--cv-claro:#0033A0;--cv-escuro:#597AC1', 'azul escuro some no escuro: clareado');
  assert.equal(cor('São Paulo').split(';')[1], '--cv-escuro:#FFFFFF');
});

test('ajustes da revisão: texto puro no resumo, dica agrupada como as barras, extras ligados e sem resíduo de float', async () => {
  const { textoNotaExtras } = await import('../js/ui/evolucao.js');
  const { extrasDoClube } = await import('../js/meuTime/evolucao.js');
  // Resumo e introdução vão por setAttribute/textContent: sem entidades HTML.
  assert.match(textoResumo('A & B', [{ ano: 2000, total: 1 }], { ano: null }), /^Pontuação do A & B de 2000/);
  assert.match(introEvolucao('A & B'), /total do A & B no fim/);
  // Uma queda com pontos positivos (fórmula do leitor) fica com as quedas, como na barra vermelha.
  const p = { ano: 2000, total: 10, antes: 0, variacao: 10, conquistas: 0, quedas: 10, reajuste: 0, posicao: 1,
    eventos: [{ comp: 'br', tipo: 'queda_b', pontos: 10, rotulo: 'Rebaixamento para a Série B', ano: 2000 }] };
  assert.match(htmlDica(p, null, null, ''), /evo-q-quedas/);
  assert.doesNotMatch(htmlDica(p, null, null, ''), /evo-q-conquistas/);
  // Resíduos de ponto flutuante não viram "+0" nem uma linha de reajuste zerada.
  const r = { ...p, quedas: 0, conquistas: 5, reajuste: 1e-15, variacao: 5 + 1e-15, eventos: [] };
  assert.equal(textoVariacao(r), '+5');
  assert.doesNotMatch(htmlDica(r, null, null, ''), /Reajuste/);
  // Nota dos extras: só os que estão ligados.
  assert.deepEqual(extrasDoClube(base, cfg, 'Atlético-MG'), { estaduais: 20, torcida: 4 });
  const soEstaduais = configPadrao(base);
  soEstaduais.torcida.ligado = false;
  assert.deepEqual(extrasDoClube(base, soEstaduais, 'Atlético-MG'), { estaduais: 20, torcida: null });
  assert.equal(textoNotaExtras({ estaduais: 20, torcida: 5 }, 1959), 'Estaduais de antes de 1959 (20 pts) e torcida (5 pts) não têm ano: já entram no total desde 1959.');
  assert.equal(textoNotaExtras({ estaduais: 20, torcida: null }, 1959), 'Estaduais de antes de 1959 (20 pts) não têm ano: já entram no total desde 1959.');
  assert.equal(textoNotaExtras({ estaduais: null, torcida: 5 }, 1961), 'Torcida (5 pts) não tem ano: já entra no total desde 1961.');
  assert.equal(textoNotaExtras({ estaduais: null, torcida: null }, 1961), '');
});
