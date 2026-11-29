// Linha do tempo: o ranking recalculado ano a ano, com a base cortada em cada ano (spec, seção 10b).
import { calcularRanking } from './calculo.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];

// Base como era no fim do ano `ano`: só linhas até ele, e `ultimoAno` = `ano` (o peso histórico usa blocoDe(ano, ano)).
function baseAte(base, ano) {
  const corte = { ...base, ultimoAno: ano };
  for (const comp of COMPETICOES) corte[comp] = base[comp].filter((l) => l.ano <= ano);
  return corte;
}

export function calcularLinhaDoTempo(base, cfg, competicao = 'todas') {
  const anos = [];
  const porAno = [];
  for (let ano = base.primeiroAno; ano <= base.ultimoAno; ano++) {
    anos.push(ano);
    porAno.push(calcularRanking(baseAte(base, ano), cfg, { competicao, modo: 'tudo', periodo: 0 }));
  }
  return { anos, porAno };
}

export function serieDoClube(linha, clube) {
  return linha.anos.map((ano, i) => {
    const l = linha.porAno[i].find((x) => x.clube === clube);
    return { ano, posicao: l.posicao, total: l.total };
  });
}
