// Tabela do ranking: escudo, variação em relação à fórmula padrão, colunas por competição e total.
import { htmlEscudo, htmlSelo, escaparHtml } from '../escudos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const SEM_ANO = new Set(['est', 'tor']);
// Colunas que somem no celular.
const SECUNDARIAS = new Set(['cb', 'sul', 'mun', 'est', 'tor']);

// Até uma casa decimal, no formato brasileiro; nunca "-0".
export function formatarPontos(v) {
  const r = Math.round(v * 10) / 10;
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function colunasDe(estado) {
  const { cfg, visao } = estado;
  if (visao.competicao !== 'todas') return [];
  const cols = COMPETICOES.filter((k) => cfg.competicoes[k]);
  if (visao.modo === 'tudo') {
    if (cfg.estaduais.ligado) cols.push('est');
    if (cfg.torcida.ligado) cols.push('tor');
  }
  return cols;
}

function seta(d) {
  if (d > 0) return `<span class="delta up" title="subiu ${d}">▲${d}</span>`;
  if (d < 0) return `<span class="delta down" title="caiu ${-d}">▼${-d}</span>`;
  return '<span class="delta eq" title="mesma posição">=</span>';
}

const classes = (...lista) => {
  const c = lista.filter(Boolean).join(' ');
  return c ? ` class="${c}"` : '';
};

export function renderTabela(el, linhas, linhasPadrao, estado, aoAbrir) {
  const { base, visao } = estado;
  const posPadrao = new Map(linhasPadrao.map((l) => [l.clube, l.posicao]));
  const cols = colunasDe(estado);
  const contagens = visao.competicao !== 'todas' && !SEM_ANO.has(visao.competicao);

  let h = '<table><thead><tr><th>#</th><th class="l">Clube</th>';
  if (contagens) h += '<th>Títulos</th><th class="hide-s">Vices</th><th class="hide-s">Outras</th>';
  for (const k of cols) h += `<th${classes(SECUNDARIAS.has(k) && 'hide-s')}>${htmlSelo(k)}</th>`;
  h += '<th>Total</th></tr></thead><tbody>';

  for (const l of linhas) {
    const d = (posPadrao.get(l.clube) ?? l.posicao) - l.posicao;
    const nome = escaparHtml(l.clube);
    h += `<tr class="row${l.posicao <= 4 ? ' top4' : ''}" tabindex="0" data-clube="${nome}">`
      + `<td class="pos">${l.posicao}</td>`
      + `<td class="l club"><div class="clube">${htmlEscudo(base.clubes.get(l.clube))}<span class="nome">${nome}</span>${seta(d)}</div></td>`;
    if (contagens) {
      const { titulos, vices, outras } = l.contagem;
      h += `<td>${titulos}</td><td class="hide-s">${vices}</td><td class="hide-s">${outras}</td>`;
    }
    for (const k of cols) {
      const v = l.porComp[k];
      h += `<td${classes(SECUNDARIAS.has(k) && 'hide-s', v < 0 && 'neg')}>${formatarPontos(v)}</td>`;
    }
    h += `<td class="tot${l.total < 0 ? ' neg' : ''}">${formatarPontos(l.total)}</td></tr>`;
  }
  el.innerHTML = `${h}</tbody></table>`;

  const abrir = (tr) => { if (tr) aoAbrir(tr.dataset.clube); };
  el.onclick = (e) => abrir(e.target.closest('tr.row'));
  el.onkeydown = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const tr = e.target.closest('tr.row');
    if (!tr) return;
    e.preventDefault();
    abrir(tr);
  };
}
