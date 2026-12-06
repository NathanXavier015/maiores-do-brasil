// Endereço da página (hash): a aba aberta (#ranking, #linha-do-tempo, #meu-time) e o link de compartilhar
// (#f=<fórmula>, e desde a versão 2 também &visao=<competição.modo.período> e &aba=<aba>).
// Links antigos (só #f=) continuam valendo: sem visão nem aba, abrem a história completa no Ranking.
import { numeroDeBlocos, listarDecadas } from './periodos.js';

export const VERSAO_LINK = 2;

// Aba do estado -> nome no endereço (e de volta). "linha" também é aceito no link, por ser o nome curto.
const NOME_DA_ABA = { ranking: 'ranking', linha: 'linha-do-tempo', 'meu-time': 'meu-time' };
const ABA_DO_NOME = { ranking: 'ranking', 'linha-do-tempo': 'linha', linha: 'linha', 'meu-time': 'meu-time' };
const abaDe = (nome) => (Object.hasOwn(ABA_DO_NOME, nome) ? ABA_DO_NOME[nome] : null);

const COMPETICOES = ['todas', 'br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor'];
const SEM_ANO = new Set(['tor']); // estaduais têm ano: valem nos períodos
const MODOS = ['tudo', 'ano', 'blocos', 'decadas'];
const ehPadrao = (v) => v.competicao === 'todas' && v.modo === 'tudo';

const NADA = Object.freeze({ formula: null, visao: null, aba: null, versao: 0 });

// "#f=abc&v=2&visao=lib.decadas.2021&aba=linha-do-tempo" -> { formula, visao (texto cru), aba, versao }.
// "#linha-do-tempo" -> { aba: 'linha' }. Hash vazio ou desconhecido (ex.: #como-funciona) -> tudo null.
export function lerHash(hash) {
  const h = String(hash ?? '').replace(/^#/, '');
  if (!h.startsWith('f=')) {
    const aba = abaDe(h);
    return aba ? { ...NADA, aba } : { ...NADA };
  }
  const [primeiro, ...resto] = h.split('&');
  const params = new Map(resto.map((p) => {
    const i = p.indexOf('=');
    return i < 0 ? [p, ''] : [p.slice(0, i), p.slice(i + 1)];
  }));
  const versao = Number(params.get('v'));
  return {
    formula: primeiro.slice(2),
    visao: params.get('visao') || null,
    aba: abaDe(params.get('aba')),
    versao: Number.isInteger(versao) && versao > 0 ? versao : 1,
  };
}

// "lib.decadas.2021", "mun.tudo"; null na visão padrão (todas as competições, toda a história).
export function codificarVisao(visao) {
  if (!visao || ehPadrao(visao)) return null;
  return visao.modo === 'tudo' ? `${visao.competicao}.tudo` : `${visao.competicao}.${visao.modo}.${visao.periodo}`;
}

// A visão do texto, se existir nesta base; senão null (a página fica na visão padrão).
export function decodificarVisao(texto, base) {
  if (typeof texto !== 'string') return null;
  const [competicao, modo, periodoTxt, ...sobra] = texto.split('.');
  if (sobra.length || !COMPETICOES.includes(competicao) || !MODOS.includes(modo)) return null;
  if (modo === 'tudo') return periodoTxt === undefined ? { competicao, modo, periodo: 0 } : null;
  if (!/^\d+$/.test(periodoTxt ?? '')) return null;
  const periodo = Number(periodoTxt);
  // "Um ano": a classificação ao fim do ano (acumulada, então a torcida vale).
  if (modo === 'ano') return periodo >= base.primeiroAno && periodo <= base.ultimoAno ? { competicao, modo, periodo } : null;
  if (SEM_ANO.has(competicao)) return null;
  const validos = modo === 'blocos'
    ? Array.from({ length: numeroDeBlocos(base.primeiroAno, base.ultimoAno) }, (_, i) => i)
    : listarDecadas(base.primeiroAno, base.ultimoAno);
  return validos.includes(periodo) ? { competicao, modo, periodo } : null;
}

// Hash do estado. Com fórmula: o link de compartilhar (visão e aba só quando não são as padrão, com a versão).
// Sem fórmula: só a aba (#linha-do-tempo, #meu-time); o Ranking fica sem hash.
export function montarHash({ formula = null, visao = null, aba = 'ranking' } = {}) {
  const nomeAba = aba && aba !== 'ranking' && Object.hasOwn(NOME_DA_ABA, aba) ? NOME_DA_ABA[aba] : null;
  if (formula === null || formula === undefined) return nomeAba ? `#${nomeAba}` : '';
  const extras = [];
  const v = codificarVisao(visao);
  if (v) extras.push(`visao=${v}`);
  if (nomeAba) extras.push(`aba=${nomeAba}`);
  return `#f=${formula}${extras.length ? `&v=${VERSAO_LINK}&${extras.join('&')}` : ''}`;
}
