// Corrida de barras: o ranking de um ano em barras horizontais, com régua de anos e animação ano a ano.
// As barras são fixas por clube; a reordenação é só CSS (--ordem → transform), então a troca de ano desliza.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCores } from './graficoPosicoes.js';

const PASSO_MS = 400;

// Barras do ano na ordem das posições: fração da largura em relação ao maior total do ano
// (0 para total zero ou negativo, que ganham a barra mínima do CSS).
export function barrasDoAno(ranking) {
  const maior = Math.max(0, ...ranking.map((l) => l.total));
  return ranking.map((l) => ({
    clube: l.clube,
    posicao: l.posicao,
    total: l.total,
    negativo: l.total < 0,
    fracao: maior > 0 && l.total > 0 ? l.total / maior : 0,
  }));
}

// "1º Santos" ou "3 empatados em 1º".
function textoLider(barras) {
  const lideres = barras.filter((b) => b.posicao === 1);
  return lideres.length === 1 ? `1º ${lideres[0].clube}` : `${lideres.length} empatados em 1º`;
}

const BOTAO = {
  parado: '<span aria-hidden="true">▶</span> Ver a corrida',
  tocando: '<span aria-hidden="true">❚❚</span> Pausar',
};

function htmlBarra(clube) {
  const nome = escaparHtml(clube.nome);
  return `<div class="cr-linha" data-clube="${nome}" style="${escaparHtml(estiloCores(clube))}">`
    + '<span class="cr-pos"></span>'
    + `<span class="cr-clube">${htmlEscudo(clube, 20)}<span class="cr-nome">${nome}</span>`
    + `<span class="cr-sigla">${escaparHtml(clube.sigla)}</span></span>`
    + '<span class="cr-trilho"><span class="cr-barra"></span><span class="cr-pts"></span></span></div>';
}

export function criarCorrida(el, { linha, base, aoAno }) {
  const { anos, porAno } = linha;
  const ultimo = anos.length - 1;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clubes = porAno[ultimo].map((l) => base.clubes.get(l.clube));

  el.innerHTML = '<div class="cr-controles">'
    + (semMovimento ? '' : `<button type="button" class="btn primary cr-tocar" data-acao="corrida">${BOTAO.parado}</button>`)
    + '<div class="cr-ano" aria-hidden="true"></div>'
    + `<div class="cr-regua"><input type="range" data-acao="regua-ano" min="${anos[0]}" max="${anos[ultimo]}" step="1" `
    + `value="${anos[ultimo]}" aria-label="Ano da corrida">`
    + `<div class="cr-limites" aria-hidden="true"><span>${anos[0]}</span><span>${anos[ultimo]}</span></div></div></div>`
    + `<div class="cr-barras" role="img" style="--n:${clubes.length}">${clubes.map(htmlBarra).join('')}</div>`
    + '<p class="vh cr-anuncio" role="status" aria-live="polite"></p>';

  const botao = el.querySelector('[data-acao="corrida"]');
  const regua = el.querySelector('[data-acao="regua-ano"]');
  const rotuloAno = el.querySelector('.cr-ano');
  const caixaBarras = el.querySelector('.cr-barras');
  const anuncio = el.querySelector('.cr-anuncio');
  const linhas = new Map([...el.querySelectorAll('.cr-linha')].map((li) => [li.dataset.clube, {
    li, pos: li.querySelector('.cr-pos'), barra: li.querySelector('.cr-barra'), pts: li.querySelector('.cr-pts'),
  }]));

  let indice = -1;
  let barras = [];
  let tocando = false;
  let temporizador = 0;

  function desenhar(i) {
    indice = i;
    barras = barrasDoAno(porAno[i]);
    barras.forEach((b, ordem) => {
      const l = linhas.get(b.clube);
      l.li.style.setProperty('--ordem', ordem);
      l.pos.textContent = `${b.posicao}º`;
      l.barra.style.setProperty('--f', b.fracao);
      l.barra.classList.toggle('cr-minima', b.fracao === 0);
      l.pts.textContent = formatarPontos(b.total);
      l.pts.classList.toggle('cr-neg', b.negativo);
    });
    const ano = anos[i];
    rotuloAno.textContent = ano;
    regua.value = ano;
    regua.setAttribute('aria-valuetext', `${ano}, ${textoLider(barras)}`);
    caixaBarras.setAttribute('aria-label', `Ranking em ${ano}: `
      + barras.map((b) => `${b.posicao}º ${b.clube} (${formatarPontos(b.total)} pts)`).join(', '));
  }

  // Mostra o ano e avisa quem acompanha (gráfico de posições).
  function irEAvisar(i) {
    desenhar(i);
    aoAno(anos[i]);
  }

  function marcarBotao() {
    if (botao) botao.innerHTML = tocando ? BOTAO.tocando : BOTAO.parado;
  }

  function parar(texto) {
    if (!tocando) return;
    tocando = false;
    clearTimeout(temporizador);
    marcarBotao();
    if (texto) anuncio.textContent = `${texto} em ${anos[indice]}: ${textoLider(barras)}.`;
  }

  function passo() {
    if (indice < ultimo) irEAvisar(indice + 1);
    if (!tocando) return; // aoAno pode ter parado a corrida (redesenho completo da página)
    if (indice >= ultimo) parar('Corrida terminou');
    else temporizador = setTimeout(passo, PASSO_MS);
  }

  function tocar() {
    if (semMovimento || tocando) return;
    tocando = true;
    marcarBotao();
    anuncio.textContent = '';
    if (indice >= ultimo) irEAvisar(0);
    if (tocando) temporizador = setTimeout(passo, PASSO_MS);
  }

  const pausar = () => parar('Corrida pausada');

  function irPara(ano) {
    const i = anos.indexOf(ano);
    if (i >= 0 && i !== indice) desenhar(i);
  }

  botao?.addEventListener('click', () => (tocando ? pausar() : tocar()));
  regua.addEventListener('input', () => {
    pausar();
    const i = anos.indexOf(Number(regua.value));
    if (i >= 0 && i !== indice) irEAvisar(i);
  });

  desenhar(ultimo);

  return {
    tocar,
    pausar,
    irPara,
    destruir() {
      tocando = false;
      clearTimeout(temporizador);
      el.replaceChildren();
    },
  };
}
