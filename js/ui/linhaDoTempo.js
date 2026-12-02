// Aba "Linha do tempo": filtro de período e de contagem, estaduais/torcida próprios, faixa "Líderes por época",
// duas visões (tabela de posições, padrão, e linhas), destaques compartilhados entre elas e corrida com régua de anos.
// Ano mostrado nas linhas: o que está sob o mouse (estado.anoSobMouse) ou, fora dele, o ano marcado
// (estado.anoMarcado: régua, corrida, teclado, toque, clique numa célula), que também é o ano da corrida.
// Dicas flutuantes (a da tabela/faixa e o quadro das linhas) nunca ficam presas: o mouse mostra ao passar e some ao
// sair; toque e teclado abrem (estado.quadroFixo, nas linhas) até um toque fora, Esc, a saída do foco ou uma
// mudança de ano pela régua ou pela corrida, que só marcam o ano (linha vertical ou coluna em destaque).
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCores } from './cores.js';
import { svgGraficoLinhas, larguraDoGrafico, geometria } from './graficoLinhas.js';
import { htmlTabelaPosicoes, textoDica } from './tabelaPosicoes.js';
import { htmlLideres } from './lideres.js';
import { criarCorrida } from './corrida.js';
import { htmlDetalhe } from './linhaDetalhe.js';
import { normalizarIntervalo, presetsDoPeriodo } from '../periodos.js';

const LIMITE_DESTAQUES = 5;
const LARGURA_SEM_MEDIDA = 860;
const INTRO = 'Posição de cada clube no ranking ao fim de cada ano, com a sua fórmula. '
  + 'Escolha o período, veja quem liderou cada época e compare clubes na tabela ou nas linhas. '
  + 'Abaixo, a régua e a corrida mostram o ranking completo de cada ano.';
const NOTA_EXTRAS = 'A torcida e os estaduais de antes do primeiro ano da base não têm ano: entram com o mesmo valor em todos os anos. '
  + 'Os outros estaduais contam no ano da conquista.';
// Ajuda da tabela: no toque (CSS "(hover: none)") só a parte de tocar; com mouse, mouse e teclado.
const AJUDA_TABELA = '<span class="so-toque">Toque no nome de um clube para destacá-lo e toque numa célula para ver o que mudou naquele ano.</span>'
  + '<span class="so-ponteiro">Clique no nome de um clube para destacá-lo. Passe o mouse numa célula para ver os pontos daquele ano '
  + 'e clique para ver o que mudou; com a tabela focada, as setas ← → andam um ano, ↑ ↓ trocam o clube e Enter abre o detalhe.</span>';
const CONVITE = { ponteiro: 'Clique para ver o que mudou', toque: 'Toque para ver o que mudou', teclado: 'Enter mostra o que mudou' };
// Aparelho sem mouse (celular, tablet): os convites dizem "Toque".
const semMouse = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
const PERTO_DO_PONTO = 14; // px na vertical: clique nas linhas a essa distância de um clube abre o detalhe dele
const VISOES = [['tabela', 'Tabela de posições'], ['linhas', 'Linhas']];

const desenhado = new WeakMap(); // elemento -> último HTML posto nele (só troca quando muda, para não perder foco e rolagem)
const corridas = new WeakMap(); // elemento da aba -> { corrida, linha, aoMudar }
const marcadoDesenhado = new WeakMap(); // elemento da aba -> último anoMarcado desenhado
const linhaDaTabela = new WeakMap(); // caixa da tabela -> linha do tempo desenhada (período novo: rola até o último ano)
const dicaAberta = new WeakMap(); // elemento da aba -> { dono, teclado, alvo }: de onde veio a dica flutuante aberta
const ligacoes = new WeakMap(); // elemento da aba -> { aoMudar, quadroFixo } do último desenho (para os ouvintes do documento)
const clubeDoTeclado = new WeakMap(); // elemento da aba -> clube escolhido com ↑ ↓ (tabela: qualquer; linhas: um destacado)
const detalheMostrado = new WeakMap(); // elemento da aba -> "clube|ano" do painel aberto (novo: o foco vai para ele)
const ultimoPonteiro = new WeakMap(); // caixa -> tipo do último ponteiro (o clique do toque não abre a dica)
const pressionado = new WeakMap(); // elemento da aba -> { ano, clube } sob o ponteiro no pointerdown das linhas
const quadroDoTeclado = new WeakMap(); // elemento da aba -> true se o quadro fixo veio das setas (realça o clube escolhido)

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
        aria-label="Tabela de posições por ano. Com a tabela focada, as setas ← → escolhem o ano, ↑ ↓ o clube e Enter mostra o que mudou."></div>
      <p class="lt-ajuda">${AJUDA_TABELA}</p>
    </div>
    <div class="lt-vista" data-vista="linhas">
      <div class="lt-area">
        <div class="lt-caixa" tabindex="0" data-acao="grafico" role="group"
          aria-label="Gráfico de linhas das posições por ano. Com o gráfico focado, as setas ← → escolhem o ano, ↑ ↓ o clube destacado e Enter mostra o que mudou.">
          <div class="lt-tela"><div class="lt-svg"></div></div>
        </div>
        <div class="lt-quadro"></div>
      </div>
      <div class="lt-legenda" role="group" aria-label="Destacar clubes no gráfico"></div>
    </div>
    <p class="lt-limite"></p>
    <section class="lt-detalhe" role="region" aria-labelledby="lt-detalhe-titulo" tabindex="-1" hidden></section>
    <p class="vh lt-anuncio" role="status" aria-live="polite"></p>
    <div class="lt-dica" role="tooltip" hidden></div>
    <section class="lt-corrida" aria-label="Corrida ano a ano"></section>`;
  ligarDispensa(el);
}

// Fecha a dica e o quadro fixo (toque/teclado). `exceto`: alvo de um toque, que não fecha a dica do próprio dono.
function dispensarDicas(el, exceto = null) {
  const dica = dicaAberta.get(el);
  if (dica && !(exceto && dica.dono.contains(exceto))) esconderDica(el);
  const atual = ligacoes.get(el);
  if (atual?.quadroFixo && !(exceto && el.querySelector('.lt-caixa').contains(exceto))) atual.aoMudar({ quadroFixo: false });
}

// Toque ou clique fora e Esc fecham as dicas (uma vez por aba: os ouvintes leem o último desenho em `ligacoes`).
function ligarDispensa(el) {
  const doc = el.ownerDocument;
  doc.addEventListener('pointerdown', (e) => {
    if (!el.hidden) dispensarDicas(el, e.target instanceof Node ? e.target : null);
  }, true);
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.hidden) dispensarDicas(el);
  });
  // Teclado: a dica da tabela e o quadro das linhas valem enquanto a própria caixa tem o foco
  // (Tab para os nomes dos clubes, dentro da tabela, também fecha). Não há `onfocusout` como propriedade.
  const tabela = el.querySelector('.tp-caixa');
  tabela.addEventListener('focusout', (e) => {
    if (e.target === tabela && dicaAberta.get(el)?.teclado) esconderDica(el);
  });
  const grafico = el.querySelector('.lt-caixa');
  grafico.addEventListener('focusout', (e) => {
    const atual = ligacoes.get(el);
    if (e.target === grafico && atual?.quadroFixo) atual.aoMudar({ quadroFixo: false });
  });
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
// foco: clube escolhido pelo teclado (realçado); convite: como abrir o detalhe ('ponteiro', 'toque' ou 'teclado').
function htmlQuadro(linha, i, destaques, base, foco, convite) {
  const ranking = linha.porAno[i].filter((l) => destaques.includes(l.clube));
  const itens = ranking.map((l) => `<li${l.clube === foco ? ' class="lt-quadro-foco"' : ''}>${htmlEscudo(base.clubes.get(l.clube), 16)}`
    + `<span><b>${escaparHtml(l.clube)}</b> — ${l.posicao}º (${formatarPontos(l.total)} pts)</span></li>`).join('');
  const dica = {
    teclado: '↑ ↓ escolhem o clube; Enter mostra o que mudou',
    toque: 'Toque num ponto para ver o que mudou',
  }[convite] ?? 'Clique num ponto para ver o que mudou';
  return `<div class="lt-quadro-ano">Ano ${linha.anos[i]}</div>`
    + (itens ? `<ul>${itens}</ul><p class="lt-quadro-dica">${dica}</p>` : '<p>Escolha clubes abaixo para ver as posições.</p>');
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
// dono: a caixa de onde ela veio (toque dentro dele não a fecha); teclado: aberta pelas setas (some quando o foco sai).
function mostrarDica(el, alvo, dono, teclado = false) {
  dicaAberta.set(el, { dono, teclado, alvo });
  const dica = el.querySelector('.lt-dica');
  dica.textContent = alvo.dataset.dica;
  if (alvo.matches('td')) {
    const convite = document.createElement('small');
    convite.className = 'lt-dica-convite';
    convite.textContent = teclado ? CONVITE.teclado : semMouse() ? CONVITE.toque : CONVITE.ponteiro;
    dica.append(convite);
  }
  dica.hidden = false;
  const r = alvo.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  const largura = dica.offsetWidth;
  const esquerda = Math.min(Math.max(4, r.left - b.left + r.width / 2 - largura / 2), el.clientWidth - largura - 4);
  const acima = r.top - b.top - dica.offsetHeight - 6;
  dica.style.left = `${Math.round(esquerda)}px`;
  dica.style.top = `${Math.round(acima >= 0 ? acima : r.bottom - b.top + 6)}px`;
}
function esconderDica(el) {
  el.querySelector('.lt-dica').hidden = true;
  dicaAberta.delete(el);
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
      // A régua e a corrida só marcam o ano: nenhuma dica fica aberta apontando para outro ano.
      aoAno: (ano) => {
        esconderDica(el);
        atual.aoMudar({ anoMarcado: ano, quadroFixo: false });
      },
    });
    corridas.set(el, atual);
  }
  atual.aoMudar = aoMudar;
  atual.corrida.irPara(anoMarcado ?? linha.anos.at(-1));
}

// Para a corrida da aba (fórmula, competição ou aba mudaram), sem timer pendente, e fecha a dica flutuante.
export function pararCorrida(el) {
  corridas.get(el)?.corrida.pausar();
  if (el.querySelector('.lt-dica')) esconderDica(el);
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
      esconderDica(el);
      aoMudar({ destaques: alternar(destaques, b.dataset.tpClube) });
      return;
    }
    const td = e.target.closest('td[data-ano]');
    if (!td || e.button !== 0) return;
    // Clique ou toque numa célula marca o ano e abre o "Detalhe do ano" daquele clube; o mouse continua com a dica
    // (some quando ele sai), o toque não abre dica por cima do painel.
    const ano = Number(td.dataset.ano);
    const clube = td.parentElement.dataset.clube;
    marcadoDesenhado.set(el, ano); // já está à vista: não rola a tabela por causa do próprio toque
    clubeDoTeclado.set(el, clube);
    aoMudar({ anoMarcado: ano, detalhe: { clube, ano, origem: 'tabela' } });
    const nova = caixa.querySelector(`tr[data-clube="${CSS.escape(clube)}"] td[data-ano="${ano}"]`);
    if (nova && ultimoPonteiro.get(caixa) === 'mouse') mostrarDica(el, nova, caixa);
  };
  caixa.onpointerdown = (e) => ultimoPonteiro.set(caixa, e.pointerType);
  // Só movimento real do mouse abre a dica (redesenhar a tabela sob o cursor, ou um toque, não abre).
  caixa.onpointermove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const td = e.target.closest('td[data-dica]');
    if (td) {
      if (dicaAberta.get(el)?.alvo !== td) mostrarDica(el, td, caixa);
    } else if (dicaAberta.get(el)?.dono === caixa) {
      esconderDica(el);
    }
  };
  // Teclado (tabela focada): ← → Home End marcam o ano, a coluna vem à vista, a dica mostra o clube escolhido
  // (de início o primeiro destacado, ou o 1º da tabela) e o leitor de tela ouve as posições dos destacados.
  // ↑ ↓ trocam o clube (anunciado) e Enter abre o "Detalhe do ano" dele.
  caixa.onkeydown = (e) => {
    if (e.target !== caixa) return; // teclas nos nomes dos clubes são dos botões
    const ordem = linha.porAno.at(-1).map((l) => l.clube);
    const padrao = ordem.find((c) => destaques.includes(c)) ?? ordem[0];
    const atual = ordem.includes(clubeDoTeclado.get(el)) ? clubeDoTeclado.get(el) : padrao;
    const iAno = linha.anos.indexOf(anoMarcado);
    const mostrar = (clube, ano) => {
      const td = caixa.querySelector(`tr[data-clube="${CSS.escape(clube)}"] td[data-ano="${ano}"]`);
      if (td) mostrarDica(el, td, caixa, true);
    };
    if (e.key === 'Enter') {
      e.preventDefault();
      const ano = anoMarcado ?? linha.anos.at(-1);
      aoMudar({ anoMarcado: ano, detalhe: { clube: atual, ano, origem: 'tabela' } });
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const k = Math.min(ordem.length - 1, Math.max(0, ordem.indexOf(atual) + (e.key === 'ArrowDown' ? 1 : -1)));
      const clube = ordem[k];
      const ano = anoMarcado ?? linha.anos.at(-1);
      clubeDoTeclado.set(el, clube);
      if (anoMarcado === null) aoMudar({ anoMarcado: ano });
      mostrar(clube, ano);
      const l = linha.porAno[linha.anos.indexOf(ano)].find((x) => x.clube === clube);
      el.querySelector('.lt-anuncio').textContent = `${textoDica(clube, l, ano)}. Enter mostra o que mudou.`;
      return;
    }
    const i = indiceDaTecla(e.key, iAno, linha.anos.length - 1);
    if (i === undefined) return;
    e.preventDefault();
    const ano = linha.anos[i];
    aoMudar({ anoMarcado: ano });
    mostrar(atual, ano);
    el.querySelector('.lt-anuncio').textContent = textoAnuncio(linha, i, destaques);
  };
  // O mouse saiu (o toque também dispara isto, antes do clique que abre a dica dele).
  caixa.onpointerleave = () => {
    if (dicaAberta.get(el)?.dono === caixa) esconderDica(el);
  };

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
  const { destaques, anoMarcado, anoSobMouse, quadroFixo } = estado;
  const anoMostrado = anoSobMouse ?? anoMarcado; // linha vertical
  const anoDoQuadro = anoSobMouse ?? (quadroFixo ? anoMarcado : null);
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
  const iQuadro = anos.indexOf(anoDoQuadro);
  // Clube escolhido com ↑ ↓: um destacado (de início o mais bem colocado no ano marcado).
  const destacadosNoAno = (i) => linha.porAno[i].filter((l) => destaques.includes(l.clube)).map((l) => l.clube);
  const clubeEscolhido = (i) => {
    const lista = destacadosNoAno(i);
    return lista.includes(clubeDoTeclado.get(el)) ? clubeDoTeclado.get(el) : lista[0] ?? null;
  };
  const doTeclado = anoSobMouse === null && quadroDoTeclado.get(el) === true;
  // Quadro sem mouse em cima e sem teclado: veio de um toque.
  const convite = doTeclado ? 'teclado' : anoSobMouse === null || semMouse() ? 'toque' : 'ponteiro';
  if (iQuadro < 0) {
    quadro.replaceChildren();
  } else {
    quadro.innerHTML = htmlQuadro(linha, iQuadro, destaques, base, doTeclado ? clubeEscolhido(iQuadro) : null, convite);
    if (estreito) quadro.style.left = '';
    else posicionarQuadro(quadro, caixa, g.x(iQuadro));
  }
  trocar(el.querySelector('.lt-legenda'), htmlLegenda(linha, destaques, base));

  const svgRet = () => el.querySelector('svg.gl-grafico').getBoundingClientRect();
  const anoNoPonteiro = (e) => anos[g.indice(e.clientX - svgRet().left)];
  // Destacado cujo ponto (no ano sob o ponteiro) está a até PERTO_DO_PONTO px na vertical; o mais perto ganha.
  const clubeNoPonteiro = (e, ano) => {
    const i = anos.indexOf(ano);
    const y = e.clientY - svgRet().top;
    let melhor = null;
    for (const l of linha.porAno[i]) {
      if (!destaques.includes(l.clube)) continue;
      const d = Math.abs(g.y(l.posicao) - y);
      if (d <= PERTO_DO_PONTO && (!melhor || d < melhor.d)) melhor = { clube: l.clube, d };
    }
    return melhor?.clube ?? null;
  };
  // Mouse passando só mostra o ano; clique, toque e arrasto com o dedo marcam (e levam a régua junto).
  // O quadro do mouse some quando ele sai; o do toque fica até um toque fora, Esc ou a régua/corrida mudar o ano.
  caixa.onpointerdown = (e) => {
    if (e.button !== 0) return; // botão direito ou do meio: nem marca o ano nem abre o detalhe
    const ano = anoNoPonteiro(e);
    const mouse = e.pointerType === 'mouse';
    // No toque, sem os eventos de mouse de compatibilidade (o mousedown deles tiraria o foco do painel aberto
    // no pointerup); o foco vem para o gráfico aqui mesmo, como no clique do mouse.
    if (!mouse) {
      e.preventDefault();
      caixa.focus({ preventScroll: true });
    }
    pressionado.set(el, { ano, clube: clubeNoPonteiro(e, ano) });
    quadroDoTeclado.set(el, false);
    marcadoDesenhado.set(el, ano); // já está à vista: não rola a caixa por causa do próprio toque
    aoMudar({ anoMarcado: ano, anoSobMouse: mouse ? ano : null, quadroFixo: !mouse });
  };
  // Clique ou toque (sem arrastar) num ponto de um destacado abre o "Detalhe do ano". É no pointerup porque o
  // pointerdown redesenha o gráfico, e o navegador não dispara o clique quando o alvo do mousedown sumiu.
  caixa.onpointerup = (e) => {
    const inicio = pressionado.get(el);
    pressionado.delete(el);
    if (e.button !== 0) return;
    const ano = anoNoPonteiro(e);
    const clube = clubeNoPonteiro(e, ano);
    if (!inicio || !clube || inicio.ano !== ano || inicio.clube !== clube) return;
    clubeDoTeclado.set(el, clube);
    aoMudar({ anoMarcado: ano, quadroFixo: false, detalhe: { clube, ano, origem: 'linhas' } });
  };
  caixa.onpointercancel = () => pressionado.delete(el);
  caixa.onpointermove = (e) => {
    const ano = anoNoPonteiro(e);
    if (e.pointerType === 'mouse') {
      if (ano !== anoSobMouse) aoMudar({ anoSobMouse: ano });
    } else if (e.pressure > 0 && ano !== anoMarcado) {
      marcadoDesenhado.set(el, ano);
      aoMudar({ anoMarcado: ano, quadroFixo: true });
    }
  };
  caixa.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && anoSobMouse !== null) aoMudar({ anoSobMouse: null });
  };
  // Teclado: ← → Home End marcam o ano (quadro e anúncio), ↑ ↓ escolhem um destacado e Enter abre o detalhe dele.
  caixa.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const i = iMostrado >= 0 ? iMostrado : anos.length - 1;
      const atual = clubeEscolhido(i);
      if (!atual) return;
      quadroDoTeclado.set(el, true);
      if (e.key === 'Enter') {
        aoMudar({ anoMarcado: anos[i], anoSobMouse: null, quadroFixo: false, detalhe: { clube: atual, ano: anos[i], origem: 'linhas' } });
        return;
      }
      const lista = destacadosNoAno(i);
      const clube = lista[Math.min(lista.length - 1, Math.max(0, lista.indexOf(atual) + (e.key === 'ArrowDown' ? 1 : -1)))];
      clubeDoTeclado.set(el, clube);
      aoMudar({ anoMarcado: anos[i], anoSobMouse: null, quadroFixo: true });
      const l = linha.porAno[i].find((x) => x.clube === clube);
      el.querySelector('.lt-anuncio').textContent = `${textoDica(clube, l, anos[i])}. Enter mostra o que mudou.`;
      return;
    }
    const i = indiceDaTecla(e.key, iMostrado, anos.length - 1);
    if (i === undefined) return;
    e.preventDefault();
    quadroDoTeclado.set(el, true);
    aoMudar({ anoMarcado: anos[i], anoSobMouse: null, quadroFixo: true });
    el.querySelector('.lt-anuncio').textContent = textoAnuncio(linha, i, destaques);
  };

  el.querySelector('.lt-legenda').onclick = (e) => {
    const b = e.target.closest('button[data-clube]');
    if (b) aoMudar({ destaques: alternar(destaques, b.dataset.clube) });
  };
}

// Painel "Detalhe do ano" (detalhe: { clube, ano, origem, dados } ou null). Aberto para um clube/ano novo,
// recebe o foco; fechar (botão ou Esc) devolve o foco à caixa de onde ele veio (tabela ou gráfico).
function renderDetalhe(el, detalhe, base, aoMudar) {
  const painel = el.querySelector('.lt-detalhe');
  if (!detalhe?.dados) {
    painel.hidden = true;
    trocar(painel, '');
    detalheMostrado.delete(el);
    return;
  }
  trocar(painel, htmlDetalhe(detalhe.dados, base, { deAmigo: Boolean(detalhe.deAmigo) }));
  painel.hidden = false;
  const chave = `${detalhe.clube}|${detalhe.ano}`;
  if (detalheMostrado.get(el) !== chave) {
    detalheMostrado.set(el, chave);
    painel.focus({ preventScroll: true });
    // Só o topo do painel vem à vista (pulo mínimo, para seguir clicando na tabela ou no gráfico).
    painel.querySelector('.ltd-topo').scrollIntoView({ block: 'nearest' });
  }
  const fechar = () => {
    aoMudar({ detalhe: null });
    el.querySelector(detalhe.origem === 'linhas' ? '.lt-caixa' : '.tp-caixa')?.focus();
  };
  painel.onclick = (e) => {
    if (e.target.closest('[data-acao="fechar-detalhe"]')) fechar();
  };
  painel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
    }
  };
}

// estado: { destaques, anoMarcado, anoSobMouse, quadroFixo, detalhe, opcoes: { de, ate, contagem, incluirEstaduais, incluirTorcida, visao } }.
// aoMudar recebe { destaques?, anoMarcado?, anoSobMouse?, quadroFixo?, detalhe?, lt? } (lt: mudanças nas opções da aba;
// detalhe: { clube, ano, origem } para abrir o painel, null para fechar).
export function renderLinhaDoTempo(el, linha, estado, base, aoMudar) {
  if (!el.querySelector('.lt-controles')) montarEsqueleto(el);
  // Vendo a fórmula de um link: "esta fórmula", não "a sua".
  const intro = estado.deAmigo ? INTRO.replace('com a sua fórmula', 'com esta fórmula') : INTRO;
  if (el.querySelector('.lt-intro').textContent !== intro) el.querySelector('.lt-intro').textContent = intro;
  ligacoes.set(el, { aoMudar, quadroFixo: Boolean(estado.quadroFixo) && estado.opcoes.visao === 'linhas' });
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
  renderDetalhe(el, estado.detalhe, base, aoMudar);

  controles.onclick = (e) => {
    const preset = e.target.closest('[data-preset]');
    if (preset) {
      const p = presetsDoPeriodo(base.primeiroAno, base.ultimoAno).find((x) => x.id === preset.dataset.preset);
      aoMudar({ lt: { de: p.de, ate: p.ate } });
      return;
    }
    // "Só dentro do período" desliga a torcida (não tem ano: pesaria igual em todos os anos); os estaduais seguem a
    // fórmula e contam só os títulos de dentro do período. Voltar aos pontos acumulados devolve a torcida ao que a
    // fórmula diz. O leitor pode religar à mão.
    const contagem = e.target.closest('[data-contagem]')?.dataset.contagem;
    if (contagem && contagem !== op.contagem) {
      aoMudar({ lt: { contagem, estaduais: null, torcida: contagem === 'periodo' ? false : null } });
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
    if (seg) mostrarDica(el, seg, lideres);
  };
  lideres.onclick = lideres.onpointerover;
  lideres.onpointerleave = () => {
    if (dicaAberta.get(el)?.dono === lideres) esconderDica(el);
  };
}
