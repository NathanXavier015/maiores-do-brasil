// Textos da imagem de compartilhar: o que a fórmula tem de diferente do padrão, chaves ligadas, endereço e recorte.
import { SELOS } from '../escudos.js';
import { rotuloBloco, rotuloDecada } from '../periodos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
// "do Brasileirão", "da Libertadores"...
const DA = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial' };
const POSICOES = {
  br: [['campeao', 'Campeão'], ['vice', 'Vice'], ['terceiro', '3º'], ['quarto', '4º'], ['queda_b', null], ['queda_c', null]],
  lib: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  cb: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  sul: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  mun: [['campeao', 'Campeão']],
};
const COMO_FALA = { campeao: { br: 'Campeão Brasileiro', mun: 'Campeão Mundial' }, vice: { br: 'Vice-campeão Brasileiro' } };
const QUEDAS = { queda_b: 'Rebaixamento para a Série B', queda_c: 'Rebaixamento para a Série C' };

// Até uma casa decimal, formato brasileiro, com sinal de menos tipográfico; nunca "−0".
export function numero(v) {
  const r = Math.round(v * 10) / 10;
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { maximumFractionDigits: 1 }).replace('-', '−');
}
const pts = (v) => `${numero(v)} ${Math.abs(v) === 1 ? 'pt' : 'pts'}`;
const mults = (lista) => lista.map((m) => `×${numero(m)}`).join(', ');
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Diferenças da fórmula em relação ao padrão, em português curto, numa ordem fixa por tipo de regra:
// competições desligadas, pontos por colocação, peso da época, bônus por sequência, estaduais e torcida.
export function diferencasFormula(cfg, padrao, base) {
  const linhas = [];
  for (const k of COMPETICOES) if (!cfg.competicoes[k]) linhas.push(`${SELOS[k].nome} não conta`);

  for (const k of COMPETICOES) {
    if (!cfg.competicoes[k]) continue;
    for (const [tipo, rotulo] of POSICOES[k]) {
      const v = cfg.pontos[k][tipo];
      const p = padrao.pontos[k][tipo];
      if (v === p) continue;
      const nome = COMO_FALA[tipo]?.[k] ?? (rotulo ? `${rotulo} ${DA[k]}` : QUEDAS[tipo]);
      linhas.push(`${nome}: ${pts(v)} (padrão ${numero(p)})`);
    }
  }

  const ph = cfg.pesoHistorico;
  if (!ph.ligado) linhas.push('Peso da época desligado');
  else {
    if (ph.alcance !== padrao.pesoHistorico.alcance) {
      linhas.push(ph.alcance === 'tudo' ? 'Peso da época em todas as colocações' : 'Peso da época só em títulos e rebaixamentos');
    }
    if (ph.modo === 'competicao') {
      // Por competição: o que mudou em relação aos pesos padrão de cada uma (os estaduais começam em 1).
      const php = padrao.pesoHistorico.pesosPorComp;
      const mudados = Object.keys(php).flatMap((k) => php[k].map((p, i) => ({ k, i, v: ph.pesosPorComp[k][i], p })).filter((x) => x.v !== x.p));
      if (mudados.length === 1) {
        const { k, i, v, p } = mudados[0];
        linhas.push(`Peso da época por competição; ${SELOS[k].nome}, ${rotuloBloco(i, base.ultimoAno)}: ${numero(v)} (padrão ${numero(p)})`);
      } else linhas.push(mudados.length ? `Peso da época por competição, alterado em ${mudados.length} períodos` : 'Peso da época por competição');
    } else {
      const mudados = ph.pesos.map((v, i) => i).filter((i) => ph.pesos[i] !== padrao.pesoHistorico.pesos[i]);
      if (mudados.length === 1) {
        const i = mudados[0];
        linhas.push(`Peso de ${rotuloBloco(i, base.ultimoAno)}: ${numero(ph.pesos[i])} (padrão ${numero(padrao.pesoHistorico.pesos[i])})`);
      } else if (mudados.length > 1) linhas.push(`Peso da época alterado em ${mudados.length} períodos`);
    }
  }

  const sq = cfg.sequencia;
  const sqp = padrao.sequencia;
  if (!sq.ligado) linhas.push('Bônus por sequência desligado');
  else {
    if (sq.alcance !== sqp.alcance) linhas.push(sq.alcance === 'titulos' ? 'Bônus por sequência só nos títulos' : 'Bônus por sequência também nos rebaixamentos');
    if (!igual(sq.titulos, sqp.titulos)) linhas.push(`Bi, tri, tetra e penta: ${mults(sq.titulos)} (padrão ${mults(sqp.titulos)})`);
    if (sq.alcance === 'titulos_quedas' && !igual(sq.quedas, sqp.quedas)) {
      linhas.push(`Temporadas seguidas fora da Série A: ${mults(sq.quedas)} (padrão ${mults(sqp.quedas)})`);
    }
  }

  if (!cfg.estaduais.ligado) linhas.push('Estaduais não contam');
  else if (cfg.estaduais.pontosPorTitulo !== padrao.estaduais.pontosPorTitulo) {
    linhas.push(`Título estadual: ${pts(cfg.estaduais.pontosPorTitulo)} (padrão ${numero(padrao.estaduais.pontosPorTitulo)})`);
  }

  if (!cfg.torcida.ligado) linhas.push('Torcida não conta');
  return linhas;
}

// Linhas que cabem na imagem: até `max`; se houver mais, as primeiras e "+N outras alterações" no lugar da última.
export function linhasDoResumo(difs, max = 3) {
  if (difs.length <= max) return difs.slice();
  return [...difs.slice(0, max - 1), `+${difs.length - max + 1} outras alterações`];
}

// Aviso de quem abre o link de um amigo: até `max` diferenças e "+N outras alterações" para o resto.
export function resumoDoAmigo(difs, max = 3) {
  const resto = difs.length - max;
  return {
    linhas: difs.slice(0, max),
    mais: resto <= 0 ? '' : `+${resto} ${resto === 1 ? 'outra alteração' : 'outras alterações'}`,
  };
}

export function resumoChaves(cfg) {
  return {
    peso: cfg.pesoHistorico.ligado,
    sequencia: cfg.sequencia.ligado,
    estaduais: cfg.estaduais.ligado,
    torcida: cfg.torcida.ligado,
  };
}

// "https://x.github.io/site/index.html#f=..." → "x.github.io/site".
export function enderecoDoSite(link) {
  try {
    const u = new URL(link);
    return (u.host + u.pathname).replace(/index\.html$/, '').replace(/\/+$/, '');
  } catch {
    return '';
  }
}

// "Libertadores · 2016–2025", "Todas as competições · fim de 1985"; vazio na visão padrão (todas as competições,
// toda a história). comparadoA: ano com que as setas comparam (null = a fórmula do autor).
export function contextoDaVisao(visao, base, comparadoA = null) {
  const setas = comparadoA ? `setas: desde ${comparadoA}` : '';
  if (visao.competicao === 'todas' && visao.modo === 'tudo') return setas;
  const comp = visao.competicao === 'todas' ? 'Todas as competições' : SELOS[visao.competicao].nome;
  let periodo = 'toda a história';
  if (visao.modo === 'blocos') periodo = rotuloBloco(visao.periodo, base.ultimoAno);
  else if (visao.modo === 'decadas') periodo = rotuloDecada(visao.periodo);
  else if (visao.modo === 'ano') periodo = `fim de ${visao.periodo}`;
  return [comp, periodo, setas].filter(Boolean).join(' · ');
}
