// Gráfico de posições (bump chart) em SVG: uma linha por clube, 1º no topo, um ponto por ano.
// Destacados usam as cores do clube (miolo cor1, contorno cor2 escolhido por tema); os demais ficam em cinza.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';

const MARGEM = { topo: 30, base: 30, esq: 38, dir: 36 };
const ALTURA_LINHA = 30;
const ESCUDO_FIM = 20;
// Superfície do gráfico (--surface em css/estilo.css), para escolher um contorno visível em cada tema.
const SUPERFICIE = { claro: '#FFFFFF', escuro: '#151B17' };
const CONTRASTE_MIN = 1.6;

const r1 = (n) => Math.round(n * 10) / 10;
const ehHex = (c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

function luminancia(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// Contorno da linha num tema: a cor2 do clube, a não ser que cor1 e cor2 sumam no fundo (aí, a cor do texto).
function contornoNo(superficie, cor1, cor2) {
  if (!ehHex(cor2)) return 'var(--fg)';
  const visivel = (c) => ehHex(c) && contraste(c, superficie) >= CONTRASTE_MIN;
  return visivel(cor1) || visivel(cor2) ? cor2 : 'var(--fg)';
}

// Variáveis CSS com as cores do clube, usadas nas linhas, nos pontos e na amostra da legenda.
export function estiloCores(clube) {
  const c1 = ehHex(clube.cor1) ? clube.cor1 : 'var(--fg)';
  return `--c1:${c1};--c2-claro:${contornoNo(SUPERFICIE.claro, clube.cor1, clube.cor2)};`
    + `--c2-escuro:${contornoNo(SUPERFICIE.escuro, clube.cor1, clube.cor2)}`;
}

const passoDe = (largura, total) => (largura - MARGEM.esq - MARGEM.dir) / Math.max(1, total - 1);
export const xDoIndice = (i, largura, total) => MARGEM.esq + i * passoDe(largura, total);
// Índice do ano mais próximo da coordenada x (em px a partir da borda esquerda do SVG).
export function indiceNoX(x, largura, total) {
  const i = Math.round((x - MARGEM.esq) / passoDe(largura, total));
  return Math.min(total - 1, Math.max(0, i));
}
const yDaPosicao = (p) => MARGEM.topo + (p - 1) * ALTURA_LINHA;

// Curva com tangentes horizontais entre anos seguidos; trecho reto quando a posição não muda.
function caminho(pontos) {
  let d = `M${pontos[0][0]},${pontos[0][1]}`;
  for (let i = 1; i < pontos.length; i++) {
    const [x0, y0] = pontos[i - 1];
    const [x1, y1] = pontos[i];
    if (y0 === y1) d += ` L${x1},${y1}`;
    else {
      const xm = r1((x0 + x1) / 2);
      d += ` C${xm},${y0} ${xm},${y1} ${x1},${y1}`;
    }
  }
  return d;
}

// Rótulos de ano: múltiplos de 5 (ou de 10 quando o ano é estreito), mais o primeiro e o último se couberem.
function anosRotulados(anos, passo) {
  const intervalo = passo * 5 >= 44 ? 5 : 10;
  const folga = 34 / passo;
  const marcados = anos.map((a, i) => [a, i]).filter(([a]) => a % intervalo === 0);
  const extremos = [[anos[0], 0], [anos.at(-1), anos.length - 1]]
    .filter(([a, i]) => a % intervalo !== 0 && marcados.every(([, j]) => Math.abs(j - i) >= folga));
  return { grade: marcados, rotulos: [...marcados, ...extremos] };
}

function escudoNoFim(clube, x, y) {
  const altura = Math.round(ESCUDO_FIM * 1.15);
  const [ex, ey] = [r1(x + 7), r1(y - altura / 2)];
  if (clube.escudo) {
    return `<image class="lt-fim" href="img/escudos/${escaparHtml(clube.escudo)}" x="${ex}" y="${ey}" `
      + `width="${ESCUDO_FIM}" height="${altura}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<g class="lt-fim" transform="translate(${ex} ${ey})">${htmlEscudo(clube, ESCUDO_FIM)}</g>`;
}

export function svgGraficoPosicoes({ linha, destaques, base, anoMarcado, largura }) {
  const { anos, porAno } = linha;
  const final = porAno.at(-1);
  const n = final.length;
  const altura = MARGEM.topo + (n - 1) * ALTURA_LINHA + MARGEM.base;
  const passo = passoDe(largura, anos.length);
  const x = (i) => r1(xDoIndice(i, largura, anos.length));
  const posicoes = porAno.map((ranking) => new Map(ranking.map((l) => [l.clube, l])));
  const pontosDe = (clube) => posicoes.map((m, i) => [x(i), yDaPosicao(m.get(clube).posicao)]);
  const ehDestaque = new Set(destaques);
  const direita = largura - MARGEM.dir;

  let s = '';
  for (let p = 1; p <= n; p++) {
    const y = yDaPosicao(p);
    s += `<line class="lt-grade" x1="${MARGEM.esq}" x2="${direita}" y1="${y}" y2="${y}"/>`
      + `<text class="lt-eixo" x="${MARGEM.esq - 10}" y="${y + 4}" text-anchor="end">${p}º</text>`;
  }
  const { grade, rotulos } = anosRotulados(anos, passo);
  for (const [, i] of grade) s += `<line class="lt-grade-v" x1="${x(i)}" x2="${x(i)}" y1="${MARGEM.topo - 8}" y2="${altura - MARGEM.base + 8}"/>`;
  for (const [a, i] of rotulos) s += `<text class="lt-ano" x="${x(i)}" y="${altura - 8}" text-anchor="middle">${a}</text>`;

  // Apagados primeiro; destacados por cima, com o melhor colocado no fim (desenhado por último).
  const apagados = final.filter((l) => !ehDestaque.has(l.clube));
  const realcados = final.filter((l) => ehDestaque.has(l.clube)).reverse();
  for (const l of apagados) {
    s += `<path class="lt-clube" d="${caminho(pontosDe(l.clube))}" data-clube="${escaparHtml(l.clube)}"/>`;
  }
  for (const l of realcados) {
    const clube = base.clubes.get(l.clube);
    const d = caminho(pontosDe(l.clube));
    s += `<g style="${escaparHtml(estiloCores(clube))}"><path class="lt-halo" d="${d}"/><path class="lt-contorno" d="${d}"/>`
      + `<path class="lt-clube destaque" d="${d}" data-clube="${escaparHtml(l.clube)}"/>`
      + `${escudoNoFim(clube, x(anos.length - 1), yDaPosicao(l.posicao))}</g>`;
  }

  const iMarcado = anos.indexOf(anoMarcado);
  if (iMarcado >= 0) {
    const xm = x(iMarcado);
    const ancora = iMarcado === 0 ? 'start' : 'middle';
    s += `<g class="lt-marcado"><line class="lt-marca" x1="${xm}" x2="${xm}" y1="${MARGEM.topo - 12}" y2="${altura - MARGEM.base + 8}"/>`
      + `<text class="lt-marca-ano" x="${iMarcado === 0 ? xm - 4 : xm}" y="${MARGEM.topo - 16}" text-anchor="${ancora}">${anoMarcado}</text>`;
    for (const l of realcados) {
      const clube = base.clubes.get(l.clube);
      const y = yDaPosicao(posicoes[iMarcado].get(l.clube).posicao);
      s += `<circle class="lt-ponto" cx="${xm}" cy="${y}" r="5" style="${escaparHtml(estiloCores(clube))}"/>`;
    }
    s += '</g>';
  }

  const resumo = final.filter((l) => ehDestaque.has(l.clube))
    .map((l) => `${l.clube} ${l.posicao}º (${formatarPontos(l.total)} pts)`).join(', ');
  const rotulo = `Posição de cada clube no ranking de ${anos[0]} a ${anos.at(-1)}`
    + (resumo ? `. Em ${anos.at(-1)}: ${resumo}` : '');
  return `<svg class="lt-grafico" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" `
    + `role="img" aria-label="${escaparHtml(rotulo)}">${s}</svg>`;
}
