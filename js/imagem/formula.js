// Dados do cartão "Minha fórmula" (spec, seção 8): a conta em palavras simples, um exemplo tirado do ranking da
// pessoa e os parâmetros, com o que difere da fórmula padrão marcado como alterado. Funções puras (sem DOM).
import { SELOS } from '../escudos.js';
import { rotuloBloco } from '../periodos.js';
import { rotuloEvento } from '../rotulos.js';
import { numero } from './resumo.js';
import { nomeNaImagem } from './cartao.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const POSICOES = {
  br: [['campeao', '1º'], ['vice', '2º'], ['terceiro', '3º'], ['quarto', '4º'], ['queda_b', 'Rebaix. B'], ['queda_c', 'Rebaix. C']],
  lib: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semi']],
  cb: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semi']],
  sul: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semi']],
  mun: [['campeao', 'Campeão']],
};
const SEQ_TITULOS = ['bi', 'tri', 'tetra', 'penta+'];
const SEQ_QUEDAS = ['2ª', '3ª', '4ª', '5ª+'];
const SEQUENCIA = ['', '', 'bi', 'tri', 'tetra', 'penta'];

const pts = (v) => `${numero(v)} ${Math.abs(v) === 1 ? 'pt' : 'pts'}`;
const vezes = (v) => `×${numero(v)}`;
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const item = (rotulo, valor, alterado) => ({ rotulo, valor, alterado });
// Uma linha da tabela de parâmetros: itens (rótulo + valor) ou uma nota no lugar deles.
const linha = (rotulo, itens, { nota = '', alterado = false, comp = null } = {}) => ({ rotulo, comp, itens, nota, alterado });

// Nome do passo da sequência: "tri", "penta+" nos títulos; "3ª temporada" nas quedas.
function nomeDoPasso(e) {
  if (e.tipo === 'fora' || e.tipo === 'queda_c') return `${e.passo}ª temporada`;
  return SEQUENCIA[Math.min(e.passo, 5)] + (e.passo > 5 ? '+' : '');
}

// O resultado que mais valeu para um clube da visão (o maior positivo; empate: o mais recente), ou null.
// soEstaduais: false = só as competições; true = só os estaduais (último recurso do exemplo).
export const melhorEvento = (linha, soEstaduais = false) => (linha?.eventos ?? [])
  .filter((e) => e.pontos > 0 && (e.comp === 'est') === soEstaduais)
  .reduce((m, e) => (!m || e.pontos > m.pontos || (e.pontos === m.pontos && e.ano > m.ano) ? e : m), null);

// O resultado que mais valeu para o time do coração (se houver e tiver resultado positivo na visão) ou, senão, para
// o líder, com a conta: "12 pts × peso 3 × tri ×3 = 108 pts". Sem fatores além dos pontos da colocação, só "20 pts".
// null se nenhum dos dois tiver resultado positivo.
export function exemploDaFormula(linhas, meuTime = null) {
  const doTime = meuTime ? linhas.find((l) => l.clube === meuTime) : null;
  // Competições primeiro (do time, depois do líder); estaduais só se nenhum dos dois tiver resultado nelas.
  let linha = null;
  let melhor = null;
  for (const soEstaduais of [false, true]) {
    for (const l of [doTime, linhas[0]]) {
      const m = melhorEvento(l, soEstaduais);
      if (m && !melhor) [linha, melhor] = [l, m];
    }
  }
  if (!melhor) return null;
  const melhorDoTime = linha === doTime ? melhor : null;
  const fatores = [pts(melhor.base)];
  if (melhor.peso !== 1) fatores.push(`peso ${numero(melhor.peso)}`);
  if (melhor.mult !== 1) fatores.push(`${nomeDoPasso(melhor)} ${vezes(melhor.mult)}`);
  return {
    clube: linha.clube,
    posicao: linha.posicao,
    doMeuTime: Boolean(melhorDoTime),
    comp: melhor.comp,
    ano: melhor.ano,
    tipo: melhor.tipo,
    pontos: melhor.pontos,
    resultado: `${rotuloEvento(melhor)} ${melhor.ano}`,
    conta: fatores.length > 1 ? `${fatores.join(' × ')} = ${pts(melhor.pontos)}` : fatores[0],
  };
}

// Os extras entram no total como em calcularRanking: só na história toda, com todas as competições (ou a do extra).
const extraNaVisao = (visao, id) => !visao || ((visao.modo === 'tudo' || visao.modo === 'ano') && (visao.competicao === 'todas' || visao.competicao === id));

function conta(cfg, visao) {
  const ph = cfg.pesoHistorico;
  const sq = cfg.sequencia;
  // Cada ficha leva uma explicação curta, para quem não é de matemática, dizendo onde o fator vale (alcance).
  const fatores = [{ id: 'pontos', texto: 'Pontos da colocação', detalhe: 'tabela abaixo' }];
  if (ph.ligado) {
    const recentes = ph.modo === 'competicao' ? 'por competição' : `recentes ${vezes(ph.pesos[0])}`;
    fatores.push({ id: 'peso', texto: 'Peso da época', detalhe: ph.alcance === 'tudo' ? `anos ${recentes}` : `${recentes}; títulos e rebaix.` });
  }
  if (sq.ligado) {
    const titulos = `bi ${vezes(sq.titulos[0])}, tri ${vezes(sq.titulos[1])}`;
    fatores.push({ id: 'sequencia', texto: 'Bônus por sequência',
      detalhe: sq.alcance === 'titulos_quedas' ? `${titulos} + rebaixamentos` : titulos });
  }
  const extras = [];
  if (cfg.estaduais.ligado && extraNaVisao(visao, 'est')) extras.push({ id: 'estaduais', texto: 'Estaduais', detalhe: `títulos × ${pts(cfg.estaduais.pontosPorTitulo)}${ph.ligado && ph.modo === 'competicao' ? ' × peso' : ''}` });
  if (cfg.torcida.ligado && extraNaVisao(visao, 'tor')) extras.push({ id: 'torcida', texto: 'Torcida', detalhe: '1 pt por milhão' });
  // Ligados na fórmula, mas fora do ranking compartilhado (período ou uma competição só).
  const extrasForaDoRecorte = !extras.length && (cfg.estaduais.ligado || cfg.torcida.ligado);
  const notas = [];
  if (!ph.ligado) notas.push('Todos os anos valem igual');
  if (!sq.ligado) notas.push('Títulos seguidos valem o mesmo que um título');
  return { fatores, extras, extrasForaDoRecorte, notas };
}

function parametros(cfg, padrao, base) {
  const pontos = COMPETICOES.map((k) => {
    const rotulo = SELOS[k].nome;
    const mudouChave = cfg.competicoes[k] !== padrao.competicoes[k];
    if (!cfg.competicoes[k]) return linha(rotulo, [], { nota: 'não conta', alterado: mudouChave, comp: k });
    return linha(rotulo, POSICOES[k].map(([tipo, r]) => item(r, numero(cfg.pontos[k][tipo]), cfg.pontos[k][tipo] !== padrao.pontos[k][tipo])),
      { alterado: mudouChave, comp: k });
  });

  const ph = cfg.pesoHistorico;
  const php = padrao.pesoHistorico;
  const notaAlcance = ph.alcance === 'tudo' ? 'em todas as colocações' : 'em títulos e rebaixamentos';
  let peso;
  if (!ph.ligado) peso = linha('Peso da época', [], { nota: 'desligado: todos os anos valem igual', alterado: php.ligado });
  else if (ph.modo === 'competicao') {
    // Por competição: o peso mais recente de cada uma (marcado se algum período dela mudou).
    const mudou = (k) => ph.pesosPorComp[k].some((v, i) => v !== php.pesosPorComp[k][i]);
    peso = linha('Peso da época', Object.keys(ph.pesosPorComp).map((k) => item(SELOS[k].sigla, vezes(ph.pesosPorComp[k][0]), mudou(k))), {
      nota: 'por competição (o mais recente)', alterado: true,
    });
  } else {
    peso = linha('Peso da época', ph.pesos.map((v, i) => item(rotuloBloco(i, base.ultimoAno), vezes(v), v !== php.pesos[i])), {
      nota: notaAlcance, alterado: ph.alcance !== php.alcance || !php.ligado,
    });
  }

  const sq = cfg.sequencia;
  const sqp = padrao.sequencia;
  let sequencia;
  if (!sq.ligado) sequencia = [linha('Bônus por sequência', [], { nota: 'desligado', alterado: sqp.ligado })];
  else {
    const titulos = linha('Títulos seguidos', sq.titulos.map((v, i) => item(SEQ_TITULOS[i], vezes(v), v !== sqp.titulos[i])),
      { alterado: !sqp.ligado });
    const quedas = sq.alcance === 'titulos_quedas'
      ? linha('Fora da Série A', sq.quedas.map((v, i) => item(SEQ_QUEDAS[i], vezes(v), v !== sqp.quedas[i])),
        { alterado: sq.alcance !== sqp.alcance })
      : linha('Fora da Série A', [], { nota: 'sem multiplicador', alterado: sq.alcance !== sqp.alcance });
    sequencia = [titulos, quedas];
  }

  const est = cfg.estaduais;
  const estaduais = est.ligado
    ? linha('Estaduais', [item('por título', pts(est.pontosPorTitulo), est.pontosPorTitulo !== padrao.estaduais.pontosPorTitulo)],
      { alterado: !padrao.estaduais.ligado })
    : linha('Estaduais', [], { nota: 'não conta', alterado: padrao.estaduais.ligado });

  const torcida = cfg.torcida.ligado
    ? linha('Torcida', [], { nota: '1 pt por milhão', alterado: !padrao.torcida.ligado })
    : linha('Torcida', [], { nota: 'não conta', alterado: padrao.torcida.ligado });

  return [
    { grupo: 'Pontos por colocação', linhas: pontos },
    { grupo: 'Peso e sequência', linhas: [peso, ...sequencia] },
    { grupo: 'Extras', linhas: [estaduais, torcida] },
  ];
}

// linhas: o ranking compartilhado (calcularRanking) na `visao`; padrao: configPadrao(base); meuTime: o time do coração ou null.
export function dadosDoCartaoFormula({ linhas, base, cfg, padrao, nomeCfg, meuTime = null, visao = null }) {
  const grupos = parametros(cfg, padrao, base);
  const temAlteracao = grupos.some((g) => g.linhas.some((l) => l.alterado || l.itens.some((i) => i.alterado)))
    || !igual(cfg.competicoes, padrao.competicoes);
  return {
    titulo: 'Minha fórmula',
    nome: nomeNaImagem(nomeCfg),
    conta: conta(cfg, visao),
    exemplo: exemploDaFormula(linhas, meuTime),
    parametros: grupos,
    temAlteracao,
  };
}
