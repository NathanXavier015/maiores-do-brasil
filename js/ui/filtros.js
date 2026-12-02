// Filtros em pílulas: competição e período (toda a história, blocos de 10 anos ou décadas reais).
// Na aba Linha do tempo o período não se aplica e fica escondido.
import { htmlSelo, SELOS } from '../escudos.js';
import { numeroDeBlocos, rotuloBloco, listarDecadas, rotuloDecada, decadaDe } from '../periodos.js';

const COMPETICOES = ['todas', 'br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor'];
const SEM_ANO = new Set(['tor']); // estaduais têm ano (estaduais.csv): entram nos períodos
const MODOS = [['tudo', 'Toda a história'], ['blocos', 'Blocos de 10 anos'], ['decadas', 'Décadas']];
const AVISO_PERIODO = 'A torcida e os estaduais de antes do primeiro ano da base não têm ano, então ficam fora dos rankings por período.';

const pilula = (campo, valor, ativo, conteudo) =>
  `<button type="button" class="pill" data-${campo}="${valor}" aria-pressed="${ativo}">${conteudo}</button>`;

function opcoesDePeriodo(modo, base) {
  if (modo === 'blocos') {
    const n = numeroDeBlocos(base.primeiroAno, base.ultimoAno);
    return Array.from({ length: n }, (_, i) => [i, rotuloBloco(i, base.ultimoAno)]);
  }
  if (modo === 'decadas') return listarDecadas(base.primeiroAno, base.ultimoAno).map((d) => [d, rotuloDecada(d)]);
  return [];
}

// Novo recorte ao escolher competição: a torcida só existe em "toda a história".
function comCompeticao(visao, competicao) {
  if (SEM_ANO.has(competicao) && visao.modo !== 'tudo') return { competicao, modo: 'tudo', periodo: 0 };
  return { ...visao, competicao };
}

// Novo recorte ao escolher o modo de período: começa no período mais recente.
function comModo(visao, modo, base) {
  const periodo = modo === 'decadas' ? decadaDe(base.ultimoAno) : 0;
  const competicao = modo !== 'tudo' && SEM_ANO.has(visao.competicao) ? 'todas' : visao.competicao;
  return { competicao, modo, periodo };
}

export function renderFiltros(el, estado, aoMudar) {
  const { visao, base } = estado;
  const comps = COMPETICOES.map((k) =>
    pilula('comp', k, visao.competicao === k, k === 'todas' ? 'Todas' : `${htmlSelo(k)} ${SELOS[k].nome}`)).join('');
  const modos = MODOS.map(([k, nome]) => pilula('modo', k, visao.modo === k, nome)).join('');
  const opcoes = opcoesDePeriodo(visao.modo, base)
    .map(([v, rotulo]) => `<option value="${v}"${v === visao.periodo ? ' selected' : ''}>${rotulo}</option>`).join('');
  const seletor = visao.modo === 'tudo' ? '' : `<select data-periodo aria-label="Escolher período">${opcoes}</select>`;
  const semPeriodo = estado.aba === 'linha';

  el.innerHTML = `<div class="filters">
    <div class="frow"><span class="flbl">Competição</span><div class="pills" role="group" aria-label="Competição">${comps}</div></div>
    <div class="frow"${semPeriodo ? ' hidden' : ''}><span class="flbl">Período</span><div class="pills" role="group" aria-label="Período">${modos}</div>${seletor}</div>
  </div>
  <div class="note"${visao.modo === 'tudo' || semPeriodo ? ' hidden' : ''}>${AVISO_PERIODO}</div>`;

  // Atribuição (e não addEventListener) para não acumular ouvintes a cada renderização.
  el.onclick = (e) => {
    const b = e.target.closest('button.pill');
    if (!b) return;
    if (b.dataset.comp) aoMudar(comCompeticao(visao, b.dataset.comp));
    else if (b.dataset.modo) aoMudar(comModo(visao, b.dataset.modo, base));
  };
  el.onchange = (e) => {
    if (e.target.matches('select[data-periodo]')) aoMudar({ ...visao, periodo: Number(e.target.value) });
  };
}
