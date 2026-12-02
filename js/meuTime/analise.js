// Análise do time do coração (spec, seção 10c): tudo derivado do motor e da linha do tempo, com a fórmula do usuário.
import { calcularRanking } from '../calculo.js';
import { calcularLinhaDoTempo } from '../linhaDoTempo.js';
import { configPadrao, mesclarConfig } from '../config.js';
import { decadaDe, listarDecadas } from '../periodos.js';
import { rotuloEvento, rotuloConquista } from '../rotulos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const PARTES = [...COMPETICOES, 'est', 'tor'];
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
const finito = (x, padrao) => (typeof x === 'number' && Number.isFinite(x) ? x : padrao);
const unicos = (lista) => [...new Set(lista)];
const listar = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

// Trechos de anos seguidos (lista crescente sem repetição) com pelo menos `minimo` anos.
function trechos(anos, minimo) {
  const saida = [];
  let de = null;
  anos.forEach((ano, i) => {
    if (de === null) de = ano;
    if (anos[i + 1] !== ano + 1) {
      if (ano - de + 1 >= minimo) saida.push({ de, ate: ano });
      de = null;
    }
  });
  return saida;
}

// Clube logo acima (menor total maior que o do clube); se ninguém está acima, o melhor dos outros.
function alvoDe(ranking, clube) {
  const eu = ranking.find((l) => l.clube === clube);
  const acima = ranking.filter((l) => l.total > eu.total);
  return acima.length ? acima.at(-1) : ranking.find((l) => l.clube !== clube) ?? null;
}

function atualDe(ranking, clube, base, cfg) {
  const eu = ranking.find((l) => l.clube === clube);
  const acima = ranking.filter((l) => l.total > eu.total).at(-1) ?? null;
  const abaixo = ranking.find((l) => l.total < eu.total) ?? null;
  const peso = cfg.pesoHistorico.ligado ? finito(cfg.pesoHistorico.pesos[0], 1) : 1;
  const libHoje = cfg.competicoes.lib ? finito(cfg.pontos.lib.campeao, 0) * peso : 0;
  const distancia = acima ? acima.total - eu.total : 0;
  return {
    posicao: eu.posicao,
    total: eu.total,
    acima: acima && { clube: acima.clube, posicao: acima.posicao, total: acima.total, distancia },
    abaixo: abaixo && { clube: abaixo.clube, posicao: abaixo.posicao, total: abaixo.total, vantagem: eu.total - abaixo.total },
    // Arredonda o quociente (9 casas) antes do teto: um erro de ponto flutuante como 4,000000000000002 não vira 5.
    equivalentes: acima && libHoje > 0 ? { titulosLibertadores: Math.ceil(Math.round((distancia / libHoje) * 1e9) / 1e9) } : null,
  };
}

function recordesDe(serie) {
  const posicoes = serie.map((s) => s.posicao);
  const anosCom = (p) => serie.filter((s) => s.posicao === p).map((s) => s.ano);
  const melhor = Math.min(...posicoes);
  const pior = Math.max(...posicoes);
  const top3 = serie.filter((s) => s.posicao <= 3).map((s) => s.ano);
  const maior = trechos(top3, 1).reduce((m, t) => (!m || t.ate - t.de > m.ate - m.de ? t : m), null);
  return {
    melhor: { posicao: melhor, anos: anosCom(melhor) },
    pior: { posicao: pior, anos: anosCom(pior) },
    anosEm1: anosCom(1).length,
    anosTop3: top3.length,
    maiorSequenciaTop3: maior && { anos: maior.ate - maior.de + 1, de: maior.de, ate: maior.ate },
    primeiraVezTop3: top3[0] ?? null,
  };
}

// Um passo da linha do tempo: o clube antes (ano anterior) e depois (ano N). Tudo "na época" (linha do tempo,
// peso contado a partir de N): posições, totais e `eventos` do ano N (decisão do autor: o Brasileirão de 1971
// do Atlético-MG vale 12 × peso 3 = 36, como era naquele ano, e não os 12 da fórmula de hoje).
function passos(linha, clube, antesDoPrimeiro) {
  return linha.anos.map((ano, i) => {
    const antes = i > 0 ? linha.porAno[i - 1] : antesDoPrimeiro;
    const depois = linha.porAno[i];
    const eu = (r) => r.find((l) => l.clube === clube);
    const para = eu(depois);
    return { ano, antes, depois, de: eu(antes), para, eventos: para.eventos.filter((e) => e.ano === ano) };
  });
}

const somaPontos = (eventos) => eventos.reduce((s, e) => s + e.pontos, 0);
// Tudo o que pontuou no ano, para o card: [{ rotulo, pontos }], do maior para o menor (difíceis: do menor).
const pontuacoesDe = (eventos, sinal = 1) => eventos.filter((e) => e.pontos !== 0)
  .map((e) => ({ rotulo: rotuloEvento(e), pontos: e.pontos }))
  .sort((x, y) => sinal * (y.pontos - x.pontos));

// distanciaAntes/distanciaDepois: pontos "na época" (linha do tempo) entre o clube e o alvo, em N−1 e em N;
// negativa = o clube estava à frente do alvo. pontosNaEpoca: o que os resultados do ano N valiam naquele ano.
// Momento decisivo é ano com título ou vice (decisão do autor): 3º/4º lugar e semifinal nunca viram momento nem
// entram no título dele. Ordem: o que o ano valeu na época (os pontos mostrados); empate desfeito pelas posições
// ganhas e pela distância encurtada para o clube logo acima. Título que não mudou a posição também entra.
const PRINCIPAIS = ['campeao', 'vice'];
function momentosDe(lista, clube) {
  const momentos = [];
  for (const p of lista) {
    // Estaduais não fazem momento decisivo (só aparecem na lista de pontos do card).
    const principais = p.eventos.filter((e) => e.pontos > 0 && e.comp !== 'est' && PRINCIPAIS.includes(e.tipo))
      .sort((a, b) => PRINCIPAIS.indexOf(a.tipo) - PRINCIPAIS.indexOf(b.tipo));
    if (!principais.length) continue;
    const alvo = alvoDe(p.antes, clube);
    if (!alvo) continue;
    const distanciaAntes = alvo.total - p.de.total;
    const distanciaDepois = p.depois.find((l) => l.clube === alvo.clube).total - p.para.total;
    const ganho = p.de.posicao - p.para.posicao;
    const reducao = distanciaAntes - distanciaDepois;
    momentos.push({
      ano: p.ano,
      conquistas: principais.map((e) => rotuloConquista(e)),
      comps: unicos(principais.map((e) => e.comp)),
      pontosNaEpoca: somaPontos(p.eventos),
      pontuacoes: pontuacoesDe(p.eventos),
      de: p.de.posicao,
      para: p.para.posicao,
      distanciaAntes,
      distanciaDepois,
      alvo: alvo.clube,
      chave: [somaPontos(p.eventos), ganho, reducao / Math.max(Math.abs(distanciaAntes), 1)],
    });
  }
  momentos.sort((a, b) => b.chave[0] - a.chave[0] || b.chave[1] - a.chave[1] || b.chave[2] - a.chave[2] || a.ano - b.ano);
  return momentos.slice(0, 5).map(({ chave, ...m }) => m);
}

// Quedas e temporadas fora vêm antes (mais pontos perdidos primeiro); depois as maiores perdas de posição.
// `pontosNaEpoca`, posições e "ultrapassado por": tudo da linha do tempo (peso contado a partir do ano).
// No primeiro ano, perder posição para quem conquistou algo não conta (todos partiam só dos extras).
function dificeisDe(lista, clube) {
  const dificeis = [];
  lista.forEach((p, i) => {
    const perda = i > 0 ? p.para.posicao - p.de.posicao : 0;
    const pontos = somaPontos(p.eventos);
    const negativos = p.eventos.filter((e) => e.pontos < 0);
    if (perda <= 0 && pontos >= 0) return;
    const motivos = negativos.map((e) => rotuloEvento(e));
    if (perda > 0) {
      const passaram = p.depois.filter((l) => l.clube !== clube && l.total > p.para.total
        && p.antes.find((x) => x.clube === l.clube).total <= p.de.total);
      if (passaram.length) motivos.push(`Ultrapassado por ${listar(passaram.map((l) => l.clube))}`);
    }
    dificeis.push({ ano: p.ano, motivos, de: p.de.posicao, para: p.para.posicao, pontosNaEpoca: pontos,
      pontuacoes: pontuacoesDe(p.eventos, -1), perda });
  });
  dificeis.sort((a, b) => Math.min(a.pontosNaEpoca, 0) - Math.min(b.pontosNaEpoca, 0) || b.perda - a.perda || b.ano - a.ano);
  return dificeis.slice(0, 3).map(({ perda, ...d }) => d);
}

// Direto da base (vale mesmo com a competição desligada). No Brasileirão, `semis` são os anos em 3º ou 4º.
function galeriaDe(base, clube, linhaAtual, cfg) {
  const galeria = {};
  for (const comp of COMPETICOES) {
    const anos = (campos) => base[comp].filter((l) => campos.some((c) => l[c]?.includes(clube))).map((l) => l.ano).sort((a, b) => a - b);
    const titulos = anos(['campeao']);
    galeria[comp] = {
      titulos,
      vices: anos(['vice']),
      semis: anos(comp === 'br' ? ['terceiro', 'quarto'] : ['semifinal']),
      sequencias: trechos(unicos(titulos), 2),
    };
  }
  const c = base.clubes.get(clube);
  // Anos dos estaduais até o último ano da base (vazio numa base sem estaduais.csv); antes: os de antes do 1º ano.
  const anosEst = (base.est ?? []).filter((l) => l.ano <= base.ultimoAno && l.campeao.includes(clube)).map((l) => l.ano);
  galeria.estaduais = { titulos: finito(c.estaduais, 0), antes: finito(c.estaduaisAntes, 0), anos: anosEst, pontos: linhaAtual.porComp.est };
  galeria.torcida = {
    milhoes: finito(c.torcida, 0),
    pontos: linhaAtual.porComp.tor,
  };
  return galeria;
}

function composicaoDe(linhaAtual) {
  const positivos = PARTES.reduce((s, k) => s + Math.max(linhaAtual.porComp[k], 0), 0);
  return PARTES.map((comp) => {
    const pontos = linhaAtual.porComp[comp];
    return { comp, pontos, fracao: positivos > 0 && pontos > 0 ? pontos / positivos : 0 };
  });
}

function porDecadaDe(eventos, base) {
  const soma = new Map();
  for (const e of eventos) soma.set(decadaDe(e.ano), (soma.get(decadaDe(e.ano)) ?? 0) + e.pontos);
  return listarDecadas(base.primeiroAno, base.ultimoAno).reverse().map((decada) => ({ decada, pontos: soma.get(decada) ?? 0 }));
}

// Era de ouro: conta todos os anos com o mesmo peso (peso da época desligado; o resto da fórmula igual),
// para não puxar a janela para as décadas recentes. Pontos e títulos mostrados são dessa mesma contagem.
function eraDeOuroDe(base, cfg, clube) {
  const semPeso = mesclarConfig(cfg, base);
  semPeso.pesoHistorico.ligado = false;
  const eventos = calcularRanking(base, semPeso, TUDO).find((l) => l.clube === clube).eventos;
  let melhor = null;
  const ultimoInicio = Math.max(base.primeiroAno, base.ultimoAno - 9);
  for (let de = base.primeiroAno; de <= ultimoInicio; de++) {
    const ate = de + 9;
    const pontos = eventos.filter((e) => e.ano >= de && e.ano <= ate).reduce((s, e) => s + e.pontos, 0);
    if (!melhor || pontos > melhor.pontos) melhor = { de, ate, pontos };
  }
  if (!melhor || melhor.pontos <= 0) return null;
  const titulos = eventos.filter((e) => e.tipo === 'campeao' && e.comp !== 'est' && e.ano >= melhor.de && e.ano <= melhor.ate)
    .map((e) => ({ comp: e.comp, ano: e.ano }))
    .sort((a, b) => a.ano - b.ano || COMPETICOES.indexOf(a.comp) - COMPETICOES.indexOf(b.comp));
  return { ...melhor, titulos };
}

function rivalDireto(linha, clube, ranking) {
  const posicoes = linha.porAno.map((r) => new Map(r.map((l) => [l.clube, l.posicao])));
  const meuTotal = ranking.find((l) => l.clube === clube).total;
  let melhor = null;
  for (const outro of ranking) {
    if (outro.clube === clube) continue;
    let trocas = 0;
    let anosAFrente = 0;
    let anosAtras = 0;
    let ordem = 0;
    for (const p of posicoes) {
      const s = Math.sign(p.get(outro.clube) - p.get(clube));
      if (s > 0) anosAFrente++;
      if (s < 0) anosAtras++;
      if (s !== 0 && ordem !== 0 && s !== ordem) trocas++;
      if (s !== 0) ordem = s;
    }
    const gap = Math.abs(outro.total - meuTotal);
    if (!melhor || trocas > melhor.trocas || (trocas === melhor.trocas && gap < melhor.gap)) {
      melhor = { clube: outro.clube, trocas, anosAFrente, anosAtras, gap };
    }
  }
  if (!melhor || melhor.trocas === 0) return null;
  const { gap, ...direto } = melhor;
  return direto;
}

// Mini-ranking do estado: `posicao` dentro do estado (empates dividem), `posicaoGeral` no ranking.
function rivaisDoEstado(base, clube, ranking) {
  const uf = base.clubes.get(clube).estado ?? '';
  if (!uf) return null;
  const doEstado = ranking.filter((l) => base.clubes.get(l.clube).estado === uf);
  if (doEstado.length < 2) return null;
  const lista = [];
  doEstado.forEach((l, i) => {
    const posicao = i > 0 && doEstado[i - 1].total === l.total ? lista[i - 1].posicao : i + 1;
    lista.push({ clube: l.clube, posicao, posicaoGeral: l.posicao, total: l.total });
  });
  return { uf, ranking: lista };
}

// As 7 variações, sempre a partir da fórmula do usuário (cópias independentes).
function variacoes(base, cfg) {
  const variar = (ajuste) => {
    const c = mesclarConfig(cfg, base);
    ajuste(c);
    return c;
  };
  return [
    ['Sua fórmula', cfg],
    ['Fórmula do autor (padrão)', configPadrao(base)],
    ['Sem peso da época', variar((c) => { c.pesoHistorico.ligado = false; })],
    ['Sem estaduais e torcida', variar((c) => { c.estaduais.ligado = false; c.torcida.ligado = false; })],
    ['Só títulos', variar((c) => {
      for (const comp of COMPETICOES) {
        for (const tipo of ['vice', 'terceiro', 'quarto', 'semifinal']) if (tipo in c.pontos[comp]) c.pontos[comp][tipo] = 0;
      }
    })],
    ['Só nacionais', variar((c) => { c.competicoes.lib = false; c.competicoes.sul = false; c.competicoes.mun = false; })],
    ['Só internacionais', variar((c) => { c.competicoes.br = false; c.competicoes.cb = false; c.estaduais.ligado = false; })],
  ];
}

// A linha recebida só vale se terminar no último ano com os totais do ranking atual (senão é de outra fórmula).
function linhaConfere(linha, base, ranking) {
  if (!linha || linha.anos?.at(-1) !== base.ultimoAno || linha.anos[0] !== base.primeiroAno) return false;
  const ultimo = new Map(linha.porAno.at(-1).map((l) => [l.clube, l.total]));
  return ranking.every((l) => ultimo.get(l.clube) === l.total);
}

// opcoes.linha: a linha do tempo da história toda (competição 'todas', pontos acumulados), se já calculada.
// Momentos decisivos e difíceis são "na época" (linha do tempo: posições, distâncias e pontos do ano com o peso
// daquele ano); atual, galeria, composição e por década descrevem o ranking de hoje (fórmula atual); a era de ouro
// usa a fórmula atual com todos os anos valendo o mesmo peso.
export function analisarTime(base, cfg, clube, { linha } = {}) {
  const ranking = calcularRanking(base, cfg, TUDO);
  const meu = ranking.find((l) => l.clube === clube);
  if (!meu) throw new Error(`Clube "${clube}" não está na base.`);
  const lt = linhaConfere(linha, base, ranking) ? linha : calcularLinhaDoTempo(base, cfg);

  // Antes do primeiro ano: ninguém tem evento (só os extras da fórmula, se ligados).
  const vazia = { ...base, ...Object.fromEntries(COMPETICOES.map((k) => [k, []])) };
  const lista = passos(lt, clube, calcularRanking(vazia, cfg, TUDO));

  const formulas = variacoes(base, cfg).map(([nome, c], i) => {
    const r = i === 0 ? ranking : calcularRanking(base, c, TUDO);
    const l = r.find((x) => x.clube === clube);
    return { nome, posicao: l.posicao, total: l.total };
  });

  const serie = lt.anos.map((ano, i) => ({ ano, posicao: lt.porAno[i].find((l) => l.clube === clube).posicao }));
  return {
    clube,
    atual: atualDe(ranking, clube, base, cfg),
    serie, // posição na época, ano a ano (mini-gráfico)
    recordes: recordesDe(serie),
    momentos: momentosDe(lista, clube),
    dificeis: dificeisDe(lista, clube),
    galeria: galeriaDe(base, clube, meu, cfg),
    composicao: composicaoDe(meu),
    porDecada: porDecadaDe(meu.eventos, base),
    eraDeOuro: eraDeOuroDe(base, cfg, clube),
    rivais: { direto: rivalDireto(lt, clube, ranking), estado: rivaisDoEstado(base, clube, ranking) },
    formulas,
    top3EmFormulas: formulas.filter((f) => f.posicao <= 3).length,
  };
}
