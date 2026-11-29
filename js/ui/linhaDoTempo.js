// Aba "Linha do tempo": gráfico de posições ano a ano, quadro do ano marcado, legenda que liga/desliga destaques
// e corrida de barras com régua de anos.
// Ano mostrado no gráfico: o que está sob o mouse (estado.anoSobMouse) ou, fora dele, o ano marcado
// (estado.anoMarcado: régua, corrida, teclado, toque ou clique), que também é o ano da corrida.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { svgGraficoPosicoes, estiloCores, xDoIndice, indiceNoX } from './graficoPosicoes.js';
import { criarCorrida } from './corrida.js';

const LARGURA_MIN = 640;
const legendaDesenhada = new WeakMap();
const corridas = new WeakMap(); // elemento da aba -> { corrida, linha, aoMudar }
const marcadoDesenhado = new WeakMap(); // elemento da aba -> último anoMarcado desenhado
const LARGURA_SEM_MEDIDA = 860;
const INTRO = 'Posição de cada clube no ranking ao fim de cada temporada, com a sua fórmula. '
  + 'Passe o mouse ou toque no gráfico para ver um ano; com o gráfico focado, as setas ← → andam um ano. '
  + 'Abaixo, a régua e a corrida mostram o ranking completo de cada ano.';

function montarEsqueleto(el) {
  el.innerHTML = `<p class="lt-intro">${INTRO}</p>
    <div class="lt-area">
      <div class="lt-caixa" tabindex="0" data-acao="grafico" role="group" aria-label="Gráfico de posições por ano">
        <div class="lt-tela"><div class="lt-svg"></div></div>
      </div>
      <div class="lt-quadro"></div>
    </div>
    <p class="vh lt-anuncio" role="status" aria-live="polite"></p>
    <div class="lt-legenda" role="group" aria-label="Destacar clubes no gráfico"></div>
    <section class="lt-corrida" aria-label="Corrida ano a ano"></section>`;
}

// "Ano 1990" e, para cada destacado, "Clube — 3º (123 pts)", na ordem das posições daquele ano.
function htmlQuadro(linha, i, destaques, base) {
  const ranking = linha.porAno[i].filter((l) => destaques.includes(l.clube));
  const itens = ranking.map((l) => `<li>${htmlEscudo(base.clubes.get(l.clube), 16)}`
    + `<span><b>${escaparHtml(l.clube)}</b> — ${l.posicao}º (${formatarPontos(l.total)} pts)</span></li>`).join('');
  return `<div class="lt-quadro-ano">Ano ${linha.anos[i]}</div>`
    + (itens ? `<ul>${itens}</ul>` : '<p>Escolha clubes na legenda para ver as posições.</p>');
}

// Texto lido pelo leitor de tela quando o ano muda pelo teclado (o quadro em si não é região viva).
function textoAnuncio(linha, i, destaques) {
  const itens = linha.porAno[i].filter((l) => destaques.includes(l.clube))
    .map((l) => `${l.clube} ${l.posicao}º (${formatarPontos(l.total)} pts)`);
  return `Ano ${linha.anos[i]}` + (itens.length ? `: ${itens.join(', ')}` : '');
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

// Quando o gráfico rola dentro da caixa (celular), rola até o ano ficar à vista.
function manterVisivel(caixa, x) {
  if (x < caixa.scrollLeft + 40 || x > caixa.scrollLeft + caixa.clientWidth - 40) caixa.scrollLeft = x - caixa.clientWidth / 2;
}

// Corrida da aba: recriada (parada) quando os dados mudam; senão só acompanha o ano marcado.
function atualizarCorrida(el, linha, base, anoMarcado, aoMudar) {
  let atual = corridas.get(el);
  if (atual?.linha !== linha) {
    atual?.corrida.destruir();
    atual = { linha, aoMudar };
    atual.corrida = criarCorrida(el.querySelector('.lt-corrida'), {
      linha,
      base,
      aoAno: (ano) => atual.aoMudar({ anoMarcado: ano }),
    });
    corridas.set(el, atual);
  }
  atual.aoMudar = aoMudar;
  atual.corrida.irPara(anoMarcado ?? linha.anos.at(-1));
}

// Para a corrida da aba (fórmula, competição ou aba mudaram), sem timer pendente.
export function pararCorrida(el) {
  corridas.get(el)?.corrida.pausar();
}

export function renderLinhaDoTempo(el, linha, estado, base, aoMudar) {
  if (!el.querySelector('.lt-caixa')) montarEsqueleto(el);
  const caixa = el.querySelector('.lt-caixa');
  const tela = el.querySelector('.lt-tela');
  const quadro = el.querySelector('.lt-quadro');
  const { destaques, anoMarcado, anoSobMouse } = estado;
  const anoMostrado = anoSobMouse ?? anoMarcado;
  const { anos } = linha;
  const largura = Math.max(LARGURA_MIN, Math.floor(caixa.clientWidth || LARGURA_SEM_MEDIDA));

  const rolagem = caixa.scrollLeft;
  tela.style.width = `${largura}px`;
  el.querySelector('.lt-svg').innerHTML = svgGraficoPosicoes({ linha, destaques, base, anoMarcado: anoMostrado, largura });
  caixa.scrollLeft = rolagem;
  // Quando o gráfico rola dentro da caixa (celular), o quadro fica abaixo dele em vez de cobrir a parte visível.
  const estreito = largura > caixa.clientWidth;
  el.querySelector('.lt-area').classList.toggle('lt-estreito', estreito);

  // Ano marcado mudou (teclado, régua, corrida): mantém à vista.
  if (anoMarcado !== null && anoMarcado !== marcadoDesenhado.get(el)) {
    manterVisivel(caixa, xDoIndice(anos.indexOf(anoMarcado), largura, anos.length));
  }
  marcadoDesenhado.set(el, anoMarcado);
  const iMarcado = anos.indexOf(anoMostrado);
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
  atualizarCorrida(el, linha, base, anoMarcado, aoMudar);

  const anoNoPonteiro = (e) => {
    const svg = el.querySelector('svg.lt-grafico');
    return anos[indiceNoX(e.clientX - svg.getBoundingClientRect().left, largura, anos.length)];
  };
  // Mouse passando só mostra o ano; clique, toque e arrasto com o dedo marcam (e levam a régua junto).
  caixa.onpointerdown = (e) => {
    const ano = anoNoPonteiro(e);
    marcadoDesenhado.set(el, ano); // já está à vista: não rola a caixa por causa do próprio toque
    aoMudar({ anoMarcado: ano, anoSobMouse: e.pointerType === 'mouse' ? ano : null });
  };
  caixa.onpointermove = (e) => {
    const ano = anoNoPonteiro(e);
    if (e.pointerType === 'mouse') {
      if (ano !== anoSobMouse) aoMudar({ anoSobMouse: ano });
    } else if (e.pressure > 0 && ano !== anoMarcado) {
      marcadoDesenhado.set(el, ano);
      aoMudar({ anoMarcado: ano });
    }
  };
  caixa.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && anoSobMouse !== null) aoMudar({ anoSobMouse: null });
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
    aoMudar({ anoMarcado: anos[i], anoSobMouse: null });
    el.querySelector('.lt-anuncio').textContent = textoAnuncio(linha, i, destaques);
  };
  el.querySelector('.lt-legenda').onclick = (e) => {
    const b = e.target.closest('button[data-clube]');
    if (!b) return;
    const clube = b.dataset.clube;
    aoMudar({ destaques: destaques.includes(clube) ? destaques.filter((c) => c !== clube) : [...destaques, clube] });
  };
}
