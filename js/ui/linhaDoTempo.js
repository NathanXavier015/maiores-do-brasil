// Aba "Linha do tempo": filtro de período e de contagem, estaduais/torcida próprios, faixa "Líderes por época",
// duas visões (tabela de posições, padrão, e linhas), destaques compartilhados entre elas e corrida com régua de anos.
// Ano mostrado nas linhas: o que está sob o mouse (estado.anoSobMouse) ou, fora dele, o ano marcado
// (estado.anoMarcado: régua, corrida, teclado, toque, clique numa célula), que também é o ano da corrida.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCores } from './cores.js';
import { svgGraficoLinhas, larguraDoGrafico, geometria } from './graficoLinhas.js';
import { htmlTabelaPosicoes } from './tabelaPosicoes.js';
import { htmlLideres } from './lideres.js';
import { criarCorrida } from './corrida.js';
import { normalizarIntervalo, presetsDoPeriodo } from '../periodos.js';

const LIMITE_DESTAQUES = 5;
const LARGURA_SEM_MEDIDA = 860;
const INTRO = 'Posição de cada clube no ranking ao fim de cada ano, com a sua fórmula. '
  + 'Escolha o período, veja quem liderou cada época e compare clubes na tabela ou nas linhas. '
  + 'Abaixo, a régua e a corrida mostram o ranking completo de cada ano.';
const NOTA_EXTRAS = 'Estaduais e torcida não têm ano: entram com o mesmo valor em todos os anos.';
const AJUDA_TABELA = 'Toque no nome de um clube para destacá-lo. Passe o mouse ou toque numa célula para ver os pontos daquele ano; '
  + 'com a tabela focada, as setas ← → andam um ano.';
const VISOES = [['tabela', 'Tabela de posições'], ['linhas', 'Linhas']];

const desenhado = new WeakMap(); // elemento -> último HTML posto nele (só troca quando muda, para não perder foco e rolagem)
const corridas = new WeakMap(); // elemento da aba -> { corrida, linha, aoMudar }
const marcadoDesenhado = new WeakMap(); // elemento da aba -> último anoMarcado desenhado
const linhaDaTabela = new WeakMap(); // caixa da tabela -> linha do tempo desenhada (período novo: rola até o último ano)

function trocar(alvo, html) {
  if (desenhado.get(alvo) === html) return false;
  alvo.innerHTML = html;
  desenhado.set(alvo, html);
  return true;
}

function montarEsqueleto(el) {
  el.innerHTML = `<p class="lt-intro">${INTRO}</p>
    <div class="lt-controles"></div>
    <section class="lt-lideres" aria-label="Líderes por época"></section>
    <div class="lt-visoes"></div>
    <div class="lt-vista" data-vista="tabela">
      <div class="tp-caixa" tabindex="0" role="region" data-acao="tabela"
        aria-label="Tabela de posições por ano. Com a tabela focada, as setas ← → escolhem o ano."></div>
      <p class="lt-ajuda">${AJUDA_TABELA}</p>
    </div>
    <div class="lt-vista" data-vista="linhas">
      <div class="lt-area">
        <div class="lt-caixa" tabindex="0" data-acao="grafico" role="group" aria-label="Gráfico de linhas das posições por ano">
          <div class="lt-tela"><div class="lt-svg"></div></div>
        </div>
        <div class="lt-quadro"></div>
      </div>
      <div class="lt-legenda" role="group" aria-label="Destacar clubes no gráfico"></div>
    </div>
    <p class="lt-limite"></p>
    <p class="vh lt-anuncio" role="status" aria-live="polite"></p>
    <div class="lt-dica" role="tooltip" hidden></div>
    <section class="lt-corrida" aria-label="Corrida ano a ano"></section>`;
}

const pilula = (atributos, ativo, conteudo) =>
  `<button type="button" class="pill" ${atributos} aria-pressed="${ativo}">${conteudo}</button>`;
const segmento = (rotulo, campo, atual, opcoes) => `<div class="seg lt-seg" role="group" aria-label="${rotulo}">`
  + opcoes.map(([v, nome]) => `<button type="button" data-${campo}="${v}" aria-pressed="${v === atual}">${nome}</button>`).join('')
  + '</div>';

function htmlControles(op, base) {
  const anos = Array.from({ length: base.ultimoAno - base.primeiroAno + 1 }, (_, i) => base.primeiroAno + i);
  const seletor = (campo, rotulo, valor) => `<select data-lt-periodo="${campo}" aria-label="${rotulo}">`
    + anos.map((a) => `<option value="${a}"${a === valor ? ' selected' : ''}>${a}</option>`).join('') + '</select>';
  const presets = presetsDoPeriodo(base.primeiroAno, base.ultimoAno)
    .map((p) => pilula(`data-preset="${p.id}"`, p.de === op.de && p.ate === op.ate, p.rotulo)).join('');
  const chave = (campo, rotulo, ligado) => `<label class="lt-chave"><input type="checkbox" class="sw" role="switch" `
    + `data-lt-extra="${campo}"${ligado ? ' checked' : ''}><span>${rotulo}</span></label>`;
  return `<div class="frow"><span class="flbl">Período</span>
      <span class="lt-intervalo">De ${seletor('de', 'Primeiro ano', op.de)} até ${seletor('ate', 'Último ano', op.ate)}</span>
      <div class="pills" role="group" aria-label="Atalhos de período">${presets}</div></div>
    <div class="frow"><span class="flbl">Contagem</span>${segmento('Contagem dos pontos', 'contagem', op.contagem,
    [['acumulada', `Pontos acumulados desde ${base.primeiroAno}`], ['periodo', 'Só dentro do período']])}</div>
    <div class="frow"><span class="flbl">Extras</span><div class="lt-chaves">${chave('est', 'Incluir títulos estaduais', op.incluirEstaduais)}`
    + `${chave('tor', 'Incluir torcida', op.incluirTorcida)}</div></div>
    <p class="lt-nota">${NOTA_EXTRAS}</p>`;
}

// "Ano 1990" e, para cada destacado, "Clube — 3º (123 pts)", na ordem das posições daquele ano.
function htmlQuadro(linha, i, destaques, base) {
  const ranking = linha.porAno[i].filter((l) => destaques.includes(l.clube));
  const itens = ranking.map((l) => `<li>${htmlEscudo(base.clubes.get(l.clube), 16)}`
    + `<span><b>${escaparHtml(l.clube)}</b> — ${l.posicao}º (${formatarPontos(l.total)} pts)</span></li>`).join('');
  return `<div class="lt-quadro-ano">Ano ${linha.anos[i]}</div>`
    + (itens ? `<ul>${itens}</ul>` : '<p>Escolha clubes abaixo para ver as posições.</p>');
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

function textoLimite(n) {
  if (n > LIMITE_DESTAQUES) return `Escolha até ${LIMITE_DESTAQUES} clubes para comparar: com ${n} destacados as linhas ficam difíceis de seguir.`;
  return `Escolha até ${LIMITE_DESTAQUES} clubes para comparar.`;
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

// Na tabela, a coluna do ano marcado à vista (descontando a coluna fixa dos nomes).
function manterColunaVisivel(caixa, ano) {
  const th = caixa.querySelector(`th[data-ano="${ano}"]`);
  const lado = caixa.querySelector('.tp-canto');
  if (!th || !lado) return;
  const esq = th.offsetLeft - lado.offsetWidth;
  const dir = th.offsetLeft + th.offsetWidth;
  if (esq < caixa.scrollLeft || dir > caixa.scrollLeft + caixa.clientWidth) {
    caixa.scrollLeft = th.offsetLeft - lado.offsetWidth - (caixa.clientWidth - lado.offsetWidth) / 2;
  }
}

// Dica flutuante (células da tabela e trechos da faixa de líderes), acima do alvo, dentro da aba.
function mostrarDica(el, alvo) {
  const dica = el.querySelector('.lt-dica');
  dica.textContent = alvo.dataset.dica;
  dica.hidden = false;
  const r = alvo.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  const largura = dica.offsetWidth;
  const esquerda = Math.min(Math.max(4, r.left - b.left + r.width / 2 - largura / 2), el.clientWidth - largura - 4);
  const acima = r.top - b.top - dica.offsetHeight - 6;
  dica.style.left = `${Math.round(esquerda)}px`;
  dica.style.top = `${Math.round(acima >= 0 ? acima : r.bottom - b.top + 6)}px`;
}
const esconderDica = (el) => { el.querySelector('.lt-dica').hidden = true; };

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

// Índice do ano de destino para ← → Home End (sem ano marcado, ← vai ao último e → ao primeiro); undefined para outras teclas.
function indiceDaTecla(tecla, atual, ultimo) {
  const destino = {
    ArrowLeft: atual < 0 ? ultimo : atual - 1,
    ArrowRight: atual < 0 ? 0 : atual + 1,
    Home: 0,
    End: ultimo,
  }[tecla];
  return destino === undefined ? undefined : Math.min(ultimo, Math.max(0, destino));
}

function alternar(destaques, clube) {
  return destaques.includes(clube) ? destaques.filter((c) => c !== clube) : [...destaques, clube];
}

function renderTabela(el, linha, estado, base, aoMudar) {
  const caixa = el.querySelector('.tp-caixa');
  const { destaques, anoMarcado } = estado;
  const rolagem = caixa.scrollLeft;
  if (trocar(caixa, htmlTabelaPosicoes({ linha, destaques, base, anoMarcado }))) {
    // Dados novos: começa no último ano (a ordem das linhas é a dele); senão, mantém a rolagem do leitor.
    caixa.scrollLeft = linhaDaTabela.get(caixa) === linha ? rolagem : caixa.scrollWidth;
    linhaDaTabela.set(caixa, linha);
  }
  if (anoMarcado !== null && anoMarcado !== marcadoDesenhado.get(el)) manterColunaVisivel(caixa, anoMarcado);
  marcadoDesenhado.set(el, anoMarcado);

  caixa.onclick = (e) => {
    const b = e.target.closest('button.tp-clube');
    if (b) {
      aoMudar({ destaques: alternar(destaques, b.dataset.tpClube) });
      return;
    }
    const td = e.target.closest('td[data-ano]');
    if (!td) return;
    const ano = Number(td.dataset.ano);
    marcadoDesenhado.set(el, ano); // já está à vista: não rola a tabela por causa do próprio toque
    aoMudar({ anoMarcado: ano });
    const nova = caixa.querySelector(`tr[data-clube="${CSS.escape(td.parentElement.dataset.clube)}"] td[data-ano="${ano}"]`);
    if (nova) mostrarDica(el, nova);
  };
  caixa.onpointerover = (e) => {
    const td = e.target.closest('td[data-dica]');
    if (td && e.pointerType === 'mouse') mostrarDica(el, td);
  };
  // Teclado (tabela focada): ← → Home End marcam o ano, a coluna vem à vista, a dica mostra o primeiro destacado
  // (ou o 1º da tabela) e o leitor de tela ouve as posições dos destacados.
  caixa.onkeydown = (e) => {
    const i = indiceDaTecla(e.key, linha.anos.indexOf(anoMarcado), linha.anos.length - 1);
    if (i === undefined) return;
    e.preventDefault();
    const ano = linha.anos[i];
    aoMudar({ anoMarcado: ano });
    const clube = linha.porAno.at(-1).find((l) => destaques.includes(l.clube))?.clube ?? linha.porAno.at(-1)[0].clube;
    const td = caixa.querySelector(`tr[data-clube="${CSS.escape(clube)}"] td[data-ano="${ano}"]`);
    if (td) mostrarDica(el, td);
    el.querySelector('.lt-anuncio').textContent = textoAnuncio(linha, i, destaques);
  };
  caixa.onpointerleave = () => esconderDica(el);
  // Rolar a tabela esconde a dica (mas não o redesenho, que devolve a mesma rolagem).
  let rolagemVista = caixa.scrollLeft;
  caixa.onscroll = () => {
    if (Math.abs(caixa.scrollLeft - rolagemVista) > 1) esconderDica(el);
    rolagemVista = caixa.scrollLeft;
  };
}

function renderLinhas(el, linha, estado, base, aoMudar) {
  const caixa = el.querySelector('.lt-caixa');
  const tela = el.querySelector('.lt-tela');
  const quadro = el.querySelector('.lt-quadro');
  const { destaques, anoMarcado, anoSobMouse } = estado;
  const anoMostrado = anoSobMouse ?? anoMarcado;
  const { anos } = linha;
  const { largura, compacto } = larguraDoGrafico(caixa.clientWidth || LARGURA_SEM_MEDIDA, anos.length);
  const g = geometria(largura, anos.length, compacto, linha.porAno[0].length);

  const rolagem = caixa.scrollLeft;
  tela.style.width = `${largura}px`;
  el.querySelector('.lt-svg').innerHTML = svgGraficoLinhas({ linha, destaques, base, anoMarcado: anoMostrado, largura, compacto });
  caixa.scrollLeft = rolagem;
  // Quando o gráfico rola dentro da caixa (celular), o quadro fica abaixo dele em vez de cobrir a parte visível.
  const estreito = largura > caixa.clientWidth;
  el.querySelector('.lt-area').classList.toggle('lt-estreito', estreito);

  if (anoMarcado !== null && anoMarcado !== marcadoDesenhado.get(el)) manterVisivel(caixa, g.x(anos.indexOf(anoMarcado)));
  marcadoDesenhado.set(el, anoMarcado);
  const iMostrado = anos.indexOf(anoMostrado);
  if (iMostrado < 0) {
    quadro.replaceChildren();
  } else {
    quadro.innerHTML = htmlQuadro(linha, iMostrado, destaques, base);
    if (estreito) quadro.style.left = '';
    else posicionarQuadro(quadro, caixa, g.x(iMostrado));
  }
  trocar(el.querySelector('.lt-legenda'), htmlLegenda(linha, destaques, base));

  const anoNoPonteiro = (e) => anos[g.indice(e.clientX - el.querySelector('svg.gl-grafico').getBoundingClientRect().left)];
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
    const i = indiceDaTecla(e.key, iMostrado, anos.length - 1);
    if (i === undefined) return;
    e.preventDefault();
    aoMudar({ anoMarcado: anos[i], anoSobMouse: null });
    el.querySelector('.lt-anuncio').textContent = textoAnuncio(linha, i, destaques);
  };
  el.querySelector('.lt-legenda').onclick = (e) => {
    const b = e.target.closest('button[data-clube]');
    if (b) aoMudar({ destaques: alternar(destaques, b.dataset.clube) });
  };
}

// estado: { destaques, anoMarcado, anoSobMouse, opcoes: { de, ate, contagem, incluirEstaduais, incluirTorcida, visao } }.
// aoMudar recebe { destaques?, anoMarcado?, anoSobMouse?, lt? } (lt: mudanças nas opções da aba).
export function renderLinhaDoTempo(el, linha, estado, base, aoMudar) {
  if (!el.querySelector('.lt-controles')) montarEsqueleto(el);
  const op = estado.opcoes;
  const controles = el.querySelector('.lt-controles');
  trocar(controles, htmlControles(op, base));
  const lideres = el.querySelector('.lt-lideres');
  trocar(lideres, htmlLideres({ linha, base, largura: lideres.clientWidth || LARGURA_SEM_MEDIDA }));
  trocar(el.querySelector('.lt-visoes'), segmento('Ver como', 'visao', op.visao, VISOES));

  for (const v of el.querySelectorAll('.lt-vista')) v.hidden = v.dataset.vista !== op.visao;
  if (op.visao === 'linhas') renderLinhas(el, linha, estado, base, aoMudar);
  else renderTabela(el, linha, estado, base, aoMudar);
  const limite = el.querySelector('.lt-limite');
  limite.textContent = textoLimite(estado.destaques.length);
  limite.classList.toggle('lt-alerta', estado.destaques.length > LIMITE_DESTAQUES);
  limite.hidden = op.visao !== 'linhas'; // o limite só importa nas linhas
  atualizarCorrida(el, linha, base, estado.anoMarcado, aoMudar);

  controles.onclick = (e) => {
    const preset = e.target.closest('[data-preset]');
    if (preset) {
      const p = presetsDoPeriodo(base.primeiroAno, base.ultimoAno).find((x) => x.id === preset.dataset.preset);
      aoMudar({ lt: { de: p.de, ate: p.ate } });
      return;
    }
    // "Só dentro do período" desliga estaduais e torcida (não têm ano: pesariam igual em todos os anos);
    // voltar aos pontos acumulados devolve os dois ao que a fórmula diz. O leitor pode religar à mão.
    const contagem = e.target.closest('[data-contagem]')?.dataset.contagem;
    if (contagem && contagem !== op.contagem) {
      const extras = contagem === 'periodo' ? false : null;
      aoMudar({ lt: { contagem, estaduais: extras, torcida: extras } });
    }
  };
  controles.onchange = (e) => {
    const t = e.target;
    if (t.matches('select[data-lt-periodo]')) {
      const de = Number(controles.querySelector('[data-lt-periodo="de"]').value);
      const ate = Number(controles.querySelector('[data-lt-periodo="ate"]').value);
      aoMudar({ lt: normalizarIntervalo(de, ate, base.primeiroAno, base.ultimoAno) });
    } else if (t.matches('input[data-lt-extra]')) {
      aoMudar({ lt: { [t.dataset.ltExtra === 'est' ? 'estaduais' : 'torcida']: t.checked } });
    }
  };
  el.querySelector('.lt-visoes').onclick = (e) => {
    const b = e.target.closest('[data-visao]');
    if (b && b.dataset.visao !== op.visao) aoMudar({ lt: { visao: b.dataset.visao } });
  };
  lideres.onpointerover = (e) => {
    const seg = e.target.closest('[data-dica]');
    if (seg) mostrarDica(el, seg);
  };
  lideres.onclick = lideres.onpointerover;
  lideres.onpointerleave = () => esconderDica(el);
}
