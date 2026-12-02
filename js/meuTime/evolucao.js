// "Evolução da pontuação" do time do coração (spec, seção 10c): o total do clube ao fim de cada ano pela regra da
// Linha do tempo (pontos acumulados, peso contado a partir de cada ano: "pontos na época"), todas as competições e
// os extras como na fórmula. A variação de cada ano se decompõe como no "Detalhe do ano" (decomporAno), com os
// resultados do ano separados em conquistas e quedas: conquistas + quedas + reajuste = total(N) − total(N−1).
import { calcularRanking } from '../calculo.js';
import { calcularLinhaDoTempo } from '../linhaDoTempo.js';
import { decomporAno } from '../linhaDetalhe.js';
import { formatarPontos } from '../ui/tabela.js';
import { nomeEstadual } from '../rotulos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const TUDO = { competicao: 'todas', modo: 'tudo', periodo: 0 };
// Rebaixamentos e temporadas fora da Série A (a parte vermelha das barras).
export const TIPOS_QUEDA = new Set(['queda_b', 'queda_c', 'fora']);

// A linha recebida só vale se for a da história toda com esta fórmula (último ano igual ao ranking atual).
function linhaConfere(linha, base, ranking) {
  if (!linha || linha.anos?.[0] !== base.primeiroAno || linha.anos.at(-1) !== base.ultimoAno) return false;
  const ultimo = new Map(linha.porAno.at(-1).map((l) => [l.clube, l.total]));
  return ranking.every((l) => ultimo.get(l.clube) === l.total);
}

const somaPontos = (eventos) => eventos.reduce((s, e) => s + e.pontos, 0);

// Um item por ano da base: { ano, total, antes, variacao, posicao, conquistas, quedas, reajuste, eventos, grupos }.
// eventos: os resultados do ano (com rótulo), na ordem do motor; grupos: os do reajuste (como no "Detalhe do ano").
// opcoes.linha: a linha do tempo da história toda (competição 'todas', opções padrão), se já calculada.
export function serieDePontos(base, cfg, clube, { linha } = {}) {
  if (!base.clubes.has(clube)) throw new Error(`Clube "${clube}" não está na base.`);
  const lt = linhaConfere(linha, base, calcularRanking(base, cfg, TUDO)) ? linha : calcularLinhaDoTempo(base, cfg);
  // Antes do primeiro ano: ninguém tem evento (só os extras da fórmula, se ligados).
  const vazia = { ...base, ...Object.fromEntries([...COMPETICOES, 'est'].map((k) => [k, []])) };
  let antes = calcularRanking(vazia, cfg, TUDO).find((l) => l.clube === clube);
  return lt.anos.map((ano, i) => {
    const depois = lt.porAno[i].find((l) => l.clube === clube);
    const { conquistas, reajuste } = decomporAno(antes.eventos, depois.eventos, ano);
    const eventos = conquistas.itens;
    const p = {
      ano,
      total: depois.total,
      antes: antes.total,
      variacao: depois.total - antes.total,
      posicao: depois.posicao,
      conquistas: somaPontos(eventos.filter((e) => !TIPOS_QUEDA.has(e.tipo))),
      quedas: somaPontos(eventos.filter((e) => TIPOS_QUEDA.has(e.tipo))),
      reajuste: reajuste.total,
      eventos,
      grupos: reajuste.grupos,
    };
    antes = depois;
    return p;
  });
}

// Pontos fixos dos extras ligados na fórmula (sem ano: os estaduais antes do 1º ano da base e a torcida); null = desligado.
export function extrasDoClube(base, cfg, clube) {
  const vazia = { ...base, ...Object.fromEntries([...COMPETICOES, 'est'].map((k) => [k, []])) };
  const l = calcularRanking(vazia, cfg, TUDO).find((x) => x.clube === clube);
  return { estaduais: cfg.estaduais.ligado ? l.porComp.est : null, torcida: cfg.torcida.ligado ? l.porComp.tor : null };
}

const pts = (v) => formatarPontos(v).replace(/^-/, '−');
const comSinal = (v) => (v > 0 ? `+${pts(v)}` : pts(v));
const NOME = { br: 'Brasileirão', lib: 'Libertadores', cb: 'Copa do Brasil', sul: 'Sul-Americana', mun: 'Mundial' };
const DA = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial' };
const NO = { br: 'no Brasileirão', lib: 'na Libertadores', cb: 'na Copa do Brasil', sul: 'na Sul-Americana', mun: 'no Mundial' };
const CURTO = {
  campeao: (c) => NOME[c],
  vice: (c) => (c === 'br' ? 'vice-campeão brasileiro' : `vice ${DA[c]}`),
  terceiro: (c) => `3º ${NO[c]}`,
  quarto: (c) => `4º ${NO[c]}`,
  semifinal: (c) => `semifinal ${DA[c]}`,
  queda_b: () => 'rebaixamento',
  queda_c: () => 'rebaixamento para a Série C',
  fora: () => 'temporada fora da Série A',
};
// Nome curto de um resultado, para as frases ("Brasileirão", "vice da Libertadores", "rebaixamento").
export const nomeCurto = (e) => (e.comp === 'est' ? nomeEstadual(e.estado) : CURTO[e.tipo](e.comp));
const MAX_ITENS = 3;
const juntar = (nomes) => {
  const unicos = [...new Set(nomes)];
  const mostrados = unicos.slice(0, MAX_ITENS).join(' + ');
  return unicos.length > MAX_ITENS ? `${mostrados} e mais ${unicos.length - MAX_ITENS}` : mostrados;
};
// Os resultados de um ano com o sinal pedido, do que mais pesou para o que menos (empate: a ordem do motor).
const doSinal = (eventos, sinal) => eventos.map((e, i) => ({ e, i })).filter(({ e }) => Math.sign(e.pontos) === sinal)
  .sort((a, b) => Math.abs(b.e.pontos) - Math.abs(a.e.pontos) || a.i - b.i).map(({ e }) => e);

// Por que o ano subiu (sinal 1) ou desceu (−1): os resultados daquele sinal e, se for o caso, o reajuste.
// Num ano com título, só os títulos ("Brasileirão + Copa do Brasil"); o resto fica para o "Detalhe do ano".
function motivo(p, sinal) {
  const doAno = doSinal(p.eventos, sinal);
  const titulos = doAno.filter((e) => e.tipo === 'campeao');
  const nomes = (sinal > 0 && titulos.length ? titulos : doAno).map(nomeCurto);
  if (Math.sign(p.reajuste) === sinal) nomes.push('reajuste do peso da época');
  return juntar(nomes);
}

// Até 3 frases sobre os anos de..ate (padrão: a série inteira): o maior ganho, o ano mais difícil e o saldo do peso
// da época. Cada uma: { tipo: 'ganho' | 'dificil' | 'peso', ano (null se não houver), valor, texto }.
// Empates: o ano mais recente.
export function destaquesDaEvolucao(serie, { de = -Infinity, ate = Infinity, pesoLigado = true } = {}) {
  const janela = serie.filter((p) => p.ano >= de && p.ano <= ate);
  const extremo = (melhor) => janela.reduce((m, p) => (!m || melhor(p.variacao, m.variacao) || p.variacao === m.variacao ? p : m), null);
  const max = extremo((a, b) => a > b);
  const min = extremo((a, b) => a < b);
  const ganho = max && max.variacao > 0
    ? { tipo: 'ganho', ano: max.ano, valor: max.variacao, texto: `Maior ganho: ${max.ano} (${comSinal(max.variacao)}, ${motivo(max, 1)})` }
    : { tipo: 'ganho', ano: null, valor: 0, texto: 'Nenhum ano com ganho de pontos no período' };
  const dificil = min && min.variacao < 0
    ? { tipo: 'dificil', ano: min.ano, valor: min.variacao, texto: `Ano mais difícil: ${min.ano} (${comSinal(min.variacao)}, ${motivo(min, -1)})` }
    : { tipo: 'dificil', ano: null, valor: 0, texto: 'Nenhum ano com perda de pontos no período' };
  const total = janela.reduce((s, p) => s + p.reajuste, 0);
  let texto;
  if (!pesoLigado) texto = 'Peso da época desligado: os resultados antigos valem sempre o mesmo';
  else if (total < 0) texto = `O peso da época tirou ${pts(-total)} pts ao longo do período`;
  else if (total > 0) texto = `O peso da época devolveu ${pts(total)} pts ao longo do período`;
  else texto = 'O peso da época não mudou o total ao longo do período';
  return [ganho, dificil, { tipo: 'peso', ano: null, valor: total, texto }];
}
