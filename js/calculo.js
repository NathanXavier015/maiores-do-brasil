// Motor de cálculo: transforma Base + Config em eventos pontuados e em ranking (spec, seção 5 e 7).
import { blocoDe, decadaDe } from './periodos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const POSICOES = {
  br: ['campeao', 'vice', 'terceiro', 'quarto'],
  lib: ['campeao', 'vice', 'semifinal'],
  cb: ['campeao', 'vice', 'semifinal'],
  sul: ['campeao', 'vice', 'semifinal'],
  mun: ['campeao'],
};
// Tipos que recebem peso histórico quando o alcance é "titulos_quedas".
const TIPOS_TITULO_E_QUEDA = new Set(['campeao', 'queda_b', 'queda_c', 'fora']);
const OUTRAS = new Set(['terceiro', 'quarto', 'semifinal']);

const finito = (x, padrao) => (typeof x === 'number' && Number.isFinite(x) ? x : padrao);
// Passo 2 usa lista[0]; o último número vale para esse passo e os seguintes (títulos: penta ou mais; quedas: 5ª ou mais).
const multDeSequencia = (lista, passo) => (passo < 2 ? 1 : finito(lista[Math.min(passo - 2, lista.length - 1)], 1));

// Para cada clube e ano, o tamanho da sequência de títulos na competição (anos civis consecutivos).
function passosDeTitulo(linhas) {
  const campeoes = new Map();
  for (const l of linhas) {
    if (!campeoes.has(l.ano)) campeoes.set(l.ano, new Set());
    for (const c of l.campeao) campeoes.get(l.ano).add(c);
  }
  const memo = new Map();
  const passo = (clube, ano) => {
    const chave = `${clube}|${ano}`;
    if (memo.has(chave)) return memo.get(chave);
    let n = 0;
    if (campeoes.get(ano)?.has(clube)) n = 1 + (campeoes.has(ano - 1) ? passo(clube, ano - 1) : 0);
    memo.set(chave, n);
    return n;
  };
  return passo;
}

// Passo de cada clube nas temporadas de queda/fora da Série A (independe de o multiplicador estar ligado).
function passosDeQueda(linhas) {
  const passos = new Map();
  for (const l of [...linhas].sort((a, b) => a.ano - b.ano)) {
    for (const c of l.quedaB) passos.set(`${c}|${l.ano}`, 1);
    for (const c of [...l.fora, ...l.quedaC]) passos.set(`${c}|${l.ano}`, 1 + (passos.get(`${c}|${l.ano - 1}`) ?? 0));
  }
  return (clube, ano) => passos.get(`${clube}|${ano}`) ?? 1;
}

// opcoes.desde (linha do tempo, "só dentro do período"): sequências de títulos recomeçam nesse ano
// (o título de `desde` é o 1º da sequência); sequências de quedas seguem a história real.
export function gerarEventos(base, cfg, opcoes = {}) {
  const inicio = opcoes.desde ?? -Infinity;
  const eventos = [];
  const seq = cfg.sequencia;
  const seqTitulos = seq.ligado;
  const seqQuedas = seq.ligado && seq.alcance === 'titulos_quedas';
  const peso = cfg.pesoHistorico;
  // Pesos de cada competição: os gerais ou, no modo "por competição", os dela.
  const pesosDe = (comp) => (peso.modo === 'competicao' ? peso.pesosPorComp?.[comp] ?? peso.pesos : peso.pesos);

  for (const comp of COMPETICOES) {
    if (!cfg.competicoes[comp]) continue;
    const linhas = base[comp];
    const pontos = cfg.pontos[comp];
    const passoTitulo = passosDeTitulo(linhas);
    const passoQueda = comp === 'br' ? passosDeQueda(linhas) : null;

    // Edição: ordem da linha entre as do mesmo ano (0 na maioria; 1 no Robertão de 1967 e 1968, no Brasileirão).
    const vistas = new Map();
    let edicao = 0;
    const empilhar = (clube, ano, tipo, valorBase, passo, mult) => {
      if (!base.clubes.has(clube)) return;
      const noAlcance = peso.alcance === 'tudo' || TIPOS_TITULO_E_QUEDA.has(tipo);
      const p = peso.ligado && noAlcance ? finito(pesosDe(comp)[blocoDe(ano, base.ultimoAno)], 1) : 1;
      const b = finito(valorBase, 0);
      eventos.push({ clube, comp, ano, tipo, base: b, peso: p, mult, passo, pontos: b * p * mult, edicao });
    };

    for (const l of linhas) {
      edicao = vistas.get(l.ano) ?? 0;
      vistas.set(l.ano, edicao + 1);
      for (const tipo of POSICOES[comp]) {
        for (const clube of l[tipo]) {
          const titulo = tipo === 'campeao';
          const passo = titulo ? Math.min(passoTitulo(clube, l.ano), l.ano - inicio + 1) : 1;
          const mult = titulo && seqTitulos ? multDeSequencia(seq.titulos, passo) : 1;
          empilhar(clube, l.ano, tipo, pontos[tipo], passo, mult);
        }
      }
      if (comp === 'br') {
        for (const clube of l.quedaB) empilhar(clube, l.ano, 'queda_b', pontos.queda_b, 1, 1);
        // Toda temporada fora da Série A custa a queda para a B; o multiplicador só vale com a sequência de quedas.
        for (const clube of l.fora) {
          const passo = passoQueda(clube, l.ano);
          empilhar(clube, l.ano, 'fora', pontos.queda_b, passo, seqQuedas ? multDeSequencia(seq.quedas, passo) : 1);
        }
        for (const clube of l.quedaC) {
          const passo = passoQueda(clube, l.ano);
          empilhar(clube, l.ano, 'queda_c', pontos.queda_c, passo, seqQuedas ? multDeSequencia(seq.quedas, passo) : 1);
        }
      }
    }
  }
  // Estaduais de primeiroAno a ultimoAno: um evento por título, no ano da conquista, com os pontos por título, sem
  // bônus por sequência e sem peso da época, a não ser no peso por competição, que tem pesos próprios para eles
  // (decisões do autor). Os de antes de primeiroAno são o bloco sem ano (calcularRanking, peso 1); os depois de
  // ultimoAno ainda não contam.
  if (cfg.estaduais.ligado) {
    const valor = finito(cfg.estaduais.pontosPorTitulo, 0);
    const vistas = new Map();
    for (const l of base.est ?? []) {
      const edicao = vistas.get(l.ano) ?? 0;
      vistas.set(l.ano, edicao + 1);
      if (l.ano < base.primeiroAno || l.ano > base.ultimoAno) continue;
      for (const clube of l.campeao) {
        if (!base.clubes.has(clube)) continue;
        const p = peso.ligado && peso.modo === 'competicao' ? finito(pesosDe('est')[blocoDe(l.ano, base.ultimoAno)], 1) : 1;
        eventos.push({ clube, comp: 'est', ano: l.ano, tipo: 'campeao', base: valor, peso: p, mult: 1, passo: 1, pontos: valor * p, edicao,
          estado: base.clubes.get(clube).estado });
      }
    }
  }
  return eventos;
}

// Base como era no fim do ano `ano`: só linhas até ele, e `ultimoAno` = `ano` (o peso histórico usa blocoDe(ano, ano)).
export function baseAte(base, ano) {
  const corte = { ...base, ultimoAno: ano };
  for (const comp of [...COMPETICOES, 'est']) corte[comp] = (base[comp] ?? []).filter((l) => l.ano <= ano);
  return corte;
}

// Ranking de uma visão da aba Ranking. Modo "ano": a classificação ao fim do ano `periodo` (toda a história até
// ele, com o peso da época contado a partir dele, como na linha do tempo); os outros modos, calcularRanking.
export function rankingDaVisao(base, cfg, visao) {
  if (visao.modo !== 'ano') return calcularRanking(base, cfg, visao);
  return calcularRanking(baseAte(base, visao.periodo), cfg, { competicao: visao.competicao, modo: 'tudo', periodo: 0 });
}

function noPeriodo(ano, visao, ultimoAno) {
  if (visao.modo === 'blocos') return blocoDe(ano, ultimoAno) === visao.periodo;
  if (visao.modo === 'decadas') return decadaDe(ano) === visao.periodo;
  return true;
}

// `visao.desde` (opcional, usado pela linha do tempo): só conta eventos a partir desse ano.
export function calcularRanking(base, cfg, visao) {
  const desde = visao.desde ?? -Infinity;
  const eventos = gerarEventos(base, cfg, { desde: visao.desde }).filter(
    (e) => (visao.competicao === 'todas' || visao.competicao === e.comp) && noPeriodo(e.ano, visao, base.ultimoAno) && e.ano >= desde,
  );
  const porClube = new Map();
  for (const e of eventos) {
    if (!porClube.has(e.clube)) porClube.set(e.clube, []);
    porClube.get(e.clube).push(e);
  }
  const extras = visao.modo === 'tudo';
  const quer = (extra) => extras && (visao.competicao === 'todas' || visao.competicao === extra);

  const linhas = [...base.clubes.values()].map((c) => {
    const evs = porClube.get(c.nome) ?? [];
    const porComp = { br: 0, lib: 0, cb: 0, sul: 0, mun: 0, est: 0, tor: 0 };
    const contagem = { titulos: 0, vices: 0, outras: 0 };
    for (const e of evs) {
      porComp[e.comp] += e.pontos;
      if (e.comp === 'est') continue; // estaduais não entram na contagem de títulos, vices e outras colocações
      if (e.tipo === 'campeao') contagem.titulos++;
      else if (e.tipo === 'vice') contagem.vices++;
      else if (OUTRAS.has(e.tipo)) contagem.outras++;
    }
    // Bloco sem ano dos estaduais (títulos antes do 1º ano da base): só na história toda; no "só dentro do período",
    // só quando o período começa no 1º ano da base (aí ele é igual à contagem acumulada).
    if (cfg.estaduais.ligado && quer('est') && (visao.desde == null || visao.desde <= base.primeiroAno)) {
      porComp.est += finito(c.estaduaisAntes, 0) * finito(cfg.estaduais.pontosPorTitulo, 0);
    }
    if (cfg.torcida.ligado && quer('tor')) porComp.tor = finito(c.torcida, 0); // 1 ponto por milhão de torcedores
    const total = Object.values(porComp).reduce((a, b) => a + b, 0);
    return { clube: c.nome, posicao: 0, total, porComp, contagem, eventos: evs };
  });

  linhas.sort((a, b) => b.total - a.total || a.clube.localeCompare(b.clube, 'pt-BR'));
  linhas.forEach((l, i) => {
    l.posicao = i > 0 && linhas[i - 1].total === l.total ? linhas[i - 1].posicao : i + 1;
  });
  return linhas;
}
