// Aba "Linha do tempo": gráfico de posições ano a ano, quadro do ano marcado e legenda que liga/desliga destaques.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { svgGraficoPosicoes, estiloCores, xDoIndice, indiceNoX } from './graficoPosicoes.js';

const LARGURA_MIN = 640;
const legendaDesenhada = new WeakMap();
const LARGURA_SEM_MEDIDA = 860;
const INTRO = 'Posição de cada clube no ranking ao fim de cada temporada, com a sua fórmula. '
  + 'Passe o mouse ou toque no gráfico para ver um ano; com o gráfico focado, as setas ← → andam um ano.';

function montarEsqueleto(el) {
  el.innerHTML = `<p class="lt-intro">${INTRO}</p>
    <div class="lt-area">
      <div class="lt-caixa" tabindex="0" data-acao="grafico" role="group" aria-label="Gráfico de posições por ano">
        <div class="lt-tela"><div class="lt-svg"></div></div>
      </div>
      <div class="lt-quadro" role="status" aria-live="polite"></div>
    </div>
    <div class="lt-legenda" role="group" aria-label="Destacar clubes no gráfico"></div>`;
}

// "Ano 1990" e, para cada destacado, "Clube — 3º (123 pts)", na ordem das posições daquele ano.
function htmlQuadro(linha, i, destaques, base) {
  const ranking = linha.porAno[i].filter((l) => destaques.includes(l.clube));
  const itens = ranking.map((l) => `<li>${htmlEscudo(base.clubes.get(l.clube), 16)}`
    + `<span><b>${escaparHtml(l.clube)}</b> — ${l.posicao}º (${formatarPontos(l.total)} pts)</span></li>`).join('');
  return `<div class="lt-quadro-ano">Ano ${linha.anos[i]}</div>`
    + (itens ? `<ul>${itens}</ul>` : '<p>Escolha clubes na legenda para ver as posições.</p>');
}

function htmlLegenda(linha, destaques, base) {
  return linha.porAno.at(-1).map((l) => {
    const clube = base.clubes.get(l.clube);
    const nome = escaparHtml(l.clube);
    return `<button type="button" class="lt-leg" data-clube="${nome}" aria-pressed="${destaques.includes(l.clube)}">`
      + `${htmlEscudo(clube, 18)}<span>${nome}</span>`
      + `<span class="lt-amostra" style="${escaparHtml(estiloCores(clube))}" aria-hidden="true"></span></button>`;
  }).join('');
}

// Quadro sobre o gráfico, ao lado da linha vertical, do lado em que cabe (x em px a partir da borda da caixa).
function posicionarQuadro(quadro, caixa, x) {
  const folga = 14;
  const largura = quadro.offsetWidth;
  const fim = caixa.clientWidth - 6;
  const esquerda = x + folga + largura <= fim ? x + folga : x - folga - largura;
  quadro.style.left = `${Math.round(Math.max(6, Math.min(esquerda, fim - largura)))}px`;
}

export function renderLinhaDoTempo(el, linha, estado, base, aoMudar) {
  if (!el.querySelector('.lt-caixa')) montarEsqueleto(el);
  const caixa = el.querySelector('.lt-caixa');
  const tela = el.querySelector('.lt-tela');
  const quadro = el.querySelector('.lt-quadro');
  const { destaques, anoMarcado } = estado;
  const { anos } = linha;
  const largura = Math.max(LARGURA_MIN, Math.floor(caixa.clientWidth || LARGURA_SEM_MEDIDA));

  const rolagem = caixa.scrollLeft;
  tela.style.width = `${largura}px`;
  el.querySelector('.lt-svg').innerHTML = svgGraficoPosicoes({ linha, destaques, base, anoMarcado, largura });
  caixa.scrollLeft = rolagem;
  // Quando o gráfico rola dentro da caixa (celular), o quadro fica abaixo dele em vez de cobrir a parte visível.
  const estreito = largura > caixa.clientWidth;
  el.querySelector('.lt-area').classList.toggle('lt-estreito', estreito);

  const iMarcado = anos.indexOf(anoMarcado);
  if (iMarcado < 0) {
    quadro.replaceChildren();
  } else {
    quadro.innerHTML = htmlQuadro(linha, iMarcado, destaques, base);
    if (estreito) quadro.style.left = '';
    else posicionarQuadro(quadro, caixa, xDoIndice(iMarcado, largura, anos.length));
  }
  // Só troca a legenda quando ela muda (ao passar o mouse no gráfico, não muda), para não perder o foco.
  const legenda = el.querySelector('.lt-legenda');
  const novaLegenda = htmlLegenda(linha, destaques, base);
  if (legendaDesenhada.get(legenda) !== novaLegenda) {
    legenda.innerHTML = novaLegenda;
    legendaDesenhada.set(legenda, novaLegenda);
  }

  const marcar = (i) => {
    if (anos[i] !== anoMarcado) aoMudar({ anoMarcado: anos[i] });
  };
  const anoNoPonteiro = (e) => {
    const svg = el.querySelector('svg.lt-grafico');
    return indiceNoX(e.clientX - svg.getBoundingClientRect().left, largura, anos.length);
  };
  caixa.onpointerdown = (e) => marcar(anoNoPonteiro(e));
  caixa.onpointermove = (e) => {
    if (e.pointerType === 'mouse' || e.pressure > 0) marcar(anoNoPonteiro(e));
  };
  caixa.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && anoMarcado !== null) aoMudar({ anoMarcado: null });
  };
  caixa.onkeydown = (e) => {
    const atual = iMarcado;
    const ultimo = anos.length - 1;
    const destino = {
      ArrowLeft: atual < 0 ? ultimo : atual - 1,
      ArrowRight: atual < 0 ? 0 : atual + 1,
      Home: 0,
      End: ultimo,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const i = Math.min(ultimo, Math.max(0, destino));
    marcar(i);
    // Mantém o ano marcado à vista quando o gráfico rola dentro da caixa (celular).
    const x = xDoIndice(i, largura, anos.length);
    if (x < caixa.scrollLeft + 40 || x > caixa.scrollLeft + caixa.clientWidth - 40) caixa.scrollLeft = x - caixa.clientWidth / 2;
  };
  el.querySelector('.lt-legenda').onclick = (e) => {
    const b = e.target.closest('button[data-clube]');
    if (!b) return;
    const clube = b.dataset.clube;
    aoMudar({ destaques: destaques.includes(clube) ? destaques.filter((c) => c !== clube) : [...destaques, clube] });
  };
}
