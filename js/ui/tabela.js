// Tabela do ranking: escudo, variação em relação à fórmula padrão, colunas por competição e total.
// Clicar numa linha (ou no botão com o nome do clube, que leva aria-expanded) abre o detalhamento com a conta de cada evento.
import { htmlEscudo, htmlSelo, escaparHtml, SELOS, LOGOS_DISPONIVEIS } from '../escudos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const SEM_ANO = new Set(['est', 'tor']);
// Colunas que somem no celular: lá elas viram uma coluna só, "Outros", para a conta da linha fechar com o total.
const SECUNDARIAS = new Set(['cb', 'sul', 'mun', 'est', 'tor']);
const NOME_NA_NOTA = { cb: 'Copa do Brasil', sul: 'Sul-Americana', mun: 'Mundial', est: 'estaduais', tor: 'torcida' };
const juntar = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);

// Nota do celular: o que é cada sigla e o que entra em "Outros".
export function notaDasColunas(cols) {
  const principais = cols.filter((k) => !SECUNDARIAS.has(k)).map((k) => `${SELOS[k].sigla}: ${SELOS[k].nome}`);
  const outras = cols.filter((k) => SECUNDARIAS.has(k)).map((k) => NOME_NA_NOTA[k]);
  const partes = [...principais, ...(outras.length ? [`Outros: ${juntar(outras)}`] : [])];
  return partes.length ? `${partes.join(' · ')}.` : '';
}
const COLOCACOES = {
  campeao: 'Campeão', vice: 'Vice', terceiro: '3º lugar', quarto: '4º lugar', semifinal: 'Semifinal',
  queda_b: 'Rebaixamento', queda_c: 'Rebaixamento para a Série C', fora: 'Temporada fora da Série A',
};
const SEQUENCIA = ['', '', 'bi', 'tri', 'tetra', 'penta'];

// Até uma casa decimal, no formato brasileiro; nunca "-0".
export function formatarPontos(v) {
  const r = Math.round(v * 10) / 10;
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function colunasDe(estado) {
  const { cfg, visao } = estado;
  if (visao.competicao !== 'todas') return [];
  const cols = COMPETICOES.filter((k) => cfg.competicoes[k]);
  if (cfg.estaduais.ligado) cols.push('est'); // estaduais têm ano: entram também nos períodos
  if ((visao.modo === 'tudo' || visao.modo === 'ano') && cfg.torcida.ligado) cols.push('tor');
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

// Nome do multiplicador: "tri", "penta+" nos títulos; "3ª temporada" nas temporadas fora da Série A.
function nomeDoPasso(e) {
  if (e.tipo === 'fora' || e.tipo === 'queda_c') return `${e.passo}ª temporada`;
  return SEQUENCIA[Math.min(e.passo, 5)] + (e.passo > 5 ? '+' : '');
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
  const semAno = visao.modo === 'tudo' || visao.modo === 'ano'; // classificação acumulada: extras sem ano entram
  const quer = (k) => semAno && (visao.competicao === 'todas' || visao.competicao === k);
  let h = '';
  // Estaduais numa linha só (os títulos com ano não entram um a um na lista): os da visão e, na história toda, o
  // bloco de antes do 1º ano da base.
  const comAno = linha.eventos.filter((e) => e.comp === 'est').length;
  const antes = quer('est') ? clube.estaduaisAntes : 0;
  const nEst = comAno + antes;
  if (cfg.estaduais.ligado && (visao.competicao === 'todas' || visao.competicao === 'est') && nEst > 0) {
    const porTitulo = cfg.estaduais.pontosPorTitulo;
    const quebra = antes > 0 && comAno > 0 ? ` (${antes} antes de ${base.primeiroAno})` : '';
    h += item('est', null, `${nEst} ${nEst === 1 ? 'estadual' : 'estaduais'}${quebra}`,
      porTitulo === 1 ? `<b>${formatarPontos(linha.porComp.est)}</b>`
        : `${nEst} × ${formatarPontos(porTitulo)} = <b>${formatarPontos(linha.porComp.est)}</b>`);
  }
  if (cfg.torcida.ligado && quer('tor')) {
    h += item('tor', null, `torcida ${formatarPontos(clube.torcida)} mi`, `<b>${formatarPontos(linha.porComp.tor)}</b>`);
  }
  const eventos = linha.eventos.filter((e) => e.comp !== 'est').sort((a, b) => b.ano - a.ano);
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
  const secundarias = cols.filter((k) => SECUNDARIAS.has(k));
  // Desktop: o logo de cada competição. Celular: a sigla em texto (BR, LIB) e "Outros" com a soma das demais.
  for (const k of cols) {
    const rotulo = Object.hasOwn(LOGOS_DISPONIVEIS, k)
      ? `<span class="col-logo">${htmlSelo(k)}</span><span class="col-sigla" aria-hidden="true">${SELOS[k].sigla}</span>`
      : htmlSelo(k); // estaduais e torcida já são uma sigla em texto
    h += `<th${classes(SECUNDARIAS.has(k) && 'hide-s')} title="${SELOS[k].nome}">${rotulo}</th>`;
  }
  if (secundarias.length) h += `<th class="so-s" title="${juntar(secundarias.map((k) => NOME_NA_NOTA[k]))}">Outros</th>`;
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
    if (secundarias.length) {
      // Outros = Total − as colunas visíveis, com os valores já arredondados como aparecem: a conta mostrada fecha exata.
      const decimos = (v) => Math.round(v * 10);
      const visiveis = cols.filter((k) => !SECUNDARIAS.has(k)).reduce((soma, k) => soma + decimos(l.porComp[k]), 0);
      const outros = (decimos(l.total) - visiveis) / 10;
      h += `<td${classes('so-s', outros < 0 && 'neg')}>${formatarPontos(outros)}</td>`;
    }
    h += `<td class="tot${l.total < 0 ? ' neg' : ''}">${formatarPontos(l.total)}</td></tr>`;
    // colspan maior que o número de colunas visíveis é aceito: cobre também a coluna "Outros" do celular.
    if (aberto) h += `<tr class="det" id="${idDet}"><td colspan="${colunas + 1}">${detalhamento(l, estado)}</td></tr>`;
  }
  const nota = notaDasColunas(cols);
  el.innerHTML = `${h}</tbody></table>${nota ? `<p class="nota-colunas">${nota}</p>` : ''}`;

  const abrir = (tr) => { if (tr) aoAbrir(tr.dataset.clube); };
  // O botão do nome responde a Enter/Espaço por ser botão; o resto da linha abre com o mouse ou o toque.
  el.onclick = (e) => abrir(e.target.closest('tr.row'));
  el.onkeydown = null;
}
