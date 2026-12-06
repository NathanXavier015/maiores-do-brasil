// Cartões de destaque: pódio (ouro, prata, bronze) e quem mais subiu com a fórmula do usuário (ou, se ninguém subiu,
// o 4º colocado e a distância para o 3º: a distância do líder já está no cartão do 2º).
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';

const titulos = (l) => (l.contagem.titulos === 1 ? '1 título' : `${l.contagem.titulos} títulos`);

// Linha de contexto do 1º e do 3º: na visão de estaduais ou de torcida, o dado do próprio clube.
function contextoDoPodio(linha, base, visao) {
  const clube = base.clubes.get(linha.clube);
  if (visao.competicao === 'est') {
    // Na história toda, todos; num período, só os conquistados nele.
    const n = linha.eventos.filter((e) => e.comp === 'est').length + (visao.modo === 'tudo' || visao.modo === 'ano' ? clube.estaduaisAntes : 0);
    return n === 1 ? '1 título estadual' : `${n} títulos estaduais`;
  }
  if (visao.competicao === 'tor') return `${formatarPontos(clube.torcida)} mi de torcedores`;
  return `${titulos(linha)} nesta visão`;
}

function cartao(classe, rotulo, linha, base, numero, contexto) {
  const clube = linha && base.clubes.get(linha.clube);
  return `<div class="card ${classe}">
    <div class="lbl">${rotulo}</div>
    <div class="who">${clube ? htmlEscudo(clube, 26) : ''}<span>${linha ? escaparHtml(linha.clube) : '—'}</span></div>
    <div class="big">${numero}</div>
    <div class="ctx">${contexto}</div>
  </div>`;
}

// opcoes.deAmigo: vendo a fórmula de um link ("esta fórmula", não "a sua"); opcoes.comparadoA: ano com que as
// posições são comparadas (null = a fórmula do autor).
export function renderCartoes(el, linhas, linhasPadrao, base, visao, opcoes = {}) {
  const posPadrao = new Map(linhasPadrao.map((l) => [l.clube, l.posicao]));
  const [a, b, c, d] = linhas;
  const vantagem = a && b ? a.total - b.total : 0;

  let subiu = null;
  let melhor = 0;
  for (const l of linhas) {
    const d = (posPadrao.get(l.clube) ?? l.posicao) - l.posicao;
    if (d > melhor) { melhor = d; subiu = l; }
  }

  const pts = (l) => (l ? formatarPontos(l.total) : '—');
  el.innerHTML = [
    cartao('p1', '1º lugar', a, base, pts(a), a ? contextoDoPodio(a, base, visao) : ''),
    cartao('p2', '2º lugar', b, base, pts(b), b ? `${formatarPontos(vantagem)} pts atrás do líder` : ''),
    cartao('p3', '3º lugar', c, base, pts(c), c ? contextoDoPodio(c, base, visao) : ''),
    subiu && opcoes.comparadoA
      ? cartao('mv', `Quem mais subiu em relação a ${opcoes.comparadoA}`, subiu, base, `+${melhor}`,
        `posições (${posPadrao.get(subiu.clube)}º em ${opcoes.comparadoA} → ${subiu.posicao}º)`)
      : subiu
      ? cartao('mv', `Quem mais subiu com ${opcoes.deAmigo ? 'esta' : 'a sua'} fórmula`, subiu, base, `+${melhor}`,
        `posições em relação ao padrão (${posPadrao.get(subiu.clube)}º → ${subiu.posicao}º)`)
      : cartao('mv', '4º lugar', d, base, pts(d), d && c ? `${formatarPontos(c.total - d.total)} pts atrás do 3º` : ''),
  ].join('');
}
