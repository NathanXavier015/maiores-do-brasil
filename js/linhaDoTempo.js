// Linha do tempo: o ranking recalculado ano a ano, com a base cortada em cada ano (spec, seção 10b).
import { calcularRanking } from './calculo.js';
import { normalizarIntervalo } from './periodos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];

// Base como era no fim do ano `ano`: só linhas até ele, e `ultimoAno` = `ano` (o peso histórico usa blocoDe(ano, ano)).
export function baseAte(base, ano) {
  const corte = { ...base, ultimoAno: ano };
  for (const comp of [...COMPETICOES, 'est']) corte[comp] = (base[comp] ?? []).filter((l) => l.ano <= ano);
  return corte;
}

// Estaduais e torcida ligados/desligados só para a linha do tempo (a fórmula original não muda).
export function comExtras(cfg, { incluirEstaduais, incluirTorcida }) {
  const c = { ...cfg };
  if (typeof incluirEstaduais === 'boolean') c.estaduais = { ...cfg.estaduais, ligado: incluirEstaduais };
  if (typeof incluirTorcida === 'boolean') c.torcida = { ...cfg.torcida, ligado: incluirTorcida };
  return c;
}

// opcoes: { de, ate } anos mostrados (padrão: a base inteira; invertidos são trocados);
// desde: só conta eventos a partir desse ano ("só dentro do período"; padrão: todos);
// incluirEstaduais, incluirTorcida: true/false sobrepõem a fórmula (padrão: o que a fórmula diz).
// Em qualquer caso o peso histórico de cada ano N usa blocos contados a partir de N.
export function calcularLinhaDoTempo(base, cfg, competicao = 'todas', opcoes = {}) {
  const { de, ate } = normalizarIntervalo(opcoes.de, opcoes.ate, base.primeiroAno, base.ultimoAno);
  const cfgAno = comExtras(cfg, opcoes);
  const visao = { competicao, modo: 'tudo', periodo: 0, desde: opcoes.desde };
  const anos = [];
  const porAno = [];
  for (let ano = de; ano <= ate; ano++) {
    anos.push(ano);
    porAno.push(calcularRanking(baseAte(base, ano), cfgAno, visao));
  }
  return { anos, porAno };
}

export function serieDoClube(linha, clube) {
  return linha.anos.map((ano, i) => {
    const l = linha.porAno[i].find((x) => x.clube === clube);
    return { ano, posicao: l.posicao, total: l.total };
  });
}
