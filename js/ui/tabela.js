// Tabela do ranking: escudo, variação em relação à fórmula padrão, colunas por competição e total.
// Clicar numa linha (ou no botão com o nome do clube, que leva aria-expanded) abre o detalhamento com a conta de cada evento.
import { htmlEscudo, htmlSelo, escaparHtml } from '../escudos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const SEM_ANO = new Set(['est', 'tor']);
// Colunas que somem no celular.
const SECUNDARIAS = new Set(['cb', 'sul', 'mun', 'est', 'tor']);
const COLOCACOES = {
  campeao: 'Campeão', vice: 'Vice', terceiro: '3º lugar', quarto: '4º lugar', semifinal: 'Semifinal',
  queda_b: 'Rebaixamento', queda_c: 'Rebaixamento para a Série C', fora: 'Temporada fora da Série A',
};
const SEQUENCIA = ['', '', 'bi', 'tri', 'tetra'];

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

// Nome do multiplicador: "tri", "tetra+" nos títulos; "3ª temporada" nas temporadas fora da Série A.
function nomeDoPasso(e) {
  if (e.tipo === 'fora' || e.tipo === 'queda_c') return `${e.passo}ª temporada`;
  return SEQUENCIA[Math.min(e.passo, 4)] + (e.passo > 4 ? '+' : '');
}

// "12 × peso 3 × tri ×3 = 108", sem os fatores iguais a 1; sem nenhum fator, só o valor (nada de "2 = 2").
export function conta(e) {
  const fatores = [formatarPontos(e.base)];
  if (e.peso !== 1) fatores.push(`peso ${formatarPontos(e.peso)}`);
  if (e.mult !== 1) fatores.push(`${nomeDoPasso(e)} ×${formatarPontos(e.mult)}`);
  if (fatores.length === 1) return `<b>${formatarPontos(e.pontos)}</b>`;
  return `${fatores.join(' × ')} = <b>${formatarPontos(e.pontos)}</b>`;
}

const item = (comp, ano, rotulo, calculo) =>
  `<div class="ev" data-comp="${comp}"${ano ? ` data-ano="${ano}"` : ''}><span>${htmlSelo(comp)} ${rotulo}</span><span class="calc">${calculo}</span></div>`;

function detalhamento(linha, estado) {
  const { base, cfg, visao } = estado;
  const clube = base.clubes.get(linha.clube);
  const semAno = visao.modo === 'tudo';
  const quer = (k) => semAno && (visao.competicao === 'todas' || visao.competicao === k);
  let h = '';
  if (cfg.estaduais.ligado && quer('est')) {
    const porTitulo = cfg.estaduais.pontosPorTitulo;
    h += item('est', null, `${clube.estaduais} ${clube.estaduais === 1 ? 'estadual' : 'estaduais'}`,
      porTitulo === 1 ? `<b>${formatarPontos(linha.porComp.est)}</b>`
        : `${clube.estaduais} × ${formatarPontos(porTitulo)} = <b>${formatarPontos(linha.porComp.est)}</b>`);
  }
  if (cfg.torcida.ligado && quer('tor')) {
    const r = cfg.torcida.relevancia[clube.nome];
    const relevancia = Number.isFinite(r) ? r : clube.relevancia;
    h += item('tor', null, `torcida ${formatarPontos(clube.torcida)} mi`,
      `${formatarPontos(clube.torcida)} × relev. ${formatarPontos(relevancia)} = <b>${formatarPontos(linha.porComp.tor)}</b>`);
  }
  const eventos = [...linha.eventos].sort((a, b) => b.ano - a.ano);
  for (const e of eventos) h += item(e.comp, e.ano, `${e.ano} · ${COLOCACOES[e.tipo]}`, conta(e));
  return `<div class="evs">${h || '<span>Nenhum ponto nesta visão.</span>'}</div>`;
}

export function renderTabela(el, linhas, linhasPadrao, estado, aoAbrir) {
  const { base, visao } = estado;
  const posPadrao = new Map(linhasPadrao.map((l) => [l.clube, l.posicao]));
  const cols = colunasDe(estado);
  const contagens = visao.competicao !== 'todas' && !SEM_ANO.has(visao.competicao);
  const colunas = 3 + (contagens ? 3 : 0) + cols.length;

  let h = '<table><thead><tr><th>#</th><th class="l">Clube</th>';
  if (contagens) h += '<th>Títulos</th><th class="hide-s">Vices</th><th class="hide-s">Outras</th>';
  for (const k of cols) h += `<th${classes(SECUNDARIAS.has(k) && 'hide-s')}>${htmlSelo(k)}</th>`;
  h += '<th>Total</th></tr></thead><tbody>';

  for (const l of linhas) {
    const d = (posPadrao.get(l.clube) ?? l.posicao) - l.posicao;
    const nome = escaparHtml(l.clube);
    const aberto = estado.abertoClube === l.clube;
    const meu = estado.meuTime === l.clube;
    const idDet = `det-${l.posicao}`;
    h += `<tr class="row${l.posicao <= 4 ? ' top4' : ''}${meu ? ' meu' : ''}" data-clube="${nome}">`
      + `<td class="pos">${l.posicao}</td>`
      + `<td class="l club"><div class="clube">${htmlEscudo(base.clubes.get(l.clube))}`
      + `<button type="button" class="abrir" data-abrir="${nome}" aria-expanded="${aberto}"${aberto ? ` aria-controls="${idDet}"` : ''}>`
      + `<span class="nome">${nome}</span></button>${meu ? '<span class="coracao" role="img" aria-label="Seu time do coração">♥</span>' : ''}${seta(d)}</div></td>`;
    if (contagens) {
      const { titulos, vices, outras } = l.contagem;
      h += `<td>${titulos}</td><td class="hide-s">${vices}</td><td class="hide-s">${outras}</td>`;
    }
    for (const k of cols) {
      const v = l.porComp[k];
      h += `<td${classes(SECUNDARIAS.has(k) && 'hide-s', v < 0 && 'neg')}>${formatarPontos(v)}</td>`;
    }
    h += `<td class="tot${l.total < 0 ? ' neg' : ''}">${formatarPontos(l.total)}</td></tr>`;
    if (aberto) h += `<tr class="det" id="${idDet}"><td colspan="${colunas}">${detalhamento(l, estado)}</td></tr>`;
  }
  el.innerHTML = `${h}</tbody></table>`;

  const abrir = (tr) => { if (tr) aoAbrir(tr.dataset.clube); };
  // O botão do nome responde a Enter/Espaço por ser botão; o resto da linha abre com o mouse ou o toque.
  el.onclick = (e) => abrir(e.target.closest('tr.row'));
  el.onkeydown = null;
}
