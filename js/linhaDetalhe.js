// "Detalhe do ano" da linha do tempo: por que o total de um clube mudou de N−1 para N (spec, seção 10b).
// Com o peso contado a partir de cada ano (opção B), a variação tem só duas partes, que somam exatamente:
// (a) os eventos do próprio ano N, com o peso da época (bloco 0) e a sequência; e
// (b) o reajuste do peso histórico: os resultados de N−10, N−20, … mudam de bloco ao passar de N−1 para N,
// e valem a diferença entre o peso novo e o antigo (zero quando os dois blocos têm o mesmo peso).
// Torcida e estaduais de antes do 1º ano da base não têm ano: entram iguais nos dois totais e não mudam a variação.
import { calcularRanking } from './calculo.js';
import { baseAte, comExtras } from './linhaDoTempo.js';
import { normalizarIntervalo } from './periodos.js';
import { rotuloEvento } from './rotulos.js';

const chave = (e) => `${e.comp}|${e.ano}|${e.tipo}`;

// Pelos totais: quem estava à frente ou empatado e ficou atrás (passou), o contrário (passaram) e quem dividia a
// posição no ano anterior. Com todos empatados em N−1 (ex.: início de "Só dentro do período"), ninguém "passou".
function extrasSemAno(cfg, linha) {
  const comAno = linha.eventos.filter((e) => e.comp === 'est').reduce((s, e) => s + e.pontos, 0);
  const estaduais = cfg.estaduais.ligado && linha.porComp.est - comAno !== 0 ? linha.porComp.est - comAno : null;
  const torcida = cfg.torcida.ligado ? linha.porComp.tor : null;
  return estaduais === null && torcida === null ? null : { estaduais, torcida };
}

function ultrapassagens(antes, depois, clube) {
  const totalAntes = new Map(antes.map((l) => [l.clube, l.total]));
  const eu = { antes: totalAntes.get(clube), depois: depois.find((l) => l.clube === clube).total };
  const outros = depois.filter((l) => l.clube !== clube);
  const todosEmpatadosAntes = antes.every((l) => l.total === antes[0].total);
  return {
    todosEmpatadosAntes,
    empatadosAntes: todosEmpatadosAntes ? [] : antes.filter((l) => l.clube !== clube && l.total === eu.antes).map((l) => l.clube),
    passou: todosEmpatadosAntes ? [] : outros.filter((l) => totalAntes.get(l.clube) >= eu.antes && l.total < eu.depois).map((l) => l.clube),
    passaram: todosEmpatadosAntes ? [] : outros.filter((l) => totalAntes.get(l.clube) <= eu.antes && l.total > eu.depois).map((l) => l.clube),
  };
}

// Pares (evento em N−1, o mesmo evento em N) dos anos anteriores a N; cada um só muda de peso.
function reajusteDe(eventosAntes, eventosDepois, ano) {
  const fila = new Map();
  for (const e of eventosAntes) {
    if (!fila.has(chave(e))) fila.set(chave(e), []);
    fila.get(chave(e)).push(e);
  }
  const grupos = new Map();
  for (const depois of eventosDepois) {
    if (depois.ano >= ano) continue;
    const antes = fila.get(chave(depois))?.shift();
    if (!antes || antes.peso === depois.peso) continue;
    const diferenca = depois.pontos - antes.pontos;
    if (diferenca === 0) continue;
    const id = `${depois.ano}|${antes.peso}|${depois.peso}`;
    if (!grupos.has(id)) {
      grupos.set(id, { ano: depois.ano, idade: ano - depois.ano, pesoAntes: antes.peso, pesoDepois: depois.peso, pontos: 0, itens: [] });
    }
    const g = grupos.get(id);
    g.pontos += diferenca;
    g.itens.push({
      comp: depois.comp, tipo: depois.tipo, rotulo: rotuloEvento(depois), base: depois.base, mult: depois.mult, passo: depois.passo,
      pontosAntes: antes.pontos, pontosDepois: depois.pontos, diferenca,
    });
  }
  const lista = [...grupos.values()].sort((a, b) => Math.abs(b.pontos) - Math.abs(a.pontos) || b.ano - a.ano);
  for (const g of lista) g.itens.sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca));
  return { total: lista.reduce((s, g) => s + g.pontos, 0), grupos: lista };
}

// A variação de um clube de N−1 para N a partir dos eventos dele nos dois anos: (a) os resultados do próprio ano N
// (com rótulo) e (b) o reajuste do peso histórico. Usada pelo "Detalhe do ano" e pela "Evolução da pontuação".
export function decomporAno(eventosAntes, eventosDepois, ano) {
  const doAno = eventosDepois.filter((e) => e.ano === ano).map((e) => ({ ...e, rotulo: rotuloEvento(e) }));
  return {
    conquistas: { total: doAno.reduce((s, e) => s + e.pontos, 0), itens: doAno },
    reajuste: reajusteDe(eventosAntes, eventosDepois, ano),
  };
}

// Mesmos parâmetros de calcularLinhaDoTempo (competicao, opcoes) mais o clube e o ano N (dentro do período).
// O "antes" é sempre o ano N−1 com as mesmas regras (no início do período ou da base, pode não estar na linha).
export function detalharAno(base, cfg, competicao = 'todas', opcoes = {}, clube, ano) {
  const { de, ate } = normalizarIntervalo(opcoes.de, opcoes.ate, base.primeiroAno, base.ultimoAno);
  if (!base.clubes.has(clube) || !(ano >= de && ano <= ate)) return null;
  const cfgAno = comExtras(cfg, opcoes);
  const visao = { competicao, modo: 'tudo', periodo: 0, desde: opcoes.desde };
  const rAntes = calcularRanking(baseAte(base, ano - 1), cfgAno, visao);
  const rDepois = calcularRanking(baseAte(base, ano), cfgAno, visao);
  const antes = rAntes.find((l) => l.clube === clube);
  const depois = rDepois.find((l) => l.clube === clube);

  const { conquistas, reajuste } = decomporAno(antes.eventos, depois.eventos, ano);
  const primeiroDoPeriodo = ano === de;
  const comExtrasNoTotal = competicao === 'todas' && (cfgAno.estaduais.ligado || cfgAno.torcida.ligado);
  return {
    clube,
    ano,
    primeiroDoPeriodo,
    soDentroDoPeriodo: opcoes.desde !== undefined,
    antes: { posicao: antes.posicao, total: antes.total },
    depois: { posicao: depois.posicao, total: depois.total },
    variacao: depois.total - antes.total,
    ...ultrapassagens(rAntes, rDepois, clube),
    conquistas,
    reajuste,
    pesoLigado: cfgAno.pesoHistorico.ligado,
    // Só no primeiro ano mostrado: o valor fixo (sem ano) dos extras ligados (null = desligado ou zero). Dos
    // estaduais, só o bloco de antes do 1º ano da base: os outros têm ano e entram nas conquistas de cada ano.
    extras: primeiroDoPeriodo && comExtrasNoTotal ? extrasSemAno(cfgAno, depois) : null,
    ranking: { antes: rAntes.map(({ clube: c, posicao, total }) => ({ clube: c, posicao, total })),
      depois: rDepois.map(({ clube: c, posicao, total }) => ({ clube: c, posicao, total })) },
  };
}
