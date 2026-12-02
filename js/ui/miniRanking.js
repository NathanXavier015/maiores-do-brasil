// Mini-ranking do celular: enquanto o painel da fórmula está na tela (e o ranking não), uma barra fixa no topo mostra
// o top 3 da visão atual (escudo, pontos e quanto cada um subiu ou caiu desde a última mudança), o time do coração
// se estiver fora do top 3, e "Ver ranking completo ↑". No desktop o painel já fica ao lado da tabela: a barra não aparece.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';

export const TELA_ESTREITA = '(max-width: 980px)';
const FOLGA = 12; // espaço entre a barra e o campo em edição

function seta(d) {
  if (d > 0) return `<span class="delta up">▲${d}</span>`;
  if (d < 0) return `<span class="delta down">▼${-d}</span>`;
  return '';
}

function variacao(d) {
  if (d > 0) return `, subiu ${d}`;
  if (d < 0) return `, caiu ${-d}`;
  return '';
}

// Variação de posição desde antes da última mudança na fórmula (null se não houver comparação).
const delta = (antes, l) => (antes && antes.has(l.clube) ? antes.get(l.clube) - l.posicao : 0);

function item(l, base, antes, meu) {
  const d = delta(antes, l);
  return `<li class="mini-item${meu ? ' mini-meu' : ''}" data-clube="${escaparHtml(l.clube)}"`
    + ` aria-label="${l.posicao}º ${escaparHtml(l.clube)}, ${formatarPontos(l.total)} pontos${variacao(d)}">`
    + `${htmlEscudo(base.clubes.get(l.clube), 20)}<span class="mini-txt" aria-hidden="true">`
    + `<span class="mini-pos">${meu ? '<span class="mini-cor">♥</span>' : ''}${l.posicao}º${seta(d)}</span>`
    + `<b>${formatarPontos(l.total)}</b></span></li>`;
}

// dados: { linhas (ranking da visão atual), antes: Map clube -> posição antes da última mudança | null, base, meuTime, rotulo }
export function renderMiniRanking(el, { linhas, antes, base, meuTime, rotulo }) {
  const top = linhas.slice(0, 3);
  const meu = meuTime && !top.some((l) => l.clube === meuTime) ? linhas.find((l) => l.clube === meuTime) : null;
  const html = `<div class="mini-in"><div class="mini-topo"><span class="mini-rot">${escaparHtml(rotulo)}</span>`
    + '<button type="button" class="mini-ver" data-acao="ver-ranking">Ver ranking completo <span aria-hidden="true">↑</span></button></div>'
    + `<ol class="mini-lista${meu ? ' com-meu' : ''}">${top.map((l) => item(l, base, antes, false)).join('')}${meu ? item(meu, base, antes, true) : ''}</ol></div>`;
  if (el.dataset.html === html) return;
  const mudou = el.dataset.html !== undefined;
  el.dataset.html = html;
  el.innerHTML = html;
  if (mudou && antes) {
    // Pisca de leve para mostrar que o ranking acabou de mudar.
    el.classList.remove('mudou');
    void el.offsetWidth;
    el.classList.add('mudou');
  }
}

// Mostra a barra só no celular, com o painel na tela e sem o ranking à vista; nunca por cima do campo em edição.
// painel: o painel da fórmula; ranking: elementos do ranking (se algum estiver à vista, a barra some).
export function ligarMiniRanking(el, { painel, ranking, aoVerRanking }) {
  const estreita = window.matchMedia?.(TELA_ESTREITA);
  const visiveis = new Map();
  let painelNaTela = false;

  const atualizar = () => {
    const mostrar = Boolean(estreita?.matches) && painelNaTela && ![...visiveis.values()].some(Boolean);
    if (el.hidden === !mostrar) return;
    el.hidden = !mostrar;
    document.documentElement.classList.toggle('com-mini', mostrar);
    if (mostrar) desviar(document.activeElement);
  };

  // O campo focado não pode ficar atrás da barra: rola o mínimo para ele aparecer logo abaixo.
  const desviar = (alvo) => {
    if (el.hidden || !alvo || !painel.contains(alvo)) return;
    const fundo = el.getBoundingClientRect().bottom;
    const topo = alvo.getBoundingClientRect().top;
    if (topo < fundo + FOLGA) window.scrollBy({ top: topo - fundo - FOLGA, behavior: 'instant' });
  };

  if ('IntersectionObserver' in window) {
    // O painel conta como "na tela" quando o topo dele passa do terço de baixo da janela.
    new IntersectionObserver((es) => {
      for (const e of es) painelNaTela = e.isIntersecting;
      atualizar();
    }, { rootMargin: '0px 0px -30% 0px' }).observe(painel);
    const obs = new IntersectionObserver((es) => {
      for (const e of es) visiveis.set(e.target, e.isIntersecting && e.target.offsetParent !== null);
      atualizar();
    });
    for (const r of ranking) obs.observe(r);
  }
  estreita?.addEventListener?.('change', atualizar);
  painel.addEventListener('focusin', (e) => desviar(e.target));
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-acao="ver-ranking"]')) aoVerRanking();
  });
}
