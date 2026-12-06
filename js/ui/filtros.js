// Filtros em pílulas: competição e período (toda a história, um ano, blocos de 10 anos ou décadas reais), e com o que
// as setas de posição comparam (a fórmula do autor ou o ranking de outro ano).
// Na aba Linha do tempo o período não se aplica e fica escondido.
import { htmlSelo, SELOS } from '../escudos.js';
import { numeroDeBlocos, rotuloBloco, listarDecadas, rotuloDecada, decadaDe } from '../periodos.js';

const COMPETICOES = ['todas', 'br', 'lib', 'cb', 'sul', 'mun', 'est', 'tor'];
const SEM_ANO = new Set(['tor']); // estaduais têm ano (estaduais.csv): entram nos períodos
const MODOS = [['tudo', 'Toda a história'], ['ano', 'Um ano'], ['blocos', 'Blocos de 10 anos'], ['decadas', 'Décadas']];
// Modos que mostram a classificação acumulada (com torcida e estaduais sem ano): toda a história e o fim de um ano.
const ACUMULADOS = new Set(['tudo', 'ano']);
const AVISO_PERIODO = 'A torcida e os estaduais de antes do primeiro ano da base não têm ano, então ficam fora dos rankings por período.';

const pilula = (campo, valor, ativo, conteudo) =>
  `<button type="button" class="pill" data-${campo}="${valor}" aria-pressed="${ativo}">${conteudo}</button>`;

// Anos da base, do mais recente ao mais antigo.
const anosDaBase = (base) => Array.from({ length: base.ultimoAno - base.primeiroAno + 1 }, (_, i) => base.ultimoAno - i);

function opcoesDePeriodo(modo, base) {
  if (modo === 'blocos') {
    const n = numeroDeBlocos(base.primeiroAno, base.ultimoAno);
    return Array.from({ length: n }, (_, i) => [i, rotuloBloco(i, base.ultimoAno)]);
  }
  if (modo === 'decadas') return listarDecadas(base.primeiroAno, base.ultimoAno).map((d) => [d, rotuloDecada(d)]);
  if (modo === 'ano') return anosDaBase(base).map((a) => [a, `Ranking ao fim de ${a}`]);
  return [];
}

// Novo recorte ao escolher competição: a torcida só existe em "toda a história".
function comCompeticao(visao, competicao) {
  if (SEM_ANO.has(competicao) && !ACUMULADOS.has(visao.modo)) return { competicao, modo: 'tudo', periodo: 0 };
  return { ...visao, competicao };
}

// Novo recorte ao escolher o modo de período: começa no período mais recente.
function comModo(visao, modo, base) {
  const periodo = modo === 'decadas' ? decadaDe(base.ultimoAno) : modo === 'ano' ? base.ultimoAno : 0;
  const competicao = !ACUMULADOS.has(modo) && SEM_ANO.has(visao.competicao) ? 'todas' : visao.competicao;
  return { competicao, modo, periodo };
}

export function renderFiltros(el, estado, aoMudar) {
  const { visao, base } = estado;
  const comps = COMPETICOES.map((k) =>
    pilula('comp', k, visao.competicao === k, k === 'todas' ? 'Todas' : `${htmlSelo(k)} ${SELOS[k].nome}`)).join('');
  const modos = MODOS.map(([k, nome]) => pilula('modo', k, visao.modo === k, nome)).join('');
  const opcoes = opcoesDePeriodo(visao.modo, base)
    .map(([v, rotulo]) => `<option value="${v}"${v === visao.periodo ? ' selected' : ''}>${rotulo}</option>`).join('');
  const seletor = visao.modo === 'tudo' ? '' : `<select data-periodo aria-label="${visao.modo === 'ano' ? 'Escolher o ano' : 'Escolher período'}">${opcoes}</select>`;
  const semPeriodo = estado.aba === 'linha';
  // Comparar: só na classificação acumulada (toda a história ou um ano) e na aba Ranking.
  const comComparar = !semPeriodo && ACUMULADOS.has(visao.modo);
  const anoVisto = visao.modo === 'ano' ? visao.periodo : base.ultimoAno;
  const comparar = estado.comparar ?? null;
  const opcoesComparar = ['<option value="">Fórmula do autor (padrão)</option>']
    .concat(anosDaBase(base).filter((a) => a !== anoVisto)
      .map((a) => `<option value="${a}"${a === comparar ? ' selected' : ''}>Ranking ao fim de ${a}</option>`)).join('');

  el.innerHTML = `<div class="filters">
    <div class="frow"><span class="flbl">Competição</span><div class="pills" role="group" aria-label="Competição">${comps}</div></div>
    <div class="frow"${semPeriodo ? ' hidden' : ''}><span class="flbl">Período</span><div class="pills" role="group" aria-label="Período">${modos}</div>${seletor}</div>
    <div class="frow"${comComparar ? '' : ' hidden'}><label class="flbl" for="comparar-com">Comparar com</label><select id="comparar-com" data-comparar>${opcoesComparar}</select></div>
  </div>
  <div class="note"${ACUMULADOS.has(visao.modo) || semPeriodo ? ' hidden' : ''}>${AVISO_PERIODO}</div>`;

  // Atribuição (e não addEventListener) para não acumular ouvintes a cada renderização.
  el.onclick = (e) => {
    const b = e.target.closest('button.pill');
    if (!b) return;
    if (b.dataset.comp) aoMudar(comCompeticao(visao, b.dataset.comp));
    else if (b.dataset.modo) aoMudar(comModo(visao, b.dataset.modo, base));
  };
  el.onchange = (e) => {
    if (e.target.matches('select[data-periodo]')) aoMudar({ ...visao, periodo: Number(e.target.value) });
    else if (e.target.matches('select[data-comparar]')) aoMudar(visao, e.target.value ? Number(e.target.value) : null);
  };
}
