// Painel "Sua fórmula": pontos por competição, peso da época, bônus por sequência, estaduais e torcida.
import { htmlSelo, SELOS, escaparHtml } from '../escudos.js';
import { configPadrao, mesclarConfig, COMPETICOES_DO_PESO } from '../config.js';
import { numeroDeBlocos, rotuloBloco } from '../periodos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const POSICOES = {
  br: [['campeao', 'Campeão'], ['vice', 'Vice'], ['terceiro', '3º lugar'], ['quarto', '4º lugar'],
    ['queda_b', 'Rebaixamento para a Série B'], ['queda_c', 'Rebaixamento para a Série C']],
  lib: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  cb: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  sul: [['campeao', 'Campeão'], ['vice', 'Vice'], ['semifinal', 'Semifinal']],
  mun: [['campeao', 'Campeão']],
};
const MULT_TITULOS = ['Bicampeão ×', 'Tricampeão ×', 'Tetracampeão ×', 'Penta ou mais ×'];
const MULT_QUEDAS = ['2ª temporada fora ×', '3ª temporada fora ×', '4ª temporada fora ×', '5ª ou mais ×'];
const SECAO_INICIAL = 'pontos';

// Objeto que guarda o campo: "pontos.br" → cfg.pontos.br. A chave (posição, índice ou clube) fica à parte.
const alvo = (cfg, caminho) => caminho.split('.').reduce((o, k) => o[k], cfg);

// Número digitado, ou null se o campo estiver vazio ou não for número.
function lerNumero(texto) {
  if (texto.trim() === '') return null;
  const v = Number(texto);
  return Number.isFinite(v) ? v : null;
}

function montarHtml(cfg, base, abertas) {
  let n = 0;
  const dados = (caminho, chave) => `data-caminho="${caminho}" data-chave="${escaparHtml(chave)}"`;
  const num = (caminho, chave, rotulo) => {
    const id = `fx-${n++}`;
    const v = alvo(cfg, caminho)[chave];
    return `<label for="${id}">${rotulo}</label>`
      + `<input type="number" step="any" id="${id}" ${dados(caminho, chave)} value="${escaparHtml(v)}">`;
  };
  const chave = (caminho, campo, rotulo) => {
    const id = `fx-${n++}`;
    const ligado = alvo(cfg, caminho)[campo];
    return `<div class="swrow"><label for="${id}">${rotulo}</label>`
      + `<input type="checkbox" class="sw" role="switch" id="${id}" ${dados(caminho, campo)}${ligado ? ' checked' : ''}></div>`;
  };
  const segmentos = (caminho, campo, rotulo, opcoes) => {
    const atual = alvo(cfg, caminho)[campo];
    return `<div class="seg" role="group" aria-label="${rotulo}">${opcoes.map(([valor, nome]) =>
      `<button type="button" ${dados(caminho, campo)} data-valor="${valor}" aria-pressed="${atual === valor}">${nome}</button>`).join('')}</div>`;
  };
  const secao = (id, titulo, corpo) =>
    `<details data-secao="${id}"${abertas.has(id) ? ' open' : ''}><summary data-resumo="${id}">${titulo}</summary>${corpo}</details>`;
  const subtitulo = (conteudo) => `<div class="sec">${conteudo}</div>`;

  const pontos = `<div class="grid2">${COMPETICOES.map((k) =>
    subtitulo(`${htmlSelo(k)} ${SELOS[k].nome}`) + POSICOES[k].map(([tipo, rotulo]) => num(`pontos.${k}`, tipo, rotulo)).join('')).join('')}</div>`
    + COMPETICOES.map((k) => chave('competicoes', k, `Contar ${SELOS[k].nome}`)).join('');

  const ph = cfg.pesoHistorico;
  const blocos = numeroDeBlocos(base.primeiroAno, base.ultimoAno);
  const pesosDosBlocos = (caminho) => Array.from({ length: blocos }, (_, i) => num(caminho, i, rotuloBloco(i, base.ultimoAno))).join('');
  const porCompeticao = ph.modo === 'competicao';
  const peso = '<p class="hint" data-ajuda="peso">Resultados recentes valem mais: os pontos de cada resultado são multiplicados pelo peso do período de 10 anos em que ele aconteceu (só em títulos e rebaixamentos, ou em todas as colocações).</p>'
    + chave('pesoHistorico', 'ligado', 'Usar peso da época') + (ph.ligado
    ? segmentos('pesoHistorico', 'alcance', 'Alcance do peso', [['titulos_quedas', 'Só títulos e rebaixamentos'], ['tudo', 'Todas as colocações']])
      + segmentos('pesoHistorico', 'modo', 'Pesos', [['geral', 'Iguais para todas'], ['competicao', 'Por competição']])
      + (porCompeticao
        ? '<p class="hint" data-ajuda="peso-competicao">Cada competição tem os seus pesos, inclusive os estaduais (os estaduais de antes do primeiro ano da base valem sempre 1).</p>'
          + `<div class="grid2">${COMPETICOES_DO_PESO.map((k) => subtitulo(`${htmlSelo(k)} ${SELOS[k].nome}`) + pesosDosBlocos(`pesoHistorico.pesosPorComp.${k}`)).join('')}</div>`
        : `<div class="grid2">${pesosDosBlocos('pesoHistorico.pesos')}</div>`)
    : '');

  const sq = cfg.sequencia;
  const multQuedas = sq.ligado && sq.alcance === 'titulos_quedas';
  const avisoFora = `<p class="hint" data-aviso="fora">Cada temporada a mais fora da Série A, sem subir, também tira os pontos do rebaixamento para a Série B${
    multQuedas ? ', multiplicados pela temporada da sequência.' : `${cfg.pesoHistorico.ligado ? ' (× peso da época)' : ''}, sem multiplicador.`}</p>`;
  const sequencia = chave('sequencia', 'ligado', 'Usar bônus por sequência') + avisoFora + (sq.ligado
    ? segmentos('sequencia', 'alcance', 'Alcance da sequência', [['titulos', 'Só títulos'], ['titulos_quedas', 'Títulos e rebaixamentos']])
      + `<div class="grid2">${subtitulo('Títulos seguidos')}${MULT_TITULOS.map((r, i) => num('sequencia.titulos', i, r)).join('')}`
      + (sq.alcance === 'titulos_quedas'
        ? subtitulo('Temporadas seguidas fora da Série A') + MULT_QUEDAS.map((r, i) => num('sequencia.quedas', i, r)).join('')
        : '')
      + '</div>'
    : '');

  const estaduais = chave('estaduais', 'ligado', 'Contar estaduais') + (cfg.estaduais.ligado
    ? `<div class="grid2">${num('estaduais', 'pontosPorTitulo', 'Pontos por título estadual')}</div>`
    : '');

  const torcida = chave('torcida', 'ligado', 'Contar torcida') + (cfg.torcida.ligado
    ? '<p class="hint">Cada milhão de torcedores vale 1 ponto (pesquisa Datafolha 2026).</p>'
    : '');

  return '<p class="hint">Mude qualquer valor e o ranking se refaz na hora.</p>'
    + secao('pontos', 'Pontos por competição', pontos)
    + secao('peso', 'Peso da época', peso)
    + secao('sequencia', 'Bônus por sequência', sequencia)
    + secao('estaduais', 'Estaduais', estaduais)
    + secao('torcida', 'Torcida', torcida)
    + '<div class="foot"><button type="button" class="btn" data-acao="restaurar">Restaurar padrão</button></div>';
}

// Só a estrutura do painel: valores dos campos e seções abertas não contam.
const estrutura = (html) => html.replace(/ value="[^"]*"/g, '').replace(/ open>/g, '>');

export function renderFormula(el, estado, aoMudar) {
  const { cfg, base } = estado;
  const jaDesenhado = el.querySelector('details') !== null;
  const abertas = new Set([...el.querySelectorAll('details[open]')].map((d) => d.dataset.secao));
  if (!jaDesenhado) abertas.add(SECAO_INICIAL);
  const html = montarHtml(cfg, base, abertas);
  const assinatura = estrutura(html);

  if (el.dataset.assinatura === assinatura) {
    // Mesma estrutura: só atualiza os números, sem trocar o campo em que a pessoa está digitando.
    for (const input of el.querySelectorAll('input[type="number"]')) {
      if (input !== document.activeElement) input.value = String(alvo(cfg, input.dataset.caminho)[input.dataset.chave]);
    }
  } else {
    el.innerHTML = html;
    el.dataset.assinatura = assinatura;
  }

  const mudar = (t, valor) => {
    const nova = structuredClone(cfg);
    alvo(nova, t.dataset.caminho)[t.dataset.chave] = valor;
    aoMudar(mesclarConfig(nova, base));
  };
  // Atribuição (e não addEventListener) para não acumular ouvintes a cada renderização.
  el.oninput = (e) => {
    const t = e.target;
    if (!t.matches('input[type="number"][data-caminho]')) return;
    const v = lerNumero(t.value);
    if (v !== null) mudar(t, v);
  };
  el.onchange = (e) => {
    const t = e.target;
    if (t.matches('input[type="checkbox"][data-caminho]')) mudar(t, t.checked);
    // Ao sair de um campo vazio ou inválido, ele volta ao último valor válido.
    else if (t.matches('input[type="number"][data-caminho]') && lerNumero(t.value) === null) {
      t.value = String(alvo(cfg, t.dataset.caminho)[t.dataset.chave]);
    }
  };
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.acao === 'restaurar') aoMudar(configPadrao(base));
    else if (b.dataset.valor) mudar(b, b.dataset.valor);
  };
}
